// Run with `bun test src/lib/tickets` from frontend/.
// backend/extensions/tickets_rules_test.go repeats these cases.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	PITCH_PRESENTER_DEADLINE,
	PITCH_START,
	ahead,
	decidePitchScan,
	estimatedAt,
	generateSchedule,
	juryProblems,
	onTime,
	pickPresenter,
	queueAlerts,
	rebalance,
	shuffle,
	type IntN,
	type PitchJury,
	type PitchSlot,
	type PitchTeam
} from './pitch';

/** A replayable draw: the same numbers, in order, wrapped into range. */
const draw = (...values: number[]): IntN => {
	let i = 0;
	return (n) => values[i++ % values.length] % n;
};
const at = (value: string) => new Date(value);

const team = (id: string, challenge: string, checkedIn = true): PitchTeam => ({
	id,
	challenge,
	members: [
		{ uid: `${id}-a`, checkedIn },
		{ uid: `${id}-b`, checkedIn: false }
	]
});

const juries: PitchJury[] = [
	{ number: 1, label: 'Jurat 1', room: 'A1', challenges: ['c1'] },
	{ number: 2, label: 'Jurat 2', room: 'A2', challenges: ['c2', 'c3'] }
];

const slot = (
	team: string,
	jury: number,
	position: number,
	over: Partial<PitchSlot> = {}
): PitchSlot => ({
	team,
	jury,
	position,
	scheduledAt: new Date(
		Date.parse('2026-11-15T09:00:00+01:00') + (position - 1) * 8 * 60_000
	).toISOString(),
	presenter: `${team}-a`,
	status: 'pending',
	manual: 'auto',
	startedAt: null,
	...over
});

test('placeholder times are on the event and the deadline comes first', () => {
	assert.ok(PITCH_START.startsWith('2026-11-15'));
	assert.ok(Date.parse(PITCH_PRESENTER_DEADLINE) <= Date.parse(PITCH_START));
});

test('shuffle is Fisher–Yates, replayable, and keeps every item', () => {
	assert.deepEqual(shuffle(['a', 'b', 'c', 'd'], draw(0)), ['b', 'c', 'd', 'a']);
	assert.deepEqual(shuffle(['a', 'b', 'c', 'd'], draw(3, 2, 1)), ['a', 'b', 'c', 'd']);
	const big = Array.from({ length: 30 }, (_, i) => i);
	const once = shuffle(big, draw(7, 3, 11, 5));
	assert.deepEqual(once, shuffle(big, draw(7, 3, 11, 5)));
	assert.deepEqual(
		[...once].sort((a, b) => a - b),
		big
	);
});

test('a challenge may be in one jury only', () => {
	assert.deepEqual(juryProblems(juries), []);
	assert.equal(
		juryProblems([...juries, { number: 3, label: '', room: '', challenges: ['c1'] }]).length,
		1
	);
	assert.equal(juryProblems([juries[0], { ...juries[1], number: 1 }]).length, 1);
});

test('the presenter is the team pick while still a member, else somebody checked in', () => {
	const t = team('t1', 'c1');
	assert.equal(pickPresenter(t, 't1-b', draw(0)), 't1-b', 'their pick, checked in or not');
	assert.equal(pickPresenter(t, 'gone', draw(0)), 't1-a', 'a pick who left falls back');
	assert.equal(pickPresenter(t, undefined, draw(0)), 't1-a');
	assert.equal(pickPresenter(team('t2', 'c1', false), undefined, draw(0)), null);
});

test('the schedule keeps challenges in their jury, numbers turns and leaves out who cannot come', () => {
	const teams = [
		team('t4', 'c2'),
		team('t1', 'c1'),
		team('t3', 'c3'),
		team('t2', 'c1'),
		team('t5', ''),
		team('t6', 'c9'),
		team('t7', 'c1', false)
	];
	const { slots, excluded } = generateSchedule({
		teams,
		juries,
		presenters: new Map([['t2', 't2-b']]),
		startAt: '2026-11-15T09:00:00+01:00',
		minutesPerTeam: 8,
		intn: draw(0)
	});

	assert.deepEqual(excluded, [
		{ team: 't5', reason: 'no-challenge' },
		{ team: 't6', reason: 'no-jury' },
		{ team: 't7', reason: 'no-checked-in' }
	]);
	assert.deepEqual(
		slots.map((s) => [s.team, s.jury, s.position]),
		[
			['t2', 1, 1],
			['t1', 1, 2],
			['t4', 2, 1],
			['t3', 2, 2]
		]
	);
	assert.equal(slots[0].presenter, 't2-b');
	assert.equal(slots[1].presenter, 't1-a');
	assert.equal(slots[1].scheduledAt, '2026-11-15T08:08:00.000Z');
	assert.equal(slots[2].scheduledAt, '2026-11-15T08:00:00.000Z', 'juries run in parallel');
	assert.ok(slots.every((s) => s.status === 'pending' && s.manual === 'auto'));
});

test('teams ahead count the own jury only, and only those still to go', () => {
	const slots = [
		slot('a', 1, 1, { status: 'done' }),
		slot('b', 1, 2, { status: 'skipped' }),
		slot('c', 1, 3),
		slot('d', 1, 4),
		slot('x', 2, 1),
		slot('y', 2, 2)
	];
	assert.equal(ahead(slots, 'c'), 0);
	assert.equal(ahead(slots, 'd'), 1);
	assert.equal(ahead(slots, 'y'), 1);
	assert.equal(ahead(slots, 'nobody'), 0);
});

test('the estimate starts at the plan, follows the team on stage and absorbs delays', () => {
	const fresh = [slot('a', 1, 1), slot('b', 1, 2), slot('c', 1, 3)];
	assert.equal(
		estimatedAt(fresh, 'c', at('2026-11-15T07:00:00+01:00'), 8)?.toISOString(),
		'2026-11-15T08:16:00.000Z'
	);

	// a went on at 09:10, ten minutes late: b at 09:18, c at 09:26.
	const late = [
		slot('a', 1, 1, { status: 'done', startedAt: '2026-11-15T08:10:00.000Z' }),
		slot('b', 1, 2),
		slot('c', 1, 3)
	];
	const now = at('2026-11-15T09:12:00+01:00');
	assert.equal(estimatedAt(late, 'b', now, 8)?.toISOString(), '2026-11-15T08:18:00.000Z');
	const c = estimatedAt(late, 'c', now, 8);
	assert.equal(c?.toISOString(), '2026-11-15T08:26:00.000Z');
	assert.equal(onTime(late[2], c, 5), false, '09:26 against 09:16 + 5');
	assert.equal(
		onTime(late[1], estimatedAt(late, 'b', now, 8), 5),
		false,
		'09:18 against 09:08 + 5'
	);
	assert.equal(
		onTime(late[1], estimatedAt(late, 'b', now, 8), 10),
		true,
		'inside a wider tolerance'
	);
});

test('a team on stage is estimated at its start; running over pushes the next', () => {
	const slots = [
		slot('a', 1, 1, { status: 'done', startedAt: '2026-11-15T08:00:00.000Z' }),
		slot('b', 1, 2)
	];
	assert.equal(
		estimatedAt(slots, 'a', at('2026-11-15T09:30:00+01:00'), 8)?.toISOString(),
		'2026-11-15T08:00:00.000Z'
	);
	assert.equal(
		estimatedAt(slots, 'b', at('2026-11-15T09:20:00+01:00'), 8)?.toISOString(),
		'2026-11-15T08:20:00.000Z'
	);
	assert.equal(estimatedAt(slots, 'nobody', at('2026-11-15T09:20:00+01:00'), 8), null);
});

test('the jury scanner takes the presenter of the next team in that jury, and nobody else', () => {
	const slots = [
		slot('a', 1, 1, { status: 'done' }),
		slot('b', 1, 2),
		slot('c', 1, 3),
		slot('s', 1, 4, { status: 'skipped' })
	];
	const scan = (over: Partial<Parameters<typeof decidePitchScan>[0]>) =>
		decidePitchScan({
			published: true,
			slots,
			team: 'b',
			members: ['b-a', 'b-b'],
			uid: 'b-a',
			jury: 1,
			...over
		});

	assert.equal(scan({}), 'recorded');
	assert.equal(scan({ published: false }), 'not-published');
	assert.equal(scan({ team: null }), 'no-team');
	assert.equal(scan({ team: 'z' }), 'no-team');
	assert.equal(scan({ jury: 2 }), 'wrong-jury');
	assert.equal(scan({ uid: 'b-b' }), 'not-presenter');
	assert.equal(scan({ members: ['b-b'] }), 'not-presenter', 'a presenter who left the team');
	assert.equal(scan({ team: 'a', members: ['a-a'], uid: 'a-a' }), 'already');
	assert.equal(scan({ team: 's', members: ['s-a'], uid: 's-a' }), 'skipped');
	assert.equal(scan({ team: 'c', members: ['c-a'], uid: 'c-a' }), 'not-yet');
});

test('staff switches: on skips the wait only, off stops the scan', () => {
	const slots = [
		slot('a', 1, 1),
		slot('b', 1, 2, { manual: 'on' }),
		slot('c', 1, 3, { manual: 'off' })
	];
	const scan = (team: string, uid = `${team}-a`, jury = 1) =>
		decidePitchScan({ published: true, slots, team, members: [`${team}-a`], uid, jury });
	assert.equal(scan('b'), 'recorded');
	assert.equal(scan('b', 'b-a', 2), 'wrong-jury');
	assert.equal(scan('b', 'stranger'), 'not-presenter');
	assert.equal(scan('a'), 'recorded');
	assert.equal(slots[0].status, 'pending');
	assert.equal(
		decidePitchScan({
			published: true,
			slots: [slot('c', 1, 1, { manual: 'off' })],
			team: 'c',
			members: ['c-a'],
			uid: 'c-a',
			jury: 1
		}),
		'forced-off'
	);
});

test('alerts go out once a team reaches one or none ahead, in its jury only', () => {
	const before = [
		slot('a', 1, 1),
		slot('b', 1, 2),
		slot('c', 1, 3),
		slot('d', 1, 4),
		slot('x', 2, 1),
		slot('y', 2, 2)
	];
	const after = before.map((s) => (s.team === 'a' ? { ...s, status: 'done' as const } : s));
	assert.deepEqual(queueAlerts(before, after), [
		{ team: 'b', left: 0 },
		{ team: 'c', left: 1 }
	]);
	assert.deepEqual(queueAlerts(after, after), [], 'nothing changed, nothing sent');

	const skipTwo = after.map((s) =>
		s.team === 'b' || s.team === 'c' ? { ...s, status: 'skipped' as const } : s
	);
	assert.deepEqual(queueAlerts(after, skipTwo), [{ team: 'd', left: 0 }], 'straight to none');
});

test('rebalancing moves whole challenges that have not started, and nothing else', () => {
	// Jury 1: c1 (a done, b) · Jury 2: c2 (x, y) and c3 (z).
	const slots = [
		slot('a', 1, 1, { status: 'done' }),
		slot('b', 1, 2),
		slot('x', 2, 1),
		slot('y', 2, 2),
		slot('z', 2, 3)
	];
	const teamChallenge = new Map([
		['a', 'c1'],
		['b', 'c1'],
		['x', 'c2'],
		['y', 'c2'],
		['z', 'c3']
	]);
	const base = { slots, teamChallenge, startAt: '2026-11-15T09:00:00+01:00', minutesPerTeam: 8 };

	// A third jury takes c3.
	const three = rebalance({
		...base,
		juries: [
			{ number: 1, label: '', room: '', challenges: ['c1'] },
			{ number: 2, label: '', room: '', challenges: ['c2'] },
			{ number: 3, label: '', room: '', challenges: ['c3'] }
		]
	});
	assert.ok(three.ok);
	assert.deepEqual(three.moved, ['z']);
	assert.deepEqual(
		three.slots.map((s) => [s.team, s.jury, s.position]),
		[
			['a', 1, 1],
			['b', 1, 2],
			['x', 2, 1],
			['y', 2, 2],
			['z', 3, 1]
		]
	);
	assert.equal(
		three.slots[4].scheduledAt,
		'2026-11-15T08:00:00.000Z',
		'a new jury starts at the start'
	);
	assert.equal(slots[4].jury, 2, 'the input is not changed');

	// Jury 2 goes away: c2 and c3 join jury 1 after b, in their order.
	const one = rebalance({
		...base,
		juries: [{ number: 1, label: '', room: '', challenges: ['c1', 'c2', 'c3'] }]
	});
	assert.ok(one.ok);
	assert.deepEqual(
		one.slots.filter((s) => s.jury === 1).map((s) => [s.team, s.position, s.scheduledAt]),
		[
			['a', 1, slots[0].scheduledAt],
			['b', 2, '2026-11-15T08:08:00.000Z'],
			['x', 3, '2026-11-15T08:16:00.000Z'],
			['y', 4, '2026-11-15T08:24:00.000Z'],
			['z', 5, '2026-11-15T08:32:00.000Z']
		]
	);

	// c1 has started in jury 1: it cannot move.
	const started = rebalance({
		...base,
		juries: [{ number: 2, label: '', room: '', challenges: ['c1', 'c2', 'c3'] }]
	});
	assert.deepEqual(started, { ok: false, reason: 'challenge-started', challenge: 'c1' });

	// A challenge left without a jury, or in two.
	const orphan = rebalance({
		...base,
		juries: [{ number: 1, label: '', room: '', challenges: ['c1', 'c2'] }]
	});
	assert.deepEqual(orphan, { ok: false, reason: 'unassigned-challenge', challenge: 'c3' });
	const twice = rebalance({
		...base,
		juries: [
			{ number: 1, label: '', room: '', challenges: ['c1', 'c2'] },
			{ number: 2, label: '', room: '', challenges: ['c2', 'c3'] }
		]
	});
	assert.deepEqual(twice, { ok: false, reason: 'jury-problems' });
});
