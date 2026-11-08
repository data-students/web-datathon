/**
 * VR turns: 16 headsets, so the queue lives on the server instead of at the door.
 *
 * Only what decides a turn lives here, free of `$lib` imports so `bun test` can
 * load it. backend/extensions/tickets_rules.go enforces the same rules; the two
 * share their test cases, as missions.ts and missions_rules.go do.
 *
 * The participant's personal QR is the same one as everywhere else. A slot only
 * limits *recording the VR visit*; claiming any prize never goes through here.
 */

/** Headsets that run at once. The schema caps a seat number at this too. */
export const VR_SEATS = 16;

// Day-D values (docs/PLAN_DIA_D.md). TODO(dia-D): change them in
// docs/DATOS_DIA_D.md first; they must match the vr* constants in
// backend/extensions/tickets_rules.go.
export const VR_SLOT_MINUTES = 15;
/** When the VR runs. The first slot must not open before the `vr` mission. */
export const VR_WINDOW = {
	start: '2026-11-14T16:30:00+01:00',
	end: '2026-11-14T19:00:00+01:00'
} as const;

/** auto follows the clock; on/off is staff overriding it. */
export type Manual = 'auto' | 'on' | 'off';

export interface VrSlot {
	id: string;
	/** ISO 8601. */
	startsAt: string;
	endsAt: string;
	capacity: number;
	manual: Manual;
}

export type VrTicketStatus = 'booked' | 'checked_in' | 'cancelled' | 'no_show';

/** The statuses that hold a seat. Mirrors the partial unique index on (slot, seat). */
export const holdsSeat = (status: VrTicketStatus) => status === 'booked' || status === 'checked_in';

export type VrGateOutcome = 'ok' | 'no-ticket' | 'too-early' | 'too-late' | 'forced-off';

/** What a staff screen showed of a ticket when somebody asked to change it. */
export interface VrTicketSeen {
	slot: string;
	/** As the screen shows it: the effective status. */
	status: VrTicketStatus;
	manual: Manual;
}
