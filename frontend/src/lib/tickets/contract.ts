/**
 * What the ticket screens may ask for, whoever answers.
 *
 * The screens only talk to `ticketsSource` (participants) and
 * `ticketsAdminSource` (staff) in source.ts. Today the only implementation is
 * the mock in mock.ts; the PocketBase one arrives with the backend (phase T7 of
 * docs/PLAN_TICKETS.md) and must keep exactly these shapes.
 *
 * Every view carries `serverNow`: countdowns run on the server's clock, never
 * on the phone's.
 *
 * Kept free of `$lib` imports so `bun test` can load it.
 */

import type { Manual, VrSlot, VrTicketStatus } from './vr';
import type { Exclusion, PitchJury, PitchScanOutcome, PitchStatus } from './pitch';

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
	/** The `vr` mission is not unlocked for them, or already done. */
	| { outcome: 'locked' };

export interface PitchMemberView {
	uid: string;
	name: string;
}

export interface PitchView {
	/** False until staff publish the schedule; `turn` is null until then. */
	published: boolean;
	turn: {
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
		/** Whether the jury's scanner would take the presenter's QR right now. */
		active: boolean;
		presenter: PitchMemberView & { isMe: boolean };
	} | null;
	/** Who shows the QR, and whether the team can still change it. */
	presenterChoice: {
		deadline: string;
		canChange: boolean;
		members: PitchMemberView[];
		chosen: string | null;
	} | null;
	serverNow: string;
}

export interface TicketsSource {
	/** True while the numbers are invented; the screen says so. */
	readonly mock: boolean;
	vr(): Promise<VrView>;
	requestVr(): Promise<VrRequestResult>;
	pitch(): Promise<PitchView>;
	choosePresenter(uid: string): Promise<PitchView>;
}

/* ------------------------------------------------------------------ */
/*  Staff                                                              */
/* ------------------------------------------------------------------ */

export interface AuditEntry {
	at: string;
	/** Who did it: a staff email, or a participant's name for a presenter pick. */
	actor: string;
	action: string;
	targetType: 'vr_ticket' | 'vr_slot' | 'pitch_slot' | 'pitch_presenter' | 'pitch_jury';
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

/** Every manual change carries a reason; the server refuses one without. */
export type VrOverride = { reason: string } & (
	| {
			action: 'force_on' | 'force_off' | 'auto' | 'cancel' | 'mark_checked_in' | 'mark_no_show';
			uid: string;
	  }
	| { action: 'reassign'; uid: string; slot: string }
	| { action: 'slot_on' | 'slot_off' | 'slot_auto'; slot: string }
	| { action: 'shift_slots'; from: string; minutes: number }
);

export type PitchOverride = { reason: string } & (
	| {
			action: 'mark_done' | 'force_on' | 'force_off' | 'auto' | 'skip' | 'requeue';
			team: string;
	  }
	| { action: 'move'; team: string; jury: number; position: number }
	| { action: 'change_presenter'; team: string; uid: string }
);

export interface PitchScheduleRow {
	team: string;
	teamName: string;
	challenge: string;
	jury: number;
	position: number;
	scheduledAt: string;
	estimatedAt: string | null;
	presenter: PitchMemberView;
	/** Everybody in the team now, for changing the presenter. */
	members: PitchMemberView[];
	status: PitchStatus;
	manual: Manual;
	startedAt: string | null;
}

export interface PitchSchedule {
	published: boolean;
	juries: PitchJury[];
	/** Every challenge, with how many teams picked it: what juries are made of. */
	challenges: { id: string; name: string; teams: number }[];
	minutesPerTeam: number;
	rows: PitchScheduleRow[];
	/** Teams the last draft left out, and why. */
	excluded: (Exclusion & { teamName: string })[];
}

export interface PitchScanResult {
	outcome: PitchScanOutcome | 'invalid';
	/** The name the person scanning reads back out loud. */
	who: string;
	teamName: string;
	/** For `wrong-jury`: the jury they belong to. For `not-yet`: teams ahead. */
	jury?: number;
	ahead?: number;
	/** For `not-presenter`: who should be showing the QR. */
	presenter?: string;
}

export interface TicketsAdminSource {
	readonly mock: boolean;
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
	/** A new draft. Refused once the schedule is published. */
	generatePitch(input: { startAt: string; minutesPerTeam: number }): Promise<PitchSchedule>;
	publishPitch(): Promise<void>;
	/**
	 * New juries for a published schedule. Moves whole challenges that have not
	 * started; refused (`challenge-started`, `unassigned-challenge`,
	 * `jury-problems`) otherwise. Answers with the teams that moved.
	 */
	rebalancePitch(juries: PitchJury[], reason: string): Promise<{ moved: string[] }>;
	/** `token` is what the presenter's personal QR encodes. */
	scanPitch(token: string, jury: number): Promise<PitchScanResult>;
	pitchOverride(change: PitchOverride): Promise<void>;

	audit(): Promise<AuditEntry[]>;
}
