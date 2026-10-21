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
	effectiveStatus,
	generateSlots,
	holdsSeat,
	shiftSlots,
	vrGate,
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

test('a turn can be asked for as soon as the mission is unlocked, and not once done', () => {
	assert.equal(canRequest('scheduled'), true);
	assert.equal(canRequest('open'), true);
	assert.equal(canRequest('inactive'), true);
	assert.equal(canRequest('locked'), false);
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
