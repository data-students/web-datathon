/**
 * Where the missions screens get their numbers from.
 *
 * The screens only ever talk to `missionsSource` (participants) and
 * `missionsAdminSource` (staff). Today both are mocks: invented progress held
 * in this tab's memory, so the screens can be built and reviewed without the
 * database changes they will need (docs/DB_CHANGES_PROPUESTOS.md). Nothing
 * here reads or writes PocketBase. Once those changes are approved, sources
 * with the same shape replace these and the screens do not change.
 */

import {
	MISSION_IDS,
	SPECIAL,
	decideScan,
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
}

export interface ScanResult {
	outcome: ScanOutcome | 'invalid';
	/** Who was scanned, for the person on the door to read back. */
	who: string;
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
 * Three missions done and one prize collected, the next talk opened by hand
 * and the rest still ahead: enough to see every state the map draws.
 */
export const mockSource: MissionsSource = {
	mock: true,
	async myProgress() {
		return { done: ['checkin', 'challenges', 'github'], claimed: ['checkin'] };
	},
	async settings() {
		return mockSettings.map((s) => ({ ...s }));
	}
};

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
		const outcome = decideScan(withSettings(mockSettings), player, target, mode);

		if (outcome === 'recorded') player.done.add(target);
		if (outcome === 'claimed') player.claimed.add(target);
		if (player.done.size) mockPlayers.set(uid, player);

		return { outcome, who: uid };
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

export const missionsSource: MissionsSource = mockSource;
export const missionsAdminSource: MissionsAdminSource = mockAdminSource;
