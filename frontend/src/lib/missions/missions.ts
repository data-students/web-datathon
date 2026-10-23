/**
 * Data Missions: the activities a participant collects during the weekend.
 *
 * Ported from activities_datathon/src/lib/missions.js. Only what the game
 * needs to decide lives here; the name, description and prize of each mission
 * are copy, so they are in `t.portal.missions.items[id]` in both languages.
 *
 * Kept free of `$lib` imports so `bun test` can load it without SvelteKit.
 */

export const MISSION_IDS = [
	'checkin',
	'github',
	'xerrada1',
	'xerrada2',
	'vr',
	'wikirace',
	'snack',
	'karaoke',
	'presentacions',
	'ceremonia'
] as const;

export type MissionId = (typeof MISSION_IDS)[number];

export type MissionSymbol =
	| 'badge'
	| 'brain'
	| 'terminal'
	| 'talk'
	| 'ai'
	| 'vr'
	| 'network'
	| 'snack'
	| 'mic'
	| 'trophy';

export interface Mission {
	id: MissionId;
	/** Two-digit label drawn on the map tile. */
	code: string;
	symbol: MissionSymbol;
	/** Any one of these done unlocks the mission; empty means open from the start. */
	from: readonly MissionId[];
	/** ISO 8601 with offset: when the mission opens and the reminder goes out. */
	scheduledAt: string;
	bonus?: boolean;
}

/** A mission as staff have left it: a moved time, or a manual on/off. */
export interface MissionSetting {
	mission: MissionId;
	/** ISO 8601; null keeps the time below. */
	scheduledAt: string | null;
	/** null follows the clock; true/false is staff overriding it. */
	activeOverride: boolean | null;
}

export interface MissionState extends Mission {
	activeOverride: boolean | null;
}

export type MissionStatus = 'done' | 'open' | 'scheduled' | 'inactive' | 'locked';

/** The prize for finishing the whole route, recorded under this id. */
export const SPECIAL = 'special';

// TODO: confirm against the final schedule. These keep the hours the activities
// app had and move them one day earlier, onto the event's real dates (14-15 Nov).
export const MISSIONS: readonly Mission[] = [
	{
		id: 'checkin',
		code: '01',
		symbol: 'badge',
		from: [],
		scheduledAt: '2026-11-14T09:00:00+01:00'
	},
	{
		id: 'github',
		code: '02',
		symbol: 'terminal',
		from: ['checkin'],
		scheduledAt: '2026-11-14T11:00:00+01:00'
	},
	{
		id: 'xerrada1',
		code: '03',
		symbol: 'talk',
		from: ['checkin', 'github'],
		scheduledAt: '2026-11-14T12:30:00+01:00'
	},
	{
		id: 'xerrada2',
		code: '04',
		symbol: 'ai',
		from: ['github', 'xerrada1'],
		scheduledAt: '2026-11-14T15:00:00+01:00',
		bonus: true
	},
	{
		id: 'vr',
		code: '05',
		symbol: 'vr',
		from: ['xerrada1', 'xerrada2'],
		scheduledAt: '2026-11-14T17:00:00+01:00'
	},
	{
		id: 'wikirace',
		code: '06',
		symbol: 'network',
		from: ['vr'],
		scheduledAt: '2026-11-14T18:30:00+01:00'
	},
	{
		id: 'snack',
		code: '07',
		symbol: 'snack',
		from: ['wikirace'],
		scheduledAt: '2026-11-14T22:00:00+01:00'
	},
	{
		id: 'karaoke',
		code: '08',
		symbol: 'mic',
		from: ['snack'],
		scheduledAt: '2026-11-14T23:30:00+01:00'
	},
	{
		// Each team presents its project to its jury. TODO(dia-D): the start of the
		// presentations, the same as PITCH_START in lib/tickets/pitch.ts.
		id: 'presentacions',
		code: '09',
		symbol: 'brain',
		from: ['karaoke'],
		scheduledAt: '2026-11-15T09:00:00+01:00'
	},
	{
		// The winners are announced. TODO(dia-D): after the last presentation.
		id: 'ceremonia',
		code: '10',
		symbol: 'trophy',
		from: ['presentacions'],
		scheduledAt: '2026-11-15T10:00:00+01:00'
	}
];

export type Tier = 'master' | 'runner' | 'explorer';

/** Highest first: the first one whose threshold is met is the rank. */
export const TIERS: readonly (readonly [min: number, tier: Tier])[] = [
	[7, 'master'],
	[5, 'runner'],
	[3, 'explorer']
];

export const rank = (done: number): Tier | null => TIERS.find(([min]) => done >= min)?.[1] ?? null;

/** Applies staff's changes on top of the defaults. */
export function withSettings(settings: readonly MissionSetting[]): MissionState[] {
	const byId = new Map(settings.map((s) => [s.mission, s]));
	return MISSIONS.map((mission) => {
		const setting = byId.get(mission.id);
		return {
			...mission,
			scheduledAt: setting?.scheduledAt ?? mission.scheduledAt,
			activeOverride: setting?.activeOverride ?? null
		};
	});
}

/**
 * Where a mission stands for one participant.
 *
 * The order matters: done wins over everything, prerequisites before any
 * override (staff opening a mission must not let somebody skip the route), and
 * only then the override and the clock.
 */
export function status(
	mission: MissionState | Mission | null | undefined,
	done: ReadonlySet<string>,
	now: Date = new Date()
): MissionStatus {
	if (!mission) return 'locked';
	if (done.has(mission.id)) return 'done';
	const visible = !mission.from.length || mission.from.some((f) => done.has(f));
	if (!visible) return 'locked';
	const override = 'activeOverride' in mission ? mission.activeOverride : null;
	if (override === false) return 'inactive';
	if (override === true) return 'open';
	return now >= new Date(mission.scheduledAt) ? 'open' : 'scheduled';
}

/** `visit` records that somebody did a mission; `claim` hands over its prize. */
export type ScanMode = 'visit' | 'claim';

export type ScanOutcome =
	| 'recorded'
	| 'already'
	| 'locked'
	| 'scheduled'
	| 'inactive'
	| 'claimed'
	| 'already-claimed'
	| 'not-earned';

/**
 * What a staff scan should do, decided from the participant's progress alone.
 *
 * The same rules the backend endpoint will enforce (docs/DB_CHANGES_PROPUESTOS.md),
 * kept here so the mock and the tests agree with it. Claiming a mission's prize
 * marks a scan that already exists; the activities app tried to insert it again,
 * hit its own primary key and reported every first claim as "already handed over".
 */
export function decideScan(
	missions: readonly MissionState[],
	progress: { done: ReadonlySet<string>; claimed: ReadonlySet<string> },
	target: MissionId | typeof SPECIAL,
	mode: ScanMode,
	now: Date = new Date()
): ScanOutcome {
	const { done, claimed } = progress;

	if (mode === 'claim') {
		const earned = target === SPECIAL ? missions.every((m) => done.has(m.id)) : done.has(target);
		if (!earned) return 'not-earned';
		return claimed.has(target) ? 'already-claimed' : 'claimed';
	}

	const mission = missions.find((m) => m.id === target);
	if (!mission) return 'locked';
	if (done.has(mission.id)) return 'already';
	const current = status(mission, done, now);
	if (current === 'open') return 'recorded';
	// 'done' was ruled out above; what is left is a reason not to record.
	return current === 'done' ? 'already' : current;
}

/**
 * Prizes somebody has earned and not yet collected, in route order, the
 * whole-route prize last. The scanner shows them after a visit, so whoever is
 * at the door can send them to the prize table — or hand them over, if the
 * same phone does both.
 */
export function unclaimed(progress: {
	done: ReadonlySet<string>;
	claimed: ReadonlySet<string>;
}): (MissionId | typeof SPECIAL)[] {
	const { done, claimed } = progress;
	const owed: (MissionId | typeof SPECIAL)[] = MISSION_IDS.filter(
		(id) => done.has(id) && !claimed.has(id)
	);
	if (MISSION_IDS.every((id) => done.has(id)) && !claimed.has(SPECIAL)) owed.push(SPECIAL);
	return owed;
}
