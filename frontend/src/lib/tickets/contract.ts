/**
 * What the ticket screens may ask for, whoever answers.
 *
 * The screens only talk to `ticketsSource` (participants) and
 * `ticketsAdminSource` (staff) in source.ts, answered by PocketBase (live.ts,
 * backend/extensions/tickets*.go), which keeps exactly these shapes.
 *
 * Every view carries `serverNow`: countdowns run on the server's clock, never
 * on the phone's.
 *
 * Kept free of `$lib` imports so `bun test` can load it.
 */

import type { Manual, VrSlot, VrTicketSeen, VrTicketStatus } from './vr';
import type {
	Exclusion,
	ExtraKind,
	PitchJury,
	PitchRequest,
	PitchRequestSeen,
	PitchScanOutcome,
	PitchSlotSeen,
	PitchStatus,
	SideChallenge
} from './pitch';
import type { Game, ScoreEntry, VrFinal } from './vrScores';

/* ------------------------------------------------------------------ */
/*  Participant                                                        */
/* ------------------------------------------------------------------ */

export interface VrView {
	/** Staff can stop new requests, e.g. once every slot is gone. */
	queueOpen: boolean;
	/** The participant's one ticket, if they have asked for it. */
	ticket: {
		slot: VrSlot;
		seat: number;
		/** Already resolved: a booked ticket past its grace reads `no_show`. */
		status: VrTicketStatus;
		/** When the VR scanner takes it, ISO 8601. */
		window: { from: string; until: string };
	} | null;
	serverNow: string;
}

export type VrRequestResult =
	| { outcome: 'assigned' | 'existing'; view: VrView }
	/** No future slot has room. */
	| { outcome: 'full' }
	/** Staff closed the queue. */
	| { outcome: 'closed' }
	/** They have already done the `vr` mission. */
	| { outcome: 'locked' };

/** The hour table: slots still choosable and their free seats, never who holds them. */
export interface VrOpenSlots {
	slots: { slot: VrSlot; free: number }[];
	serverNow: string;
}

export type VrChooseResult =
	| { outcome: 'assigned' | 'moved' | 'same'; view: VrView }
	/** Somebody got the last seat first; the old ticket, if any, is untouched. */
	| { outcome: 'full' }
	/** That slot has started or staff switched it off. */
	| { outcome: 'unavailable' }
	/** Their ticket can no longer move: its slot started, or it was used. */
	| { outcome: 'fixed' }
	| { outcome: 'closed' }
	| { outcome: 'locked' };

export interface PitchMemberView {
	uid: string;
	name: string;
}

/** One of the team's turns, as the team page shows it. */
export interface PitchTurnView {
	jury: number;
	juryLabel: string;
	room: string;
	position: number;
	/** Teams still to go before this one, in its jury. Never their names. */
	ahead: number;
	scheduledAt: string;
	estimatedAt: string | null;
	onTime: boolean;
	status: PitchStatus;
	/** Whether the jury's scanner would start the turn right now. */
	active: boolean;
	/** Started by staff or automatically, and no member scanned yet. */
	unconfirmed: boolean;
	/** This participant's QR has been scanned: they are down as having presented. */
	meScanned: boolean;
}

export interface PitchView {
	/** False until staff publish the schedule; `turn` is null until then. */
	published: boolean;
	turn: PitchTurnView | null;
	/**
	 * Second turns, with the side rounds on: a side challenge's round, or moved
	 * up by the AED jury. Empty otherwise.
	 */
	extra: (PitchTurnView & { kind: ExtraKind })[];
	/** Choosing the team's challenge (Saturday morning). Null without a team. */
	challenge: {
		/** Any member may choose it while open and the team has none; after, only staff. */
		open: boolean;
		closesAt: string;
		/** The team's challenge id, or null. */
		current: string | null;
		/** `full` once 50 teams are already on it: pickChallenge then refuses it
		 * with `challenge-full`, even for a team that could otherwise still pick. */
		options: { id: string; name: string; full: boolean }[];
	} | null;
	/** The team's ticket to present (Sunday until 12:00). Null without a team. */
	registration: {
		open: boolean;
		opensAt: string;
		closesAt: string;
		registered: boolean;
		/** Who in the team asked for it, or last changed it. */
		by: string | null;
		/**
		 * The side rounds are on (PITCH_ROUNDS_ENABLED): the ticket also asks
		 * which side challenges to opt for. Off, it is a plain sign-up.
		 */
		rounds: boolean;
		/** The answers, while registered with the rounds on. */
		request: PitchRequest | null;
		/** What a team can opt for, up to two. */
		sides: { id: string; name: string }[];
		/**
		 * True for a team on the UPC Sostenible challenge: several people
		 * created their own GitHub team for the same submission, so staff ask
		 * which one to grade. Not gated by the side rounds, unlike `request`.
		 */
		needsEvaluationName: boolean;
		/** The exact team/repo name to grade, or "" until given. */
		evaluationTeamName: string;
		/** The team's public repo, or "" until given. Not gated by the rounds. */
		repoUrl: string;
	} | null;
	serverNow: string;
}

export interface PitchRegisterChange {
	register: boolean;
	/** The answers; only read while the side rounds are on. */
	request?: PitchRequest;
	/** The exact team/repo name to grade. Read whenever `needsEvaluationName`
	 * says so, whether the side rounds are on or not. */
	evaluationTeamName?: string;
	/** The team's public repo. Also not gated by the side rounds. */
	repoUrl?: string;
	/** What this member's screen showed. Left out, the change applies as it always did. */
	expect?: PitchRequestSeen & { evaluationTeamName?: string; repoUrl?: string };
	/**
	 * The ticket shows the team's challenge, fixed; the screens never send it.
	 * Another one than the team's is refused with `challenge-locked`.
	 */
	challenge?: string;
}

export interface TicketsSource {
	vr(): Promise<VrView>;
	requestVr(): Promise<VrRequestResult>;
	vrOpenSlots(): Promise<VrOpenSlots>;
	chooseVr(slot: string): Promise<VrChooseResult>;
	pitch(): Promise<PitchView>;
	/**
	 * Sets the team's challenge, or changes it to a different one, any number
	 * of times while it is open. Refused with `challenge-closed`, `no-team` or
	 * `not-found`.
	 */
	pickChallenge(challenge: string): Promise<PitchView>;
	/**
	 * Asks for the team's ticket, changes its answers, or withdraws it. Refused
	 * with `registration-closed`, `no-team`, `no-challenge`, `challenge-locked`, `unknown-side`,
	 * `evaluation-name-required` (UPC Sostenible, with none given), or `changed`
	 * when `expect` no longer matches.
	 */
	registerPitch(change: PitchRegisterChange): Promise<PitchView>;
}

/* ------------------------------------------------------------------ */
/*  Staff                                                              */
/* ------------------------------------------------------------------ */

export interface AuditEntry {
	at: string;
	/** Who did it: a staff email, or empty for an automatic change. */
	actor: string;
	action: string;
	targetType:
		| 'vr_ticket'
		| 'vr_slot'
		| 'vr_score'
		| 'pitch_slot'
		| 'pitch_presenter'
		| 'pitch_jury';
	targetId: string;
	/** What staff call the target — a person's name, a slot's time — when it has one. */
	targetLabel?: string;
	reason: string;
}

export interface VrSlotSummary {
	slot: VrSlot;
	tickets: {
		uid: string;
		name: string;
		seat: number;
		status: VrTicketStatus;
		manual: Manual;
	}[];
}

/**
 * Every manual change carries a reason; the server refuses one without.
 * `expect` is what the screen showed of the target: if another staff member
 * changed it meanwhile, the change is refused with `changed` instead of
 * written over theirs. Left out, the change applies as it always did.
 */
export type VrOverride = { reason: string } & (
	| {
			action: 'force_on' | 'force_off' | 'auto' | 'cancel' | 'mark_checked_in' | 'mark_no_show';
			uid: string;
			expect?: VrTicketSeen;
	  }
	| { action: 'reassign'; uid: string; slot: string; expect?: VrTicketSeen }
	| { action: 'slot_on' | 'slot_off' | 'slot_auto'; slot: string; expect?: { manual: Manual } }
	| { action: 'shift_slots'; from: string; minutes: number }
);

/**
 * VR scores (vrScores.ts). Entries are never edited: the board carries every
 * one ever written, corrections included, so the screen can show who wrote
 * what (backend/extensions/tickets_vr_scores.go).
 */
export interface VrScoreBoard {
	/** Oldest first. */
	entries: ScoreEntry[];
	names: Record<string, string>;
	/** Every slot that has started, with whoever was checked in on it. */
	slots: { slot: VrSlot; players: string[] }[];
	final: VrFinal | null;
	closed: { at: string; by: string; reason: string } | null;
	/** Every slot has ended. */
	slotsOver: boolean;
}

export type VrScoreChange =
	| {
			action: 'score';
			slot: string;
			uid: string;
			game: Game;
			attempt: number;
			kills: number;
			/** The entry this corrects; a correction needs a reason. */
			supersedes: string | null;
			reason: string;
	  }
	/** Calls the final for whoever is tied across slots right now. */
	| { action: 'call_final'; reason: string }
	| { action: 'final_response'; uid: string; response: 'accepted' | 'declined'; reason: string }
	/** Nobody accepted: staff pick the winner. */
	| { action: 'final_decide'; uid: string; reason: string }
	| { action: 'close' | 'reopen'; reason: string };

/**
 * `expect` as in VrOverride. `draft` is the draft the panel showed: before the
 * order is published, a change to a draft somebody has redrawn since is refused
 * with `changed`.
 */
export type PitchOverride = {
	reason: string;
	expect?: PitchSlotSeen;
	draft?: number;
	/**
	 * Which of the team's turns: the jury whose queue it is in. Left out, or the
	 * team's own jury, it is the turn from the draw; another jury, a second turn.
	 */
	queue?: number;
} & (
	| {
			/** `start` is "Comença presentació": the turn stops holding the queue. */
			action: 'start' | 'force_on' | 'force_off' | 'auto' | 'skip' | 'requeue';
			team: string;
	  }
	| { action: 'move'; team: string; jury: number; position: number }
	/** A team left out of the draw, at the end of a jury. Only before publishing. */
	| { action: 'add'; team: string; jury: number }
	/** Takes a second turn away (never the one from the draw). */
	| { action: 'remove'; team: string; queue: number }
);

/** A second turn, added by staff once the order is out. */
export interface PitchTurnAdd {
	team: string;
	jury: number;
	kind: ExtraKind;
	reason: string;
	/**
	 * Add it even though it is too close to another of the team's turns
	 * (refused with `clash` otherwise); the reason says why.
	 */
	force?: boolean;
}

export interface PitchScheduleRow {
	team: string;
	teamName: string;
	challenge: string;
	jury: number;
	position: number;
	scheduledAt: string;
	estimatedAt: string | null;
	/** The members whose QR a jury has scanned: who presented. */
	checkins: PitchMemberView[];
	status: PitchStatus;
	/** Started by a member's scan, not only by staff or automatically. */
	confirmed: boolean;
	/** Minutes past due while holding its jury's queue, past the alert margin. */
	overdue: number | null;
	manual: Manual;
	startedAt: string | null;
	/** The ticket's answers, with the side rounds on. */
	sides: string[];
	/** The exact repo/team to grade, or "". Not gated by the side rounds. */
	evaluationTeamName: string;
	/** The team's public repo, or "". Not gated by the side rounds. */
	repoUrl: string;
	/** The turn from the draw, or a second turn. A team can have one of each. */
	kind: 'main' | ExtraKind;
	/** Too close to another of the team's turns, as things are running now. */
	conflict: boolean;
}

export interface PitchSchedule {
	published: boolean;
	/** Counts the drafts; sent back on a move or a publish (PitchOverride.draft). */
	draft: number;
	/** The latest draft's seed, from the log: giving it again replays the draw. */
	seed: number | null;
	/** The side rounds are on (PITCH_ROUNDS_ENABLED). */
	rounds: boolean;
	sides: SideChallenge[];
	juries: PitchJury[];
	/** Every challenge, with how many teams picked it: what juries are made of. */
	challenges: { id: string; name: string; teams: number }[];
	minutesPerTeam: number;
	rows: PitchScheduleRow[];
	/** Teams the last draft left out, and why. */
	excluded: (Exclusion & { teamName: string })[];
	/** Automatic advance: off unless staff switch it on. */
	autoAdvance: boolean;
	alertMinutes: number;
	autoMinutes: number;
	/** Whether participants may still change their team's challenge. */
	challengePick: { manual: Manual; open: boolean; closesAt: string };
	/** Signing up to present, and how many teams have. */
	registration: {
		manual: Manual;
		open: boolean;
		opensAt: string;
		closesAt: string;
		registered: number;
	};
}

export interface PitchScanResult {
	outcome: PitchScanOutcome | 'invalid';
	/** The name the person scanning reads back out loud. */
	who: string;
	teamName: string;
	/** For `wrong-jury`: the jury they belong to. For `not-yet`: teams ahead. */
	jury?: number;
	ahead?: number;
}

export interface TicketsAdminSource {
	vrSlots(): Promise<VrSlotSummary[]>;
	vrQueueOpen(): Promise<boolean>;
	/** Replaces the slots. Refused once anybody holds a ticket. */
	generateVrSlots(input: {
		start: string;
		end: string;
		minutes: number;
		capacity: number;
	}): Promise<void>;
	setVrQueueOpen(open: boolean, reason: string): Promise<void>;
	vrOverride(change: VrOverride): Promise<void>;

	pitchSchedule(): Promise<PitchSchedule>;
	saveJuries(juries: PitchJury[], reason: string): Promise<void>;
	/**
	 * A new draft. Refused once the schedule is published, and with `changed`
	 * when `draft` is not the one there is. Without `seed`, a new random draw.
	 */
	generatePitch(input: {
		startAt: string;
		minutesPerTeam: number;
		seed?: number;
		draft?: number;
	}): Promise<PitchSchedule>;
	/** Refused with `changed` when `draft` is not the one there is. */
	publishPitch(draft?: number): Promise<void>;
	/**
	 * New juries for a published schedule. Moves whole challenges that have not
	 * started; refused (`challenge-started`, `unassigned-challenge`,
	 * `jury-problems`) otherwise. Answers with the teams that moved.
	 */
	rebalancePitch(juries: PitchJury[], reason: string): Promise<{ moved: string[] }>;
	/** `token` is what a member's personal QR encodes. */
	scanPitch(token: string, jury: number): Promise<PitchScanResult>;
	/**
	 * A second turn, at the end of a jury's queue. Refused with `rounds-off`,
	 * `not-published`, `no-jury`, `not-found`, `already-in-queue` or `clash`.
	 */
	addTurn(input: PitchTurnAdd): Promise<void>;
	/** The side challenges teams may opt for, and the jury of each one's round. */
	saveSides(sides: SideChallenge[], reason: string): Promise<void>;
	pitchOverride(change: PitchOverride): Promise<void>;
	/** Switches automatic advance; logged with the reason. */
	setPitchAuto(on: boolean, reason: string): Promise<void>;
	/** Closes the challenge choice early, keeps it open, or back to the clock. */
	setChallengePick(manual: Manual, reason: string): Promise<void>;
	/** The same for signing up to present. */
	setRegistration(manual: Manual, reason: string): Promise<void>;

	audit(): Promise<AuditEntry[]>;
	vrScoreBoard(): Promise<VrScoreBoard>;
	vrScoreChange(change: VrScoreChange): Promise<void>;
}
