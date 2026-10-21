/**
 * Final presentations: several juries at once, each with its own queue.
 *
 * A group is a team. Juries take whole challenges, so the teams of a challenge
 * never split between juries; inside a jury the order is drawn at random. One
 * member per team — the presenter — shows their personal QR, and the jury's
 * scanner only takes it once every team ahead of them in that jury has gone.
 *
 * Free of `$lib` imports so `bun test` can load it. The server's copy is in
 * backend/extensions/tickets_rules.go, with the same test cases.
 */

import type { Manual } from './vr';

// TODO(dia-D): placeholder values, see docs/DATOS_DIA_D.md. They must match
// the pitch* constants in backend/extensions/tickets_rules.go.
export const PITCH_MINUTES_PER_TEAM = 8;
/** How far behind the plan a team can be and still read "on time". */
export const PITCH_ON_TIME_TOLERANCE_MINUTES = 5;
export const PITCH_START = '2026-11-15T09:00:00+01:00';
/** Until when a team may pick who shows the QR. */
export const PITCH_PRESENTER_DEADLINE = '2026-11-15T08:00:00+01:00';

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
	/** Everybody in the team, the leader included. */
	members: PitchMember[];
}

/** pending: still to go. done: the presenter was scanned (or staff marked it). */
export type PitchStatus = 'pending' | 'done' | 'skipped';

export interface PitchSlot {
	team: string;
	jury: number;
	/** 1-based, unique within a jury. */
	position: number;
	/** ISO 8601: the plan, never rewritten by delays. */
	scheduledAt: string;
	presenter: string;
	status: PitchStatus;
	manual: Manual;
	/** ISO 8601, when the presenter was scanned. */
	startedAt: string | null;
}

/** A random integer in [0, n). Injected so tests, and the audit seed, can replay a draw. */
export type IntN = (n: number) => number;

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

export type Exclusion = { team: string; reason: 'no-challenge' | 'no-jury' | 'no-checked-in' };

/**
 * The presenter a team ends up with: their own pick while that person is still
 * in the team, otherwise somebody who came through the door, drawn at random.
 */
export function pickPresenter(
	team: PitchTeam,
	chosen: string | undefined,
	intn: IntN
): string | null {
	if (chosen && team.members.some((m) => m.uid === chosen)) return chosen;
	const present = team.members.filter((m) => m.checkedIn).map((m) => m.uid);
	return present.length ? present[intn(present.length)] : null;
}

/**
 * A draft schedule. Teams are taken in id order before any draw, so the result
 * depends on the draw alone and not on how the database happened to list them.
 * A team with nobody checked in is left out and reported, not given a turn
 * nobody can show up to.
 */
export function generateSchedule(input: {
	teams: readonly PitchTeam[];
	juries: readonly PitchJury[];
	/** team id → the presenter the team picked. */
	presenters: ReadonlyMap<string, string>;
	startAt: string;
	minutesPerTeam: number;
	intn: IntN;
}): { slots: PitchSlot[]; excluded: Exclusion[] } {
	const juryOf = new Map<string, number>();
	for (const jury of input.juries) for (const c of jury.challenges) juryOf.set(c, jury.number);

	const excluded: Exclusion[] = [];
	const byJury = new Map<number, PitchTeam[]>();
	const teams = [...input.teams].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
	for (const team of teams) {
		if (!team.challenge) excluded.push({ team: team.id, reason: 'no-challenge' });
		else if (!juryOf.has(team.challenge)) excluded.push({ team: team.id, reason: 'no-jury' });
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
		shuffle(byJury.get(jury)!, input.intn).forEach((team, index) => {
			slots.push({
				team: team.id,
				jury,
				position: index + 1,
				scheduledAt: new Date(start + index * input.minutesPerTeam * MINUTE).toISOString(),
				// Never null: teams with nobody checked in were excluded above.
				presenter: pickPresenter(team, input.presenters.get(team.id), input.intn)!,
				status: 'pending',
				manual: 'auto',
				startedAt: null
			});
		});
	}
	return { slots, excluded };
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

export type PitchScanOutcome =
	| 'recorded'
	| 'already'
	| 'not-published'
	| 'no-team'
	| 'wrong-jury'
	| 'not-presenter'
	| 'skipped'
	| 'forced-off'
	| 'not-yet';

/**
 * What a jury's scanner should do with a QR.
 *
 * The checks run from "this is not your queue at all" to "not yet", so the
 * screen names the most useful fix: the right room before the right person,
 * the right person before the wait. Staff's `on` skips the wait only; it does
 * not let the wrong person or the wrong jury through.
 */
export function decidePitchScan(input: {
	published: boolean;
	slots: readonly PitchSlot[];
	/** The scanned participant's team, if any. */
	team: string | null;
	/** Who is in that team now, so a presenter who left is caught. */
	members: readonly string[];
	uid: string;
	jury: number;
}): PitchScanOutcome {
	if (!input.published) return 'not-published';
	const mine = input.team ? input.slots.find((s) => s.team === input.team) : undefined;
	if (!mine) return 'no-team';
	if (mine.jury !== input.jury) return 'wrong-jury';
	if (mine.presenter !== input.uid || !input.members.includes(input.uid)) return 'not-presenter';
	if (mine.status === 'done') return 'already';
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
