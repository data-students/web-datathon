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
export const PITCH_START = '2026-11-15T14:00:00+01:00';

export interface SideChallenge {
	id: string;
	name: string;
	/** The jury that hears its round: the room its whole jury meets in. */
	jury: number;
}

export interface PitchJury {
	number: number;
	label: string;
	room: string;
	/** Challenge ids this jury hears. A challenge belongs to one jury only. */
	challenges: string[];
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

/** pending: still to go. done: started — by a scan, by staff or automatically. */
export type PitchStatus = 'pending' | 'done' | 'skipped';

export type Exclusion = {
	team: string;
	reason: 'no-challenge' | 'no-jury' | 'not-registered' | 'no-checked-in';
};

/* ------------------------------------------------------------------ */
/*  Second turns (docs/PLAN_DIA_D_V2.md §3.3)                          */
/* ------------------------------------------------------------------ */

/**
 * A team's second turn: `side`, presenting again in its side challenge's
 * round (that jury's own room); `promoted`, moved up by the AED jury to the
 * end of the queue of the challenge that fits it. Staff add each one by hand.
 */
export type ExtraKind = 'side' | 'promoted';

/** What a staff screen showed of a turn when somebody asked to change it. */
export interface PitchSlotSeen {
	jury: number;
	status: PitchStatus;
	manual: Manual;
}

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
