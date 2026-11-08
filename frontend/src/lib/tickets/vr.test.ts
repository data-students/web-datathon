// Run with `bun test src/lib/tickets` from frontend/.
// backend/extensions/tickets_rules_test.go repeats these cases.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MISSIONS } from '../missions/missions';
import {
	VR_SEATS,
	VR_WINDOW,
	assignSeat,
	canRequest,
	chooseSlot,
	effectiveStatus,
	generateSlots,
	holdsSeat,
	openSlots,
	shiftSlots,
	vrGate,
	vrSlotChanged,
	vrTicketChanged,
	type VrSlot,
	type VrTicket
} from './vr';

const at = (value: string) => new Date(value);
const slots = generateSlots('2026-11-14T17:00:00+01:00', '2026-11-14T17:50:00+01:00', 15, 16);
const ticket = (over: Partial<VrTicket> = {}): VrTicket => ({
	uid: 'u1',
	slot: slots[0].id,
	seat: 1,
	status: 'booked',
	manual: 'auto',
	...over
});

test('slots run back to back and drop a stretch too short for a turn', () => {
	assert.equal(slots.length, 3, '17:00, 17:15, 17:30; 17:45-17:50 is too short');
	assert.equal(slots[0].startsAt, '2026-11-14T16:00:00.000Z');
	assert.equal(slots[0].endsAt, slots[1].startsAt);
	assert.ok(slots.every((s) => s.capacity === 16 && s.manual === 'auto'));
	assert.equal(generateSlots(VR_WINDOW.start, VR_WINDOW.end, 15, 99)[0].capacity, VR_SEATS);
});

test('the VR window does not open before the vr mission', () => {
	const vr = MISSIONS.find((m) => m.id === 'vr')!;
	assert.ok(Date.parse(VR_WINDOW.start) >= Date.parse(vr.scheduledAt));
	assert.ok(Date.parse(VR_WINDOW.end) > Date.parse(VR_WINDOW.start));
});

test('anybody can ask for a turn until the mission is done', () => {
	assert.equal(canRequest('scheduled'), true);
	assert.equal(canRequest('open'), true);
	assert.equal(canRequest('inactive'), true);
	assert.equal(canRequest('done'), false);
});

test('requests fill the first future slot, seat by seat, and never pass 16', () => {
	const tickets: VrTicket[] = [];
	const before = at('2026-11-14T16:00:00+01:00');
	for (let n = 0; n < 60; n++) {
		const result = assignSeat(slots, tickets, `u${n}`, before);
		if (result.kind !== 'assigned') {
			assert.equal(result.kind, 'full');
			assert.ok(n >= 48, 'full only once all three slots are');
			continue;
		}
		tickets.push(ticket({ uid: `u${n}`, slot: result.slot.id, seat: result.seat }));
	}
	assert.equal(tickets.length, 48);
	for (const slot of slots) {
		const seats = tickets.filter((t) => t.slot === slot.id).map((t) => t.seat);
		assert.equal(seats.length, 16);
		assert.equal(new Set(seats).size, 16, 'no seat twice');
		assert.ok(seats.every((s) => s >= 1 && s <= 16));
	}
	assert.deepEqual(
		tickets.slice(0, 2).map((t) => [t.slot, t.seat]),
		[
			[slots[0].id, 1],
			[slots[0].id, 2]
		],
		'first come, first served'
	);
});

test('one ticket per person, ever: any earlier ticket comes back', () => {
	for (const status of ['booked', 'checked_in', 'cancelled', 'no_show'] as const) {
		const mine = ticket({ status });
		const result = assignSeat(slots, [mine], 'u1', at('2026-11-14T16:00:00+01:00'));
		assert.deepEqual(result, { kind: 'existing', ticket: mine }, status);
	}
});

test('a cancelled seat is free again, started and switched-off slots are skipped', () => {
	const cancelled = ticket({ uid: 'other', seat: 1, status: 'cancelled' });
	const first = assignSeat(slots, [cancelled], 'u2', at('2026-11-14T16:00:00+01:00'));
	assert.equal(first.kind === 'assigned' && first.seat, 1);

	const started = assignSeat(slots, [], 'u2', at('2026-11-14T17:00:00+01:00'));
	assert.equal(
		started.kind === 'assigned' && started.slot.id,
		slots[1].id,
		'a slot at its start is past'
	);

	const off: VrSlot[] = slots.map((s, i) => (i === 0 ? { ...s, manual: 'off' } : s));
	const skipped = assignSeat(off, [], 'u2', at('2026-11-14T16:00:00+01:00'));
	assert.equal(skipped.kind === 'assigned' && skipped.slot.id, slots[1].id);

	const after = assignSeat(slots, [], 'u2', at('2026-11-14T18:00:00+01:00'));
	assert.equal(after.kind, 'full');
});

test('the gate takes a ticket from two minutes early to five minutes late', () => {
	const t = ticket();
	const s = slots[0];
	assert.equal(vrGate(t, s, at('2026-11-14T16:57:59+01:00')), 'too-early');
	assert.equal(vrGate(t, s, at('2026-11-14T16:58:00+01:00')), 'ok');
	assert.equal(vrGate(t, s, at('2026-11-14T17:05:00+01:00')), 'ok');
	assert.equal(vrGate(t, s, at('2026-11-14T17:05:01+01:00')), 'too-late');
});

test('the gate: no ticket, used, cancelled, no-show and staff switches', () => {
	const s = slots[0];
	const late = at('2026-11-14T17:30:00+01:00');
	assert.equal(vrGate(null, null, late), 'no-ticket');
	assert.equal(vrGate(ticket({ status: 'cancelled' }), s, late), 'no-ticket');
	assert.equal(
		vrGate(ticket({ status: 'checked_in' }), s, late),
		'ok',
		'mission rules answer already'
	);
	assert.equal(vrGate(ticket({ status: 'no_show' }), s, late), 'too-late');
	assert.equal(vrGate(ticket({ manual: 'on' }), s, late), 'ok');
	assert.equal(vrGate(ticket({ status: 'no_show', manual: 'on' }), s, late), 'ok');
	assert.equal(vrGate(ticket(), { ...s, manual: 'on' }, late), 'ok');
	const inside = at('2026-11-14T17:01:00+01:00');
	assert.equal(vrGate(ticket({ manual: 'off' }), s, inside), 'forced-off');
	assert.equal(vrGate(ticket(), { ...s, manual: 'off' }, inside), 'forced-off');
	assert.equal(
		vrGate(ticket({ manual: 'on' }), { ...s, manual: 'off' }, inside),
		'ok',
		'ticket wins'
	);
});

test('a booked ticket past its grace reads as a no-show', () => {
	const s = slots[0];
	assert.equal(effectiveStatus(ticket(), s, at('2026-11-14T17:05:00+01:00')), 'booked');
	assert.equal(effectiveStatus(ticket(), s, at('2026-11-14T17:06:00+01:00')), 'no_show');
	assert.equal(
		effectiveStatus(ticket({ manual: 'on' }), s, at('2026-11-14T18:00:00+01:00')),
		'booked'
	);
	assert.equal(
		effectiveStatus(ticket({ status: 'checked_in' }), s, at('2026-11-14T18:00:00+01:00')),
		'checked_in'
	);
	assert.ok(holdsSeat('booked') && holdsSeat('checked_in'));
	assert.ok(!holdsSeat('cancelled') && !holdsSeat('no_show'));
});

test('a delay moves the slots from a time on, and only those', () => {
	const moved = shiftSlots(slots, slots[1].startsAt, 10);
	assert.equal(moved[0].startsAt, slots[0].startsAt);
	assert.equal(moved[1].startsAt, '2026-11-14T16:25:00.000Z');
	assert.equal(moved[2].endsAt, '2026-11-14T16:55:00.000Z');
});

test('the hour table lists choosable slots with their free seats, never who', () => {
	const tickets = [
		ticket({ uid: 'a', seat: 1 }),
		ticket({ uid: 'b', seat: 2, status: 'cancelled' })
	];
	const early = at('2026-11-14T16:00:00+01:00');
	const table = openSlots(slots, tickets, early);
	assert.deepEqual(
		table.map((o) => o.free),
		[15, 16, 16],
		'a cancelled seat is free'
	);
	assert.ok(table.every((o) => !('tickets' in o)));
	const off = slots.map((s, i) => (i === 1 ? { ...s, manual: 'off' as const } : s));
	assert.deepEqual(
		openSlots(off, [], at('2026-11-14T17:00:00+01:00')).map((o) => o.slot.id),
		[slots[2].id],
		'started and switched-off slots are left out'
	);
});

test('choosing an hour gives a ticket, or moves the one there is', () => {
	const early = at('2026-11-14T16:00:00+01:00');
	assert.deepEqual(chooseSlot(slots, [], 'u1', slots[1].id, early), {
		kind: 'assigned',
		slot: slots[1],
		seat: 1
	});
	const mine = ticket({ seat: 3 });
	assert.deepEqual(chooseSlot(slots, [mine], 'u1', slots[2].id, early), {
		kind: 'moved',
		slot: slots[2],
		seat: 1,
		from: slots[0].id
	});
	assert.deepEqual(chooseSlot(slots, [mine], 'u1', slots[0].id, early), { kind: 'same' });
});

test('a full slot refuses and leaves the old ticket alone', () => {
	const early = at('2026-11-14T16:00:00+01:00');
	const full = Array.from({ length: 16 }, (_, i) =>
		ticket({ uid: `f${i}`, slot: slots[1].id, seat: i + 1 })
	);
	const mine = ticket({ seat: 5 });
	const tickets = [...full, mine];
	assert.deepEqual(chooseSlot(slots, tickets, 'u1', slots[1].id, early), { kind: 'full' });
	assert.deepEqual(chooseSlot(slots, full, 'new', slots[1].id, early), { kind: 'full' });
	assert.deepEqual(mine, ticket({ seat: 5 }), 'nothing moved');
});

test('a ticket is fixed once its slot starts or it is no longer booked', () => {
	const early = at('2026-11-14T16:00:00+01:00');
	for (const status of ['checked_in', 'cancelled', 'no_show'] as const) {
		assert.deepEqual(chooseSlot(slots, [ticket({ status })], 'u1', slots[1].id, early), {
			kind: 'fixed'
		});
	}
	assert.deepEqual(
		chooseSlot(slots, [ticket()], 'u1', slots[2].id, at('2026-11-14T17:01:00+01:00')),
		{ kind: 'fixed' },
		'its slot has started'
	);
	assert.deepEqual(
		chooseSlot(slots, [], 'u1', slots[0].id, at('2026-11-14T17:00:00+01:00')),
		{ kind: 'unavailable' },
		'a slot at its start is past'
	);
	assert.deepEqual(chooseSlot(slots, [], 'u1', 'nope', early), { kind: 'unavailable' });
});

test('a staff change is refused when the ticket or slot is no longer what the screen showed', () => {
	const shown = { slot: slots[0].id, status: 'booked' as const, manual: 'auto' as const };
	const during = at('2026-11-14T17:02:00+01:00');
	assert.equal(vrTicketChanged(shown, ticket(), slots[0], during), false);
	assert.equal(vrTicketChanged(shown, ticket({ slot: slots[1].id }), slots[1], during), true);
	assert.equal(vrTicketChanged(shown, ticket({ manual: 'on' }), slots[0], during), true);
	assert.equal(vrTicketChanged(shown, ticket({ status: 'checked_in' }), slots[0], during), true);
	// The screen shows the effective status: past the grace it read no-show.
	const late = at('2026-11-14T17:06:00+01:00');
	assert.equal(vrTicketChanged(shown, ticket(), slots[0], late), true);
	assert.equal(vrTicketChanged({ ...shown, status: 'no_show' }, ticket(), slots[0], late), false);
	assert.equal(vrSlotChanged({ manual: 'auto' }, slots[0]), false);
	assert.equal(vrSlotChanged({ manual: 'off' }, slots[0]), true);
});
