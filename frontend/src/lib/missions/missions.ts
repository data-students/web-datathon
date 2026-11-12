/**
 * Data Missions: the activities a participant collects during the weekend.
 *
 * Ported from activities_datathon/src/lib/missions.js. Only what the game
 * needs to decide lives here; the name and description of each mission are
 * copy, so they are in `t.portal.missions.items[id]` in both languages.
 *
 * Kept free of `$lib` imports so `bun test` can load it without SvelteKit.
 */

export const MISSION_IDS = [
	'checkin',
	'github',
	'xerrada1',
	'xerrada2',
	'vr',
	'xerrada3',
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
	/** ISO 8601 with offset: when the mission opens and the reminder goes out. */
	scheduledAt: string;
	bonus?: boolean;
}

/**
 * A mission as staff have left it: a moved time, or a manual on/off. The prize
 * stand has a row of its own, under PRIZE.
 */
export interface MissionSetting {
	mission: MissionId | typeof PRIZE;
	/** ISO 8601; null keeps the time below. */
	scheduledAt: string | null;
	/** null follows the clock; true/false is staff overriding it. */
	activeOverride: boolean | null;
}

export interface MissionState extends Mission {
	activeOverride: boolean | null;
}

/**
 * Available is the clock's (and staff's) call and the same for everybody;
 * done is a scan. Nothing anybody has or has not done keeps a mission shut.
 */
export type MissionStatus = 'done' | 'open' | 'scheduled' | 'inactive';

/**
 * The one prize somebody collects at the end, for the level they reached:
 * recorded as a mission_scans row under this id (its unique index allows one
 * each), and the mission_settings row that opens the prize stand.
 */
export const PRIZE = 'prize';

// The missions at the hours of the published schedule, in its order: the map
// follows the clock, so the VR (16:30) comes before the third talk (19:00).
// Staff can move any of them on the day from the missions panel. The server
// keeps the same list (missions_rules.go), and schedule_sync_test.go checks
// both against each other and against the published schedule.
export const MISSIONS: readonly Mission[] = [
	{
		id: 'checkin',
		code: '01',
		symbol: 'badge',
		scheduledAt: '2026-11-14T08:30:00+01:00'
	},
	{
		id: 'github',
		code: '02',
		symbol: 'terminal',
		scheduledAt: '2026-11-14T12:00:00+01:00'
	},
	{
		id: 'xerrada1',
		code: '03',
		symbol: 'talk',
		scheduledAt: '2026-11-14T15:00:00+01:00'
	},
	{
		id: 'xerrada2',
		code: '04',
		symbol: 'ai',
		scheduledAt: '2026-11-14T16:00:00+01:00',
		bonus: true
	},
	{
		// The same start as VR_WINDOW in lib/tickets/vr.ts.
		id: 'vr',
		code: '05',
		symbol: 'vr',
		scheduledAt: '2026-11-14T16:30:00+01:00'
	},
	{
		id: 'xerrada3',
		code: '06',
		symbol: 'talk',
		scheduledAt: '2026-11-14T19:00:00+01:00'
	},
	{
		id: 'wikirace',
		code: '07',
		symbol: 'network',
		scheduledAt: '2026-11-14T22:00:00+01:00'
	},
	{
		id: 'snack',
		code: '08',
		symbol: 'snack',
		scheduledAt: '2026-11-15T00:00:00+01:00'
	},
	{
		id: 'karaoke',
		code: '09',
		symbol: 'mic',
		scheduledAt: '2026-11-15T00:30:00+01:00'
	},
	{
		// Each team presents its project to its jury, from PITCH_START in
		// lib/tickets/pitch.ts.
		id: 'presentacions',
		code: '10',
		symbol: 'brain',
		scheduledAt: '2026-11-15T14:00:00+01:00'
	},
	{
		// The winners are announced.
		id: 'ceremonia',
		code: '11',
		symbol: 'trophy',
		scheduledAt: '2026-11-15T17:30:00+01:00'
	}
];

export type Tier = 'master' | 'runner' | 'explorer';

/** Highest first: the first one whose threshold is met is the level. */
export const TIERS: readonly (readonly [min: number, tier: Tier])[] = [
	[10, 'master'],
	[7, 'runner'],
	[4, 'explorer']
];

export const rank = (done: number): Tier | null => TIERS.find(([min]) => done >= min)?.[1] ?? null;

/** Missions done, counting only the ones in the programme. */
export const doneCount = (done: ReadonlySet<string>) =>
	MISSION_IDS.filter((id) => done.has(id)).length;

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
 * Where a mission stands for one participant: done wins over everything, then
 * staff's override, then the clock. Only "done" depends on the participant.
 */
export function status(
	mission: MissionState | Mission,
	done: ReadonlySet<string>,
	now: Date = new Date()
): MissionStatus {
	if (done.has(mission.id)) return 'done';
	const override = 'activeOverride' in mission ? mission.activeOverride : null;
	if (override === false) return 'inactive';
	if (override === true) return 'open';
	return now >= new Date(mission.scheduledAt) ? 'open' : 'scheduled';
}

/**
 * The missions the map draws: every one whose time has come (or that staff or
 * a scan have settled), plus the next one still ahead, so the route always
 * shows where it goes next. It moves with the clock, the same for everybody.
 */
export function onMap(
	missions: readonly MissionState[],
	done: ReadonlySet<string>,
	now: Date = new Date()
): Set<MissionId> {
	const last = missions.findLastIndex((m) => status(m, done, now) !== 'scheduled');
	return new Set(missions.slice(0, last + 2).map((m) => m.id));
}

/** `visit` records that somebody did a mission; `prize` hands over their level's prize. */
export type ScanMode = 'visit' | 'prize';

export type VisitOutcome = 'recorded' | 'already' | 'scheduled' | 'inactive';
export type PrizeOutcome = 'claimed' | 'already-claimed' | 'not-earned' | 'needs-talk' | 'closed';

/**
 * The talks. Collecting any prize takes at least one of them, verified by its
 * scan; there is no switch to turn the rule off.
 */
export const TALKS: readonly MissionId[] = ['xerrada1', 'xerrada2', 'xerrada3'];

export const attendedTalk = (done: ReadonlySet<string>) => TALKS.some((id) => done.has(id));
export type ScanOutcome = VisitOutcome | PrizeOutcome;

/**
 * What a staff scan at a mission should do, decided from the participant's
 * progress alone. The same rules extensions/missions_rules.go enforces, kept
 * here so the screen and the tests agree with it.
 */
export function decideScan(
	missions: readonly MissionState[],
	done: ReadonlySet<string>,
	target: MissionId,
	now: Date = new Date()
): VisitOutcome {
	const mission = missions.find((m) => m.id === target);
	// Not in the programme: nothing to record it against.
	if (!mission) return 'inactive';
	const current = status(mission, done, now);
	if (current === 'open') return 'recorded';
	// What is left is a reason not to record.
	return current === 'done' ? 'already' : current;
}

/**
 * Whether the prize stand is open: staff's override wins; on auto it opens at
 * its saved time or, with none, when the closing ceremony starts — the prize
 * is only collected at the end.
 */
export function standOpen(settings: readonly MissionSetting[], now: Date = new Date()): boolean {
	const stand = settings.find((s) => s.mission === PRIZE);
	if (stand?.activeOverride === true) return true;
	if (stand?.activeOverride === false) return false;
	const ceremony = withSettings(settings).find((m) => m.id === 'ceremonia')!;
	return now >= new Date(stand?.scheduledAt ?? ceremony.scheduledAt);
}

/**
 * What a scan at the prize stand should do. One prize each, for the level
 * reached when it is collected; "already" comes first, so whoever is at the
 * stand knows even when it is shut. A level without a talk is not enough:
 * the talk is checked last, so the stand says the one thing that is missing.
 */
export function decidePrize(
	done: number,
	talk: boolean,
	claimed: boolean,
	open: boolean
): PrizeOutcome {
	if (claimed) return 'already-claimed';
	if (!open) return 'closed';
	if (!rank(done)) return 'not-earned';
	return talk ? 'claimed' : 'needs-talk';
}
