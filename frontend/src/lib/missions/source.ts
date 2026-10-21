/**
 * Where the missions screen gets its numbers from.
 *
 * The screen only ever talks to `missionsSource`. Today that is `mockSource`:
 * invented progress held in memory, so the screen can be built and reviewed
 * without the database changes it will need (docs/DB_CHANGES_PROPUESTOS.md).
 * Nothing here reads or writes PocketBase. Once those changes are approved a
 * `pocketbaseSource` with the same shape replaces it, and the screen does not
 * change.
 */

import type { MissionSetting } from './missions';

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
		return [{ mission: 'xerrada1', scheduledAt: null, activeOverride: true }];
	}
};

export const missionsSource: MissionsSource = mockSource;
