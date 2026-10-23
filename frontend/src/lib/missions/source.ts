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
	PRIZE,
	attendedTalk,
	decidePrize,
	decideScan,
	doneCount,
	rank,
	standOpen,
	withSettings,
	type MissionId,
	type MissionSetting,
	type ScanMode,
	type ScanOutcome,
	type Tier
} from './missions';

export interface MissionProgress {
	/** Mission ids done, only those in the programme. */
	done: string[];
	/** The prize collected, with the level it was given for; null until then. */
	prize: { tier: Tier | null } | null;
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
	/** Missions done, and their level: at the stand, the prize to hand over. */
	done?: number;
	tier?: Tier | '';
}

export interface MissionsOverview {
	/** Participants with at least one mission recorded. */
	players: number;
	perMission: Record<MissionId, { done: number }>;
	/** People at each level now, and prizes given by the level given for. */
	reached: Record<Tier, number>;
	given: Record<Tier, number>;
}

export interface MissionsAdminSource {
	readonly mock: boolean;
	settings(): Promise<MissionSetting[]>;
	saveSetting(setting: MissionSetting): Promise<void>;
	/** `token` is what the participant's entry QR encodes. */
	scan(token: string, target: MissionId | typeof PRIZE, mode: ScanMode): Promise<ScanResult>;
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
const mockPlayers = new Map<string, { done: Set<string>; prize: Tier | null | undefined }>();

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
 * Two missions done, the next talk opened by hand and the rest still ahead:
 * enough to see every state the map draws.
 */
export const mockSource: MissionsSource = {
	mock: true,
	async myProgress() {
		// Rehearsing tickets too, the first talk is done as well (the VR turn
		// itself is in lib/tickets/mock.ts).
		const done = ['checkin', 'github', ...(TICKETS_MODE === 'mock' ? ['xerrada1'] : [])];
		return { done, prize: null };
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

		const player = mockPlayers.get(uid) ?? { done: new Set<string>(), prize: undefined };
		mockPlayers.set(uid, player);
		const reply = () => ({
			who: uid,
			done: doneCount(player.done),
			tier: rank(doneCount(player.done)) ?? ('' as const)
		});

		if (mode === 'prize' || target === PRIZE) {
			const claimed = player.prize !== undefined;
			const outcome = decidePrize(
				doneCount(player.done),
				attendedTalk(player.done),
				claimed,
				standOpen(mockSettings)
			);
			if (outcome === 'claimed') player.prize = rank(doneCount(player.done));
			return { outcome, ...reply(), ...(claimed ? { tier: player.prize ?? ('' as const) } : {}) };
		}

		// With Turns rehearsing too, the VR door checks the turn before the
		// mission rules, as the server will.
		const vrDoor = target === 'vr' ? ticketsRehearsal : null;
		if (vrDoor && !player.done.has('vr')) {
			const gate = vrDoor.vrGate(uid);
			if (gate !== 'ok') return { outcome: gate, who: uid };
		}
		const outcome = decideScan(withSettings(mockSettings), player.done, target);
		if (outcome === 'recorded') {
			vrDoor?.checkInVr(uid);
			player.done.add(target);
		}
		return { outcome, ...reply() };
	},
	async overview() {
		const perMission = Object.fromEntries(
			MISSION_IDS.map((id) => [id, { done: 0 }])
		) as MissionsOverview['perMission'];
		const reached = { explorer: 0, runner: 0, master: 0 };
		const given = { explorer: 0, runner: 0, master: 0 };
		let players = 0;
		for (const { done, prize } of mockPlayers.values()) {
			if (done.size) players += 1;
			for (const id of MISSION_IDS) if (done.has(id)) perMission[id].done += 1;
			const tier = rank(doneCount(done));
			if (tier) reached[tier] += 1;
			if (prize) given[prize] += 1;
		}
		return { players, perMission, reached, given };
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
		.filter(
			(row) => row.mission === PRIZE || (MISSION_IDS as readonly string[]).includes(row.mission)
		)
		.map((row) => ({
			mission: row.mission as MissionId | typeof PRIZE,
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
		// A row for a mission since dropped from the catalogue (challenges) is
		// kept in the database, but is no longer progress.
		const missions = rows.filter((row) => (MISSION_IDS as readonly string[]).includes(row.mission));
		const prize = rows.find((row) => row.mission === PRIZE);
		// The level it was given for: what was done by the time it was collected.
		const atPrize = prize ? missions.filter((row) => row.created <= prize.created).length : 0;
		return {
			done: missions.map((row) => row.mission),
			prize: prize ? { tier: rank(atPrize) } : null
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
