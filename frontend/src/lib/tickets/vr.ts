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
/** How late somebody may arrive after their slot starts and still get in. */
export const VR_GRACE_MINUTES = 5;
/** How early the scanner accepts them, so a queue can form at the door. */
export const VR_EARLY_MINUTES = 2;
/** When the VR runs. The first slot must not open before the `vr` mission. */
export const VR_WINDOW = {
	start: '2026-11-14T16:30:00+01:00',
	end: '2026-11-14T19:00:00+01:00'
} as const;

const MINUTE = 60_000;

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

export interface VrTicket {
	uid: string;
	slot: string;
	seat: number;
	status: VrTicketStatus;
	manual: Manual;
}

/** The statuses that hold a seat. Mirrors the partial unique index on (slot, seat). */
export const holdsSeat = (status: VrTicketStatus) => status === 'booked' || status === 'checked_in';

/**
 * Back-to-back slots covering [start, end). A last stretch shorter than a slot
 * is dropped: a turn that cannot run its full length is a turn cut short.
 */
export function generateSlots(
	start: string,
	end: string,
	minutes: number = VR_SLOT_MINUTES,
	capacity: number = VR_SEATS
): VrSlot[] {
	const slots: VrSlot[] = [];
	const last = Date.parse(end);
	for (let at = Date.parse(start); at + minutes * MINUTE <= last; at += minutes * MINUTE) {
		const startsAt = new Date(at).toISOString();
		slots.push({
			id: startsAt,
			startsAt,
			endsAt: new Date(at + minutes * MINUTE).toISOString(),
			capacity: Math.min(capacity, VR_SEATS),
			manual: 'auto'
		});
	}
	return slots;
}

/** Moves every slot starting at or after `from` by `minutes`, for a running delay. */
export function shiftSlots(slots: readonly VrSlot[], from: string, minutes: number): VrSlot[] {
	const cut = Date.parse(from);
	return slots.map((slot) => {
		if (Date.parse(slot.startsAt) < cut) return slot;
		return {
			...slot,
			startsAt: new Date(Date.parse(slot.startsAt) + minutes * MINUTE).toISOString(),
			endsAt: new Date(Date.parse(slot.endsAt) + minutes * MINUTE).toISOString()
		};
	});
}

/**
 * Whether the `vr` mission lets somebody ask for a turn: anybody who has not
 * done it yet, even before the VR opens — the point is that the queue forms
 * early. Refused, the answer is still called `locked` in the contract.
 */
export const canRequest = (missionStatus: string) => missionStatus !== 'done';

export type Assignment =
	| { kind: 'existing'; ticket: VrTicket }
	| { kind: 'assigned'; slot: VrSlot; seat: number }
	| { kind: 'full' };

/**
 * Where the next request goes: the first future slot with room, on its first
 * free seat. Somebody who already has a ticket gets that one back, whatever
 * state it is in — one turn per person, ever.
 *
 * The server runs this inside a transaction and the unique indexes back it up,
 * so a caller racing another one gets a collision to retry, never a 17th seat.
 */
export function assignSeat(
	slots: readonly VrSlot[],
	tickets: readonly VrTicket[],
	uid: string,
	now: Date
): Assignment {
	const mine = tickets.find((t) => t.uid === uid);
	if (mine) return { kind: 'existing', ticket: mine };

	const ordered = [...slots].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
	for (const slot of ordered) {
		if (slot.manual === 'off' || Date.parse(slot.startsAt) <= now.getTime()) continue;
		const taken = new Set(
			tickets.filter((t) => t.slot === slot.id && holdsSeat(t.status)).map((t) => t.seat)
		);
		for (let seat = 1; seat <= Math.min(slot.capacity, VR_SEATS); seat++) {
			if (!taken.has(seat)) return { kind: 'assigned', slot, seat };
		}
	}
	return { kind: 'full' };
}

/** When the scanner takes this slot's tickets: a little early, until the grace runs out. */
export function scanWindow(slot: VrSlot): { from: number; until: number } {
	const start = Date.parse(slot.startsAt);
	return { from: start - VR_EARLY_MINUTES * MINUTE, until: start + VR_GRACE_MINUTES * MINUTE };
}

/**
 * A booked ticket whose grace has run out is a no-show, whether or not anybody
 * has written that down yet. The server stores it lazily; this is what it means.
 */
export function effectiveStatus(ticket: VrTicket, slot: VrSlot, now: Date): VrTicketStatus {
	if (ticket.status !== 'booked' || ticket.manual === 'on' || slot.manual === 'on') {
		return ticket.status;
	}
	return now.getTime() > scanWindow(slot).until ? 'no_show' : 'booked';
}

export type VrGateOutcome = 'ok' | 'no-ticket' | 'too-early' | 'too-late' | 'forced-off';

/**
 * Whether a VR *visit* scan may go on to the mission rules.
 *
 * Only ever called for mode `visit` on mission `vr`. A ticket already used
 * passes, so the mission rules answer `already` as for any repeated scan.
 * Staff's switches win over the clock: the ticket's first, then the slot's.
 */
export function vrGate(ticket: VrTicket | null, slot: VrSlot | null, now: Date): VrGateOutcome {
	if (!ticket || !slot || ticket.status === 'cancelled') return 'no-ticket';
	if (ticket.status === 'checked_in') return 'ok';
	if (ticket.manual === 'off') return 'forced-off';
	if (ticket.manual === 'on') return 'ok';
	if (slot.manual === 'off') return 'forced-off';
	if (slot.manual === 'on') return 'ok';
	if (ticket.status === 'no_show') return 'too-late';

	const { from, until } = scanWindow(slot);
	if (now.getTime() < from) return 'too-early';
	if (now.getTime() > until) return 'too-late';
	return 'ok';
}

/** What a staff screen showed of a ticket when somebody asked to change it. */
export interface VrTicketSeen {
	slot: string;
	/** As the screen shows it: the effective status. */
	status: VrTicketStatus;
	manual: Manual;
}

/**
 * Whether another staff member changed the ticket since the screen loaded it.
 * Then the change is refused (`changed`) rather than written over theirs: the
 * second person looks again and decides with what is there now.
 */
export function vrTicketChanged(
	seen: VrTicketSeen,
	ticket: VrTicket,
	slot: VrSlot | null,
	now: Date
): boolean {
	const status = slot ? effectiveStatus(ticket, slot, now) : ticket.status;
	return seen.slot !== ticket.slot || seen.status !== status || seen.manual !== ticket.manual;
}

/** The same for a slot's switch. */
export const vrSlotChanged = (seen: { manual: Manual }, slot: VrSlot) =>
	seen.manual !== slot.manual;

/** First free seat in a slot, ignoring `except`'s own seat so a move can reuse it. */
export function firstFreeSeat(
	slot: VrSlot,
	tickets: readonly VrTicket[],
	except?: string
): number | null {
	const taken = new Set(
		tickets
			.filter((t) => t.slot === slot.id && holdsSeat(t.status) && t.uid !== except)
			.map((t) => t.seat)
	);
	for (let seat = 1; seat <= Math.min(slot.capacity, VR_SEATS); seat++) {
		if (!taken.has(seat)) return seat;
	}
	return null;
}

/** A slot as a participant sees it: when, and how many seats are free. Never who. */
export interface OpenSlot {
	slot: VrSlot;
	free: number;
}

/** A slot can still be chosen while it has not started and staff have not switched it off. */
const choosable = (slot: VrSlot, now: Date) =>
	slot.manual !== 'off' && Date.parse(slot.startsAt) > now.getTime();

/** The hour table: every slot still choosable, full ones included so the table does not jump. */
export function openSlots(
	slots: readonly VrSlot[],
	tickets: readonly VrTicket[],
	now: Date
): OpenSlot[] {
	return [...slots]
		.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
		.filter((slot) => choosable(slot, now))
		.map((slot) => {
			const held = tickets.filter((t) => t.slot === slot.id && holdsSeat(t.status)).length;
			return { slot, free: Math.max(0, Math.min(slot.capacity, VR_SEATS) - held) };
		});
}

export type Choice =
	| { kind: 'assigned'; slot: VrSlot; seat: number }
	| { kind: 'moved'; slot: VrSlot; seat: number; from: string }
	/** Already in that slot: nothing to do. */
	| { kind: 'same' }
	| { kind: 'full' }
	/** The slot does not exist, has started or staff switched it off. */
	| { kind: 'unavailable' }
	/** Their ticket can no longer move: its slot started, or it was used, missed or cancelled. */
	| { kind: 'fixed' };

/**
 * A participant picking their own hour, so friends can pick the same one. No
 * seat is held for anybody: whoever asks first gets it.
 *
 * Without a ticket it gives one; with a booked ticket whose slot has not
 * started it moves that same ticket — still one turn per person. The server
 * runs this in a transaction: the new seat is taken and the old one freed in a
 * single write, so a move never leaves somebody with two seats or none.
 */
export function chooseSlot(
	slots: readonly VrSlot[],
	tickets: readonly VrTicket[],
	uid: string,
	slotId: string,
	now: Date
): Choice {
	const target = slots.find((s) => s.id === slotId);
	if (!target || !choosable(target, now)) return { kind: 'unavailable' };

	const mine = tickets.find((t) => t.uid === uid);
	if (mine) {
		if (mine.status !== 'booked') return { kind: 'fixed' };
		const current = slots.find((s) => s.id === mine.slot);
		if (current && Date.parse(current.startsAt) <= now.getTime()) return { kind: 'fixed' };
		if (mine.slot === slotId) return { kind: 'same' };
	}
	const seat = firstFreeSeat(target, tickets, uid);
	if (seat === null) return { kind: 'full' };
	return mine
		? { kind: 'moved', slot: target, seat, from: mine.slot }
		: { kind: 'assigned', slot: target, seat };
}
