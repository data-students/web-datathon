/**
 * Final presentations: several juries at once, each with its own queue.
 *
 * A group is a team. Juries take whole challenges, so the teams of a challenge
 * never split between juries; inside a jury the order is drawn at random.
 * Every member who presents shows their personal QR: the first one scanned
 * starts the turn (once every team ahead in that jury has started), and each
 * one is recorded as having presented — their `presentacions` mission.
 *
 * A team stops holding the queue when a member is scanned, when staff press
 * "Comença presentació" or skip it, or — with automatic advance on — when it is
 * PITCH_AUTO_MINUTES late. Started without a scan, it is "pendent de
 * confirmació" until a member's QR is read.
 *
 * Free of `$lib` imports so `bun test` can load it. The server's copy is in
 * backend/extensions/tickets_rules.go, with the same test cases.
 */

import type { Manual } from './vr';

// Day-D values (docs/PLAN_DIA_D_V2.md): 5 min to present and 1 to change over.
// TODO(dia-D): change them in docs/DATOS_DIA_D.md first; they must match the
// pitch* constants in backend/extensions/tickets_rules.go.
export const PITCH_MINUTES_PER_TEAM = 6;
/** How far behind the plan a team can be and still read "on time". */
export const PITCH_ON_TIME_TOLERANCE_MINUTES = 3;
/** A turn this late and not started is flagged to staff. */
export const PITCH_ALERT_MINUTES = 2;
/** This late, with automatic advance on, it stops holding the queue. */
export const PITCH_AUTO_MINUTES = 4;
export const PITCH_START = '2026-11-15T14:00:00+01:00';
/**
 * The least time between the end of one of a team's turns and the start of
 * its next, in another room: a side challenge's round, or the end of another
 * challenge's queue after the AED jury moves it up.
 */
export const PITCH_TRAVEL_MINUTES = 6;
/** How many teams a side challenge's person in each room picks to present again. */
export const SIDE_TOP_PER_ROOM = 3;

export interface SideChallenge {
	id: string;
	name: string;
	/** The jury that hears its round: the room its whole jury meets in. */
	jury: number;
}

/**
 * The side challenges a team may opt for — one at most. Defaults: staff can
 * replace them on the day (ticket_settings `side_challenges`). The juries are
 * the numbers set up in the staff panel (Aula 4 and Aula 5 in the plan).
 * TODO(dia-D): must match sideChallengeDefaults in tickets_rules.go.
 */
export const SIDE_CHALLENGES: SideChallenge[] = [
	{ id: 'tukey', name: 'FME Tukey', jury: 4 },
	{ id: 'tinybird', name: 'Tinybird', jury: 5 }
];
/** Saturday at lunch: after it only staff change a team's challenge. */
export const CHALLENGE_CLOSE = '2026-11-14T14:00:00+01:00';
/** Sunday: teams sign up to present until the last call for submissions. */
export const REGISTRATION_OPEN = '2026-11-15T09:00:00+01:00';
export const REGISTRATION_CLOSE = '2026-11-15T12:00:00+01:00';

const MINUTE = 60_000;

export interface PitchJury {
	number: number;
	label: string;
	room: string;
	/** Challenge ids this jury hears. A challenge belongs to one jury only. */
	challenges: string[];
}

export interface PitchMember {
	uid: string;
	/** Has been through the door (an `attendance` row). */
	checkedIn: boolean;
}

export interface PitchTeam {
	id: string;
	/** Challenge id, or empty when the team never picked one. */
	challenge: string;
	/** Asked for its ticket (Sunday until 12:00): a team that did not is left out. */
	registered: boolean;
	/** Everybody in the team, the leader included. */
	members: PitchMember[];
	/** The ticket's answers; absent while the side rounds are off. */
	request?: PitchRequest;
}

/**
 * What a team answers when it asks for its ticket, besides its challenge
 * (fixed since Saturday). One side challenge at most, or none; and whether it
 * thinks the sponsors' jury should see it — a wish, never binding: the AED
 * jury moves up whoever it finds very good.
 */
export interface PitchRequest {
	side: string | null;
	sponsor: boolean;
}

/** What the team's screen showed of its ticket when somebody changed it. */
export interface PitchRequestSeen extends PitchRequest {
	registered: boolean;
}

/** Why a ticket's answers cannot be taken: a side challenge that does not exist. */
export function requestProblem(
	request: PitchRequest,
	sides: readonly SideChallenge[]
): 'unknown-side' | null {
	if (request.side !== null && !sides.some((s) => s.id === request.side)) return 'unknown-side';
	return null;
}

/**
 * Whether another member changed the ticket since this one's screen loaded it:
 * then the change is refused (`changed`) and the screen shows theirs, rather
 * than one member's answers quietly replacing the other's.
 */
export const requestChanged = (
	seen: PitchRequestSeen,
	now: { registered: boolean; request: PitchRequest | null }
) =>
	seen.registered !== now.registered ||
	(now.registered &&
		(seen.side !== (now.request?.side ?? null) ||
			seen.sponsor !== (now.request?.sponsor ?? false)));

/** pending: still to go. done: started — by a scan, by staff or automatically. */
export type PitchStatus = 'pending' | 'done' | 'skipped';

export interface PitchSlot {
	team: string;
	jury: number;
	/** 1-based, unique within a jury. */
	position: number;
	/** ISO 8601: the plan, never rewritten by delays. */
	scheduledAt: string;
	status: PitchStatus;
	manual: Manual;
	/** ISO 8601, when the turn started. */
	startedAt: string | null;
	/** A member's QR has been scanned for it; staff or automatic starts are not. */
	confirmed: boolean;
}

/** A random integer in [0, n). Injected so tests, and the audit seed, can replay a draw. */
export type IntN = (n: number) => number;

/**
 * A replayable draw from a seed: mulberry32, in 32-bit integer steps the Go
 * copy (seededIntN) repeats exactly. The seed goes to the log with the draft,
 * so the same seed gives back the same order on either side.
 */
export function seededIntN(seed: number): IntN {
	let a = seed >>> 0;
	return (n) => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		const x = (t ^ (t >>> 14)) >>> 0;
		// Exact: x < 2^32 and n is a handful of teams, so x * n stays below 2^53.
		return Math.floor((x * n) / 4294967296);
	};
}

/**
 * Which block of its jury's queue a team goes in (docs/PLAN_DIA_D_V2.md §3.2):
 * the side challenges first, one group each in the list's order, so the side
 * challenge's person in the room sees them all before leaving; then the teams
 * that asked for the sponsors' jury, so the AED jury sees them early enough to
 * move them up; then the rest. Without answers (rounds off) every team is "rest".
 */
export function queueBlock(team: PitchTeam, sides: readonly SideChallenge[]): number {
	const side = team.request?.side ? sides.findIndex((s) => s.id === team.request!.side) : -1;
	if (side >= 0) return side;
	return team.request?.sponsor ? sides.length : sides.length + 1;
}

/** Fisher–Yates, in the exact order the Go copy uses, so one draw gives one order. */
export function shuffle<T>(items: readonly T[], intn: IntN): T[] {
	const out = [...items];
	for (let i = out.length - 1; i > 0; i--) {
		const j = intn(i + 1);
		[out[i], out[j]] = [out[j], out[i]];
	}
	return out;
}

/** Problems that stop a schedule being drawn: a challenge in two juries, or a repeated number. */
export function juryProblems(juries: readonly PitchJury[]): string[] {
	const problems: string[] = [];
	const owner = new Map<string, number>();
	const numbers = new Set<number>();
	for (const jury of juries) {
		if (numbers.has(jury.number)) problems.push(`jury ${jury.number} is listed twice`);
		numbers.add(jury.number);
		for (const challenge of jury.challenges) {
			const first = owner.get(challenge);
			if (first !== undefined && first !== jury.number) {
				problems.push(`challenge ${challenge} is in juries ${first} and ${jury.number}`);
			}
			owner.set(challenge, jury.number);
		}
	}
	return problems;
}

export type Exclusion = {
	team: string;
	reason: 'no-challenge' | 'no-jury' | 'not-registered' | 'no-checked-in';
};

/**
 * A draft schedule. Teams are taken in id order before any draw, so the result
 * depends on the draw alone and not on how the database happened to list them.
 * A team with nobody checked in is left out and reported, not given a turn
 * nobody can show up to. Inside each jury the order goes by block (queueBlock),
 * each block drawn on its own; with no answers it is one block, as it always was.
 */
export function generateSchedule(input: {
	teams: readonly PitchTeam[];
	juries: readonly PitchJury[];
	startAt: string;
	minutesPerTeam: number;
	intn: IntN;
	sides?: readonly SideChallenge[];
}): { slots: PitchSlot[]; excluded: Exclusion[] } {
	const sides = input.sides ?? [];
	const juryOf = new Map<string, number>();
	for (const jury of input.juries) for (const c of jury.challenges) juryOf.set(c, jury.number);

	const excluded: Exclusion[] = [];
	const byJury = new Map<number, PitchTeam[]>();
	const teams = [...input.teams].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
	for (const team of teams) {
		if (!team.challenge) excluded.push({ team: team.id, reason: 'no-challenge' });
		else if (!juryOf.has(team.challenge)) excluded.push({ team: team.id, reason: 'no-jury' });
		else if (!team.registered) excluded.push({ team: team.id, reason: 'not-registered' });
		else if (!team.members.some((m) => m.checkedIn))
			excluded.push({ team: team.id, reason: 'no-checked-in' });
		else {
			const jury = juryOf.get(team.challenge)!;
			byJury.set(jury, [...(byJury.get(jury) ?? []), team]);
		}
	}

	const start = Date.parse(input.startAt);
	const slots: PitchSlot[] = [];
	for (const jury of [...byJury.keys()].sort((a, b) => a - b)) {
		const blocks = new Map<number, PitchTeam[]>();
		for (const team of byJury.get(jury)!) {
			const b = queueBlock(team, sides);
			blocks.set(b, [...(blocks.get(b) ?? []), team]);
		}
		const order = [...blocks.keys()]
			.sort((a, b) => a - b)
			.flatMap((b) => shuffle(blocks.get(b)!, input.intn));
		order.forEach((team, index) => {
			slots.push({
				team: team.id,
				jury,
				position: index + 1,
				scheduledAt: new Date(start + index * input.minutesPerTeam * MINUTE).toISOString(),
				status: 'pending',
				manual: 'auto',
				startedAt: null,
				confirmed: false
			});
		});
	}
	return { slots, excluded };
}

/**
 * A team left out of the draw — no ticket by 12:00, say — that staff put in by
 * hand before publishing: at the end of a jury's queue, one turn after its last.
 */
export function appendToQueue(
	slots: readonly PitchSlot[],
	team: string,
	jury: number,
	minutesPerTeam: number,
	startAt: string
): PitchSlot[] {
	const queue = slots.filter((s) => s.jury === jury);
	const first = Math.min(...queue.map((s) => Date.parse(s.scheduledAt)));
	const base = Number.isFinite(first) ? first : Date.parse(startAt);
	return [
		...slots,
		{
			team,
			jury,
			position: queue.length + 1,
			scheduledAt: new Date(base + queue.length * minutesPerTeam * MINUTE).toISOString(),
			status: 'pending',
			manual: 'auto',
			startedAt: null,
			confirmed: false
		}
	];
}

/* ------------------------------------------------------------------ */
/*  Second turns (docs/PLAN_DIA_D_V2.md §3.3)                          */
/* ------------------------------------------------------------------ */

/**
 * A team's second turn: `side`, presenting again in its side challenge's
 * round (that jury's own room); `promoted`, moved up by the AED jury to the
 * end of the queue of the challenge that fits it. Staff add each one by hand.
 */
export type ExtraKind = 'side' | 'promoted';

export interface PitchExtraSlot extends PitchSlot {
	kind: ExtraKind;
}

const byPosition = (a: PitchSlot, b: PitchSlot) => a.position - b.position;

/**
 * One jury's queue as its room runs it: its own teams, then the second turns
 * sent to it, in that order. Positions run on without a gap, so every queue
 * rule (ahead, estimatedAt, overdue, decidePitchScan…) applies unchanged — call
 * them on one queue at a time, where a team is at most once.
 */
export function juryQueue(
	main: readonly PitchSlot[],
	extra: readonly PitchExtraSlot[],
	jury: number
): PitchSlot[] {
	const own = main.filter((s) => s.jury === jury).sort(byPosition);
	const last = own.length;
	const sent = extra
		.filter((s) => s.jury === jury)
		.sort(byPosition)
		.map((s, i) => ({ ...s, position: last + i + 1 }));
	return [...own.map((s) => ({ ...s })), ...sent];
}

/** Every jury that has a queue, in order. */
export function queueJuries(
	main: readonly PitchSlot[],
	extra: readonly PitchExtraSlot[]
): number[] {
	return [...new Set([...main, ...extra].map((s) => s.jury))].sort((a, b) => a - b);
}

/**
 * When a second turn added now is planned: one turn after the last planned in
 * that queue, and never sooner than the time it takes to get to the room.
 */
export function nextExtraAt(
	queue: readonly PitchSlot[],
	now: Date,
	minutesPerTeam: number,
	travelMinutes: number
): Date {
	const soonest = now.getTime() + travelMinutes * MINUTE;
	const last = Math.max(-Infinity, ...queue.map((s) => Date.parse(s.scheduledAt)));
	return new Date(Math.max(soonest, last + minutesPerTeam * MINUTE));
}

export interface TurnTime {
	jury: number;
	/** When it started, or, still to go, when it is now expected. */
	at: Date;
	pending: boolean;
}

/** All of a team's turns that still count — skipped ones do not. */
export function turnTimes(
	main: readonly PitchSlot[],
	extra: readonly PitchExtraSlot[],
	team: string,
	now: Date,
	minutesPerTeam: number
): TurnTime[] {
	const out: TurnTime[] = [];
	for (const jury of queueJuries(main, extra)) {
		const queue = juryQueue(main, extra, jury);
		const mine = queue.find((s) => s.team === team);
		if (!mine || mine.status === 'skipped') continue;
		const at =
			mine.status === 'done'
				? new Date(mine.startedAt ?? mine.scheduledAt)
				: (estimatedAt(queue, team, now, minutesPerTeam) ?? new Date(mine.scheduledAt));
		out.push({ jury, at, pending: mine.status === 'pending' });
	}
	return out;
}

/**
 * Whether two of a team's turns are too close: two turns of `minutesPerTeam`
 * need that plus the walk between rooms from one start to the next. Only a
 * pair with a turn still to go counts — two that already happened are history.
 */
export function turnsClash(
	times: readonly TurnTime[],
	minutesPerTeam: number,
	travelMinutes: number
): boolean {
	const gap = (minutesPerTeam + travelMinutes) * MINUTE;
	return times.some((a, i) =>
		times
			.slice(i + 1)
			.some((b) => (a.pending || b.pending) && Math.abs(a.at.getTime() - b.at.getTime()) < gap)
	);
}

/** Teams still to go before this one, in its own jury only. */
export function ahead(slots: readonly PitchSlot[], team: string): number {
	const mine = slots.find((s) => s.team === team);
	if (!mine) return 0;
	return slots.filter(
		(s) => s.jury === mine.jury && s.position < mine.position && s.status === 'pending'
	).length;
}

/**
 * When this team should expect to start, from how the jury is actually running.
 *
 * The clock starts at the jury's first planned turn, or at the end of the team
 * on stage when that is later; each team still ahead adds one turn. Delays move
 * the estimate, never `scheduledAt`.
 */
export function estimatedAt(
	slots: readonly PitchSlot[],
	team: string,
	now: Date,
	minutesPerTeam: number
): Date | null {
	const mine = slots.find((s) => s.team === team);
	if (!mine) return null;
	if (mine.status === 'done') return mine.startedAt ? new Date(mine.startedAt) : null;

	const jury = slots.filter((s) => s.jury === mine.jury);
	const juryStart = Math.min(...jury.map((s) => Date.parse(s.scheduledAt)));
	const lastStart = Math.max(
		-Infinity,
		...jury.filter((s) => s.startedAt).map((s) => Date.parse(s.startedAt!))
	);
	const base = Math.max(now.getTime(), juryStart, lastStart + minutesPerTeam * MINUTE);
	return new Date(base + ahead(slots, team) * minutesPerTeam * MINUTE);
}

export function onTime(
	slot: PitchSlot,
	estimate: Date | null,
	tolerance: number = PITCH_ON_TIME_TOLERANCE_MINUTES
): boolean {
	if (!estimate) return true;
	return estimate.getTime() <= Date.parse(slot.scheduledAt) + tolerance * MINUTE;
}

/**
 * When the next team of a jury should be on: its planned time, or one turn
 * after the last team that started, whichever is later.
 */
export function due(
	slots: readonly PitchSlot[],
	team: string,
	minutesPerTeam: number
): Date | null {
	const mine = slots.find((s) => s.team === team);
	if (!mine) return null;
	const starts = slots
		.filter((s) => s.jury === mine.jury && s.startedAt)
		.map((s) => Date.parse(s.startedAt!) + minutesPerTeam * MINUTE);
	return new Date(Math.max(Date.parse(mine.scheduledAt), ...starts));
}

/**
 * Per jury, the team whose turn it is and that is more than `afterMinutes`
 * past due without starting: the one holding the queue. A team staff put on
 * hold is waited for on purpose and never counted. Minutes late, by team.
 */
export function overdue(
	slots: readonly PitchSlot[],
	now: Date,
	minutesPerTeam: number,
	afterMinutes: number
): Map<string, number> {
	const late = new Map<string, number>();
	for (const s of slots) {
		if (s.status !== 'pending' || s.manual === 'off' || ahead(slots, s.team) > 0) continue;
		const by = now.getTime() - due(slots, s.team, minutesPerTeam)!.getTime();
		if (by > afterMinutes * MINUTE) late.set(s.team, Math.floor(by / MINUTE));
	}
	return late;
}

/**
 * A stretch of time participants act in: choosing the team's challenge,
 * signing up to present. Staff's switch wins over the clock — on keeps it open
 * outside its hours, off closes it early. A null `opensAt` means open from the
 * start. Mirrors pitchWindowOpen in tickets_rules.go.
 */
export function windowOpen(
	manual: Manual,
	opensAt: string | null,
	closesAt: string,
	now: Date
): boolean {
	if (manual === 'on') return true;
	if (manual === 'off') return false;
	const at = now.getTime();
	return (opensAt === null || at >= Date.parse(opensAt)) && at < Date.parse(closesAt);
}

/** What a staff screen showed of a turn when somebody asked to change it. */
export interface PitchSlotSeen {
	jury: number;
	status: PitchStatus;
	manual: Manual;
}

/**
 * Whether another staff member changed the turn since the screen loaded it:
 * then the change is refused (`changed`) rather than written over theirs.
 * Positions are left out on purpose — they shift whenever any team of the
 * jury moves, and that does not make a skip or a start any less meant.
 */
export const pitchSlotChanged = (seen: PitchSlotSeen, slot: PitchSlot) =>
	seen.jury !== slot.jury || seen.status !== slot.status || seen.manual !== slot.manual;

export type PitchScanOutcome =
	| 'recorded'
	| 'joined'
	| 'already'
	| 'not-published'
	| 'no-team'
	| 'wrong-jury'
	| 'skipped'
	| 'forced-off'
	| 'not-yet';

/**
 * What a jury's scanner should do with a QR.
 *
 * The checks run from "this is not your queue at all" to "not yet", so the
 * screen names the most useful fix: the right room before the wait. Any member
 * counts: the first one scanned starts the turn (`recorded`), every other
 * member who presents is recorded on it (`joined`). Staff's `on` skips the
 * wait only; it does not let the wrong jury through.
 */
export function decidePitchScan(input: {
	published: boolean;
	slots: readonly PitchSlot[];
	/** The scanned participant's team, if any. */
	team: string | null;
	jury: number;
	/** This person is already recorded as having presented. */
	scanned: boolean;
}): PitchScanOutcome {
	if (!input.published) return 'not-published';
	const mine = input.team ? input.slots.find((s) => s.team === input.team) : undefined;
	if (!mine) return 'no-team';
	if (mine.jury !== input.jury) return 'wrong-jury';
	if (mine.status === 'done') return input.scanned ? 'already' : 'joined';
	if (mine.status === 'skipped') return 'skipped';
	if (mine.manual === 'off') return 'forced-off';
	if (mine.manual === 'on') return 'recorded';
	return ahead(input.slots, mine.team) === 0 ? 'recorded' : 'not-yet';
}

export type QueueAlert = { team: string; left: 0 | 1 };

/**
 * The teams to tell, after a change to the queue, that one team or none is
 * left ahead of them. Only teams whose count just *reached* 1 or 0 — a team
 * that was already there has been told, and the database's unique index is
 * what stops a second message if two changes race.
 */
export function queueAlerts(
	before: readonly PitchSlot[],
	after: readonly PitchSlot[]
): QueueAlert[] {
	const alerts: QueueAlert[] = [];
	for (const slot of after) {
		if (slot.status !== 'pending') continue;
		const now = ahead(after, slot.team);
		if (now > 1) continue;
		const was = before.some((s) => s.team === slot.team) ? ahead(before, slot.team) : Infinity;
		if (now < was) alerts.push({ team: slot.team, left: now as 0 | 1 });
	}
	return alerts;
}

export type RebalanceResult =
	| { ok: true; slots: PitchSlot[]; moved: string[] }
	| {
			ok: false;
			reason: 'jury-problems' | 'challenge-started' | 'unassigned-challenge';
			challenge?: string;
	  };

/**
 * A team's challenge, once chosen, is not chosen again: only staff change it
 * (Lucía, 2026-10-23). Choosing the one it already has is not a change.
 */
export const challengeLocked = (current: string, next: string) => !!current && current !== next;

/**
 * A team's challenge changed after the draw — staff fixed it, or the choice
 * was open again. Its turn was drawn into the jury of the old challenge, which
 * does not hear the new one: the turn follows the team to the end of the queue
 * of the jury that does. Answers that jury, or null when the turn stays where
 * it is: no turn, already presented (it is history), already in the right
 * jury, or no jury hears the new challenge yet (staff see it in the panel).
 */
export function challengeFollowJury(
	slot: PitchSlot | undefined,
	juries: readonly PitchJury[],
	challenge: string
): number | null {
	if (!slot || slot.status !== 'pending') return null;
	const target = juries.find((j) => j.challenges.includes(challenge));
	if (!target || target.number === slot.jury) return null;
	return target.number;
}

/**
 * Staff change the juries after the schedule is out — one more jury turned up,
 * or one fewer. Whole challenges move, never single teams, and only challenges
 * none of whose teams has presented yet: a jury that has heard part of a
 * challenge hears the rest of it. The teams that move keep their order among
 * themselves and go on after whatever their new jury already has; every jury
 * touched is renumbered without gaps and its plan redrawn from its first turn.
 *
 * `teamChallenge` is each scheduled team's challenge; `startAt` is where a jury
 * that had no teams before starts.
 */
export function rebalance(input: {
	slots: readonly PitchSlot[];
	juries: readonly PitchJury[];
	teamChallenge: ReadonlyMap<string, string>;
	startAt: string;
	minutesPerTeam: number;
}): RebalanceResult {
	if (juryProblems(input.juries).length) return { ok: false, reason: 'jury-problems' };
	const owner = new Map<string, number>();
	for (const jury of input.juries) for (const c of jury.challenges) owner.set(c, jury.number);

	const slots = input.slots.map((s) => ({ ...s }));
	const byChallenge = new Map<string, PitchSlot[]>();
	for (const slot of slots) {
		const c = input.teamChallenge.get(slot.team) ?? '';
		byChallenge.set(c, [...(byChallenge.get(c) ?? []), slot]);
	}

	const moved: string[] = [];
	const touched = new Set<number>();
	// Challenges in a fixed order, so the same change always gives the same result.
	for (const [challenge, group] of [...byChallenge].sort(([a], [b]) => (a < b ? -1 : 1))) {
		const target = owner.get(challenge);
		if (target === undefined) return { ok: false, reason: 'unassigned-challenge', challenge };
		const from = group[0].jury;
		if (from === target) continue;
		if (group.some((s) => s.status !== 'pending')) {
			return { ok: false, reason: 'challenge-started', challenge };
		}
		const tail = Math.max(0, ...slots.filter((s) => s.jury === target).map((s) => s.position));
		group
			.sort((a, b) => a.position - b.position)
			.forEach((s, i) => {
				s.jury = target;
				s.position = tail + 1 + i;
				moved.push(s.team);
			});
		touched.add(from).add(target);
	}

	for (const jury of touched) {
		const mine = slots.filter((s) => s.jury === jury).sort((a, b) => a.position - b.position);
		const first = Math.min(
			...input.slots.filter((s) => s.jury === jury).map((s) => Date.parse(s.scheduledAt))
		);
		const base = Number.isFinite(first) ? first : Date.parse(input.startAt);
		mine.forEach((s, i) => {
			s.position = i + 1;
			// Teams that have presented keep the plan they had: it is history.
			if (s.status === 'pending') {
				s.scheduledAt = new Date(base + i * input.minutesPerTeam * 60_000).toISOString();
			}
		});
	}
	return { ok: true, slots, moved };
}
