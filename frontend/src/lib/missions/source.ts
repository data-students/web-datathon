/**
 * Where the missions screens get their numbers from.
 *
 * The screens only ever talk to `missionsSource` (participants) and
 * `missionsAdminSource` (staff), which `MISSIONS_MODE` points at one of two
 * implementations of the same shape:
 *
 * - `live`: PocketBase, through the collections and endpoints added by
 *   pb_migrations/1790000700_data_missions.js and extensions/missions.go.
 * - `mock`: invented progress held in this tab's memory, for rehearsing the
 *   screens without a backend. Nothing in it reaches PocketBase.
 *
 * With the game off neither is ever called: no screen that uses them mounts.
 */

import { MISSIONS_MODE, TICKETS_MODE } from '$lib/config/site';
import { pb } from '$lib/utils/pocketbase';
import { ticketsRehearsal } from '$lib/tickets/source';
import type { VrGateOutcome } from '$lib/tickets/vr';
import { MissionSettingsActiveOverrideOptions as Override } from '$lib/utils/pocketbase-types';
import {
	MISSION_IDS,
	SPECIAL,
	decideScan,
	unclaimed,
	withSettings,
	type MissionId,
	type MissionSetting,
	type ScanMode,
	type ScanOutcome
} from './missions';

export interface MissionProgress {
	/** Mission ids done, plus `special` once the whole-route prize is recorded. */
	done: string[];
	/** Ids whose prize has been handed over. */
	claimed: string[];
}

export interface MissionsSource {
	/** True while the numbers are invented; the screen says so. */
	readonly mock: boolean;
	/** The signed-in participant's own progress. */
	myProgress(): Promise<MissionProgress>;
	/** What staff have moved or switched on and off. */
	settings(): Promise<MissionSetting[]>;
	/** Whether this participant asked for a reminder before each mission. */
	reminders(): Promise<boolean>;
	setReminders(on: boolean): Promise<void>;
}

export interface ScanResult {
	/** The VR gate's refusals come only with Turns on, and only for a VR visit. */
	outcome: ScanOutcome | 'invalid' | Exclude<VrGateOutcome, 'ok'>;
	/** Who was scanned, for the person on the door to read back. */
	who: string;
	/** After a visit: prizes earned and not collected yet, in route order. */
	unclaimed?: (MissionId | typeof SPECIAL)[];
}

export interface MissionsOverview {
	/** Participants with at least one mission recorded. */
	players: number;
	perMission: Record<MissionId, { done: number; claimed: number }>;
	specialClaimed: number;
}

export interface MissionsAdminSource {
	readonly mock: boolean;
	settings(): Promise<MissionSetting[]>;
	saveSetting(setting: MissionSetting): Promise<void>;
	/** `token` is what the participant's entry QR encodes. */
	scan(token: string, target: MissionId | typeof SPECIAL, mode: ScanMode): Promise<ScanResult>;
	overview(): Promise<MissionsOverview>;
}

/* ------------------------------------------------------------------ */
/*  Mock                                                               */
/* ------------------------------------------------------------------ */

// One tab's worth of invented state. A reload starts it over, which is the
// point: nothing about it is real and nothing about it should linger.
let mockSettings: MissionSetting[] = [
	{ mission: 'xerrada1', scheduledAt: null, activeOverride: true }
];
const mockPlayers = new Map<string, { done: Set<string>; claimed: Set<string> }>();

/**
 * The participant id inside an entry QR, without checking its signature.
 *
 * Only the server holds the key, so the mock can do no better than read the
 * payload and its expiry. That is fine for a rehearsal and is exactly why the
 * real scan must go through the backend.
 */
function readUnverified(token: string): string | null {
	try {
		const payload = token.split('.')[1];
		if (!payload) return null;
		const json = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
		if (typeof json.uid !== 'string' || !json.uid) return null;
		if (typeof json.exp === 'number' && json.exp * 1000 < Date.now()) return null;
		return json.uid;
	} catch {
		return null;
	}
}

/**
 * Two missions done and one prize collected, the next talk opened by hand
 * and the rest still ahead: enough to see every state the map draws.
 */
export const mockSource: MissionsSource = {
	mock: true,
	async myProgress() {
		// Rehearsing tickets too, the first talk is done as well, which unlocks
		// the VR mission and its turn (lib/tickets/mock.ts).
		const done = ['checkin', 'github', ...(TICKETS_MODE === 'mock' ? ['xerrada1'] : [])];
		return { done, claimed: ['checkin'] };
	},
	async settings() {
		return mockSettings.map((s) => ({ ...s }));
	},
	async reminders() {
		return mockReminders;
	},
	async setReminders(on) {
		mockReminders = on;
	}
};

let mockReminders = false;

export const mockAdminSource: MissionsAdminSource = {
	mock: true,
	settings: mockSource.settings,
	async saveSetting(setting) {
		mockSettings = [...mockSettings.filter((s) => s.mission !== setting.mission), setting];
	},
	async scan(token, target, mode) {
		const uid = readUnverified(token);
		if (!uid) return { outcome: 'invalid', who: '' };

		const player = mockPlayers.get(uid) ?? { done: new Set<string>(), claimed: new Set<string>() };
		// With Turns rehearsing too, the VR door checks the turn before the
		// mission rules, as the server will. Prizes never go through it.
		const vrDoor = target === 'vr' && mode === 'visit' ? ticketsRehearsal : null;
		if (vrDoor && !player.done.has('vr')) {
			const gate = vrDoor.vrGate(uid);
			if (gate !== 'ok') return { outcome: gate, who: uid };
		}
		const outcome = decideScan(withSettings(mockSettings), player, target, mode);

		if (outcome === 'recorded') vrDoor?.checkInVr(uid);
		if (outcome === 'recorded') player.done.add(target);
		if (outcome === 'claimed') player.claimed.add(target);
		if (player.done.size) mockPlayers.set(uid, player);

		const visited = outcome === 'recorded' || outcome === 'already';
		return { outcome, who: uid, ...(visited ? { unclaimed: unclaimed(player) } : {}) };
	},
	async overview() {
		const perMission = Object.fromEntries(
			MISSION_IDS.map((id) => [id, { done: 0, claimed: 0 }])
		) as MissionsOverview['perMission'];
		let specialClaimed = 0;
		for (const { done, claimed } of mockPlayers.values()) {
			for (const id of MISSION_IDS) {
				if (done.has(id)) perMission[id].done += 1;
				if (claimed.has(id)) perMission[id].claimed += 1;
			}
			if (claimed.has(SPECIAL)) specialClaimed += 1;
		}
		return { players: mockPlayers.size, perMission, specialClaimed };
	}
};

/* ------------------------------------------------------------------ */
/*  PocketBase                                                         */
/* ------------------------------------------------------------------ */

/** PocketBase writes dates as `2026-11-14 08:00:00.000Z`; the screens want ISO. */
const isoOrNull = (value: string | undefined) =>
	value ? new Date(value.replace(' ', 'T')).toISOString() : null;

const signedInId = () => {
	const id = pb.authStore.record?.id;
	if (!id) throw new Error('Not signed in');
	return id;
};

async function liveSettings(): Promise<MissionSetting[]> {
	const rows = await pb.collection('mission_settings').getFullList();
	return rows
		.filter((row) => (MISSION_IDS as readonly string[]).includes(row.mission))
		.map((row) => ({
			mission: row.mission as MissionId,
			scheduledAt: isoOrNull(row.scheduled_at),
			activeOverride:
				row.active_override === Override.active
					? true
					: row.active_override === Override.inactive
						? false
						: null
		}));
}

export const pocketbaseSource: MissionsSource = {
	mock: false,
	async myProgress() {
		// The collection's rule already limits a participant to their own rows;
		// the filter says so too, so a staff session cannot read everyone's here.
		const rows = await pb
			.collection('mission_scans')
			.getFullList({ filter: pb.filter('uid = {:uid}', { uid: signedInId() }) });
		return {
			// A row for a mission since dropped from the catalogue (challenges) is
			// kept in the database, but is no longer progress.
			done: rows
				.map((row) => row.mission)
				.filter((id) => id === SPECIAL || (MISSION_IDS as readonly string[]).includes(id)),
			claimed: rows.filter((row) => row.claimed_at).map((row) => row.mission)
		};
	},
	settings: liveSettings,
	async reminders() {
		const rows = await pb
			.collection('mission_subscriptions')
			.getFullList({ filter: pb.filter('uid = {:uid}', { uid: signedInId() }) });
		return rows.length > 0;
	},
	async setReminders(on) {
		const uid = signedInId();
		const rows = await pb
			.collection('mission_subscriptions')
			.getFullList({ filter: pb.filter('uid = {:uid}', { uid }) });
		if (on && !rows.length) await pb.collection('mission_subscriptions').create({ uid });
		if (!on)
			await Promise.all(rows.map((row) => pb.collection('mission_subscriptions').delete(row.id)));
	}
};

export const pocketbaseAdminSource: MissionsAdminSource = {
	mock: false,
	settings: liveSettings,
	async saveSetting(setting) {
		const data = {
			mission: setting.mission,
			scheduled_at: setting.scheduledAt ?? '',
			active_override:
				setting.activeOverride === null
					? Override.auto
					: setting.activeOverride
						? Override.active
						: Override.inactive
		};
		const existing = await pb
			.collection('mission_settings')
			.getFirstListItem(pb.filter('mission = {:mission}', { mission: setting.mission }))
			.catch(() => null);
		if (existing) await pb.collection('mission_settings').update(existing.id, data);
		else await pb.collection('mission_settings').create(data);
	},
	async scan(token, target, mode) {
		// The server checks the QR's signature, the participant's place and the
		// rules (extensions/missions.go); a bad code comes back as `invalid`.
		return pb.send<ScanResult>(`/api/missions/scan/${encodeURIComponent(token)}`, {
			method: 'POST',
			body: { mission: target, mode }
		});
	},
	async overview() {
		return pb.send<MissionsOverview>('/api/missions/overview', { method: 'GET' });
	}
};

const live = MISSIONS_MODE === 'live';
export const missionsSource: MissionsSource = live ? pocketbaseSource : mockSource;
export const missionsAdminSource: MissionsAdminSource = live
	? pocketbaseAdminSource
	: mockAdminSource;
