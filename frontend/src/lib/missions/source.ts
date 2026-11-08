/**
 * Where the missions screens get their numbers from: PocketBase, through the
 * collections and endpoints added by pb_migrations/1790001500_data_missions.js
 * and extensions/missions.go. With the game off nothing here is called: no
 * screen that uses it mounts.
 */

import { pb } from '$lib/utils/pocketbase';
import type { VrGateOutcome } from '$lib/tickets/vr';
import { MissionSettingsActiveOverrideOptions as Override } from '$lib/utils/pocketbase-types';
import {
	MISSION_IDS,
	PRIZE,
	rank,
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
	/** The signed-in participant's own progress. */
	myProgress(): Promise<MissionProgress>;
	/** What staff have moved or switched on and off. */
	settings(): Promise<MissionSetting[]>;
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
	settings(): Promise<MissionSetting[]>;
	saveSetting(setting: MissionSetting): Promise<void>;
	/** `token` is what the participant's entry QR encodes. */
	scan(token: string, target: MissionId | typeof PRIZE, mode: ScanMode): Promise<ScanResult>;
	overview(): Promise<MissionsOverview>;
}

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

export const missionsSource: MissionsSource = {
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
	settings: liveSettings
};

export const missionsAdminSource: MissionsAdminSource = {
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
