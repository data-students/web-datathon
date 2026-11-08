// Run with `bun test src/lib/tickets` from frontend/.
// backend/extensions/tickets_rules_test.go repeats these cases.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	PITCH_START,
	ahead,
	appendToQueue,
	challengeFollowJury,
	challengeLocked,
	decidePitchScan,
	due,
	estimatedAt,
	generateSchedule,
	juryProblems,
	juryQueue,
	nextExtraAt,
	onTime,
	overdue,
	pitchSlotChanged,
	queueAlerts,
	rebalance,
	seededIntN,
	turnTimes,
	turnsClash,
	requestChanged,
	requestProblem,
	shuffle,
	windowOpen,
	type IntN,
	type PitchExtraSlot,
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

const team = (id: string, challenge: string, checkedIn = true, registered = true): PitchTeam => ({
	id,
	challenge,
	registered,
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
	status: 'pending',
	manual: 'auto',
	startedAt: null,
	confirmed: false,
	...over
});

test('placeholder times are on the event', () => {
	assert.ok(PITCH_START.startsWith('2026-11-15'));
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

test('the schedule keeps challenges in their jury, numbers turns and leaves out who cannot come', () => {
	const teams = [
		team('t4', 'c2'),
		team('t1', 'c1'),
		team('t3', 'c3'),
		team('t2', 'c1'),
		team('t5', ''),
		team('t6', 'c9'),
		team('t7', 'c1', false),
		team('t8', 'c1', true, false)
	];
	const { slots, excluded } = generateSchedule({
		teams,
		juries,
		startAt: '2026-11-15T09:00:00+01:00',
		minutesPerTeam: 8,
		intn: draw(0)
	});

	assert.deepEqual(excluded, [
		{ team: 't5', reason: 'no-challenge' },
		{ team: 't6', reason: 'no-jury' },
		{ team: 't7', reason: 'no-checked-in' },
		{ team: 't8', reason: 'not-registered' }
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

test('the jury scanner takes any member of the next team in that jury', () => {
	const slots = [
		slot('a', 1, 1, { status: 'done' }),
		slot('b', 1, 2),
		slot('c', 1, 3),
		slot('s', 1, 4, { status: 'skipped' })
	];
	const scan = (over: Partial<Parameters<typeof decidePitchScan>[0]>) =>
		decidePitchScan({ published: true, slots, team: 'b', jury: 1, scanned: false, ...over });

	assert.equal(scan({}), 'recorded', 'the first member starts the turn');
	assert.equal(scan({ published: false }), 'not-published');
	assert.equal(scan({ team: null }), 'no-team');
	assert.equal(scan({ team: 'z' }), 'no-team');
	assert.equal(scan({ jury: 2 }), 'wrong-jury');
	assert.equal(scan({ team: 'a' }), 'joined', 'another member once it has started');
	assert.equal(scan({ team: 'a', scanned: true }), 'already');
	assert.equal(scan({ team: 's' }), 'skipped');
	assert.equal(scan({ team: 'c' }), 'not-yet');
});

test('staff switches: on skips the wait only, off stops the scan', () => {
	const slots = [
		slot('a', 1, 1),
		slot('b', 1, 2, { manual: 'on' }),
		slot('c', 1, 3, { manual: 'off' })
	];
	const scan = (team: string, jury = 1) =>
		decidePitchScan({ published: true, slots, team, jury, scanned: false });
	assert.equal(scan('b'), 'recorded');
	assert.equal(scan('b', 2), 'wrong-jury');
	assert.equal(scan('a'), 'recorded');
	assert.equal(slots[0].status, 'pending');
	assert.equal(
		decidePitchScan({
			published: true,
			slots: [slot('c', 1, 1, { manual: 'off' })],
			team: 'c',
			jury: 1,
			scanned: false
		}),
		'forced-off'
	);
});

test('the turn holding a jury is flagged past the margin; a team on hold is waited for', () => {
	const slots = [
		slot('a', 1, 1, { status: 'done', startedAt: '2026-11-15T09:05:00+01:00' }),
		slot('b', 1, 2),
		slot('c', 1, 3),
		slot('x', 2, 1)
	];
	// b is due at 09:13 (a ran late), x at 09:00.
	assert.equal(due(slots, 'b', 8)?.getTime(), Date.parse('2026-11-15T09:13:00+01:00'));
	assert.deepEqual([...overdue(slots, at('2026-11-15T09:04:00+01:00'), 8, 5)], []);
	assert.deepEqual(
		[...overdue(slots, at('2026-11-15T09:19:00+01:00'), 8, 5)],
		[
			['b', 6],
			['x', 19]
		]
	);
	assert.deepEqual([...overdue(slots, at('2026-11-15T09:19:00+01:00'), 8, 10).keys()], ['x']);
	const held = slots.map((s) => (s.team === 'b' ? { ...s, manual: 'off' as const } : s));
	assert.deepEqual([...overdue(held, at('2026-11-15T09:30:00+01:00'), 8, 5).keys()], ['x']);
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

test('a staff change is refused when the turn is no longer what the screen showed', () => {
	const shown = { jury: 1, status: 'pending' as const, manual: 'auto' as const };
	assert.equal(pitchSlotChanged(shown, slot('a', 1, 2)), false);
	// Moving up the queue because another team went is not a change to this one.
	assert.equal(pitchSlotChanged(shown, slot('a', 1, 1)), false);
	assert.equal(pitchSlotChanged(shown, slot('a', 1, 2, { status: 'skipped' })), true);
	assert.equal(pitchSlotChanged(shown, slot('a', 1, 2, { manual: 'off' })), true);
	assert.equal(pitchSlotChanged(shown, slot('a', 2, 1)), true);
});

test('a window follows the clock unless staff switch it', () => {
	const opens = '2026-11-15T09:00:00+01:00';
	const closes = '2026-11-15T12:00:00+01:00';
	assert.equal(windowOpen('auto', opens, closes, at('2026-11-15T08:59:00+01:00')), false);
	assert.equal(windowOpen('auto', opens, closes, at('2026-11-15T09:00:00+01:00')), true);
	assert.equal(windowOpen('auto', opens, closes, at('2026-11-15T11:59:00+01:00')), true);
	assert.equal(windowOpen('auto', opens, closes, at('2026-11-15T12:00:00+01:00')), false);
	assert.equal(windowOpen('auto', null, closes, at('2026-11-01T10:00:00+01:00')), true);
	assert.equal(windowOpen('on', opens, closes, at('2026-11-15T12:30:00+01:00')), true);
	assert.equal(windowOpen('off', opens, closes, at('2026-11-15T10:00:00+01:00')), false);
});

test("a ticket's side challenge has to exist; none is fine", () => {
	const sides = [{ id: 'tukey', name: 'FME Tukey', jury: 4 }];
	assert.equal(requestProblem({ side: null, sponsor: true }, sides), null);
	assert.equal(requestProblem({ side: 'tukey', sponsor: false }, sides), null);
	assert.equal(requestProblem({ side: 'nope', sponsor: false }, sides), 'unknown-side');
});

test('a ticket changed by another member since the screen loaded is refused', () => {
	const shown = { registered: true, side: 'tukey', sponsor: false };
	const same = { registered: true, request: { side: 'tukey', sponsor: false } };
	assert.equal(requestChanged(shown, same), false);
	assert.equal(
		requestChanged(shown, { registered: true, request: { side: null, sponsor: false } }),
		true
	);
	assert.equal(
		requestChanged(shown, { registered: true, request: { side: 'tukey', sponsor: true } }),
		true
	);
	assert.equal(requestChanged(shown, { registered: false, request: null }), true);
	// Two members asking for it at once: the second saw no ticket, and now there is one.
	const none = { registered: false, side: null, sponsor: false };
	assert.equal(requestChanged(none, { registered: false, request: null }), false);
	assert.equal(requestChanged(none, same), true);
});

test('a seed replays its draw, the same numbers the server draws', () => {
	const r = seededIntN(42);
	assert.deepEqual(
		[1000, 1000, 1000, 1000, 7, 129].map((n) => r(n)),
		[601, 448, 852, 669, 1, 67]
	);
	const z = seededIntN(0);
	assert.deepEqual(
		[1000, 1000, 1000].map((n) => z(n)),
		[266, 0, 223]
	);
	const top = seededIntN(4294967295);
	assert.deepEqual(
		[1000, 1000, 1000].map((n) => top(n)),
		[896, 189, 715]
	);
});

test('inside a jury: side challenges first, one group each, then the sponsors, then the rest', () => {
	const asked = (id: string, side: string | null, sponsor: boolean): PitchTeam => ({
		...team(id, 'c1'),
		request: { side, sponsor }
	});
	const teams = [
		asked('a', null, false),
		asked('b', null, true),
		asked('c', 'tinybird', false),
		asked('d', 'tukey', true),
		asked('e', null, false),
		asked('f', 'tukey', false),
		asked('g', null, true)
	];
	const sides = [
		{ id: 'tukey', name: 'FME Tukey', jury: 4 },
		{ id: 'tinybird', name: 'Tinybird', jury: 5 }
	];
	const input = {
		teams,
		juries: [{ number: 1, label: 'Jurat 1', room: 'A1', challenges: ['c1'] }],
		startAt: '2026-11-15T14:00:00+01:00',
		minutesPerTeam: 6,
		sides
	};
	const order = (seed: number) =>
		generateSchedule({ ...input, intn: seededIntN(seed) }).slots.map((s) => s.team);
	assert.deepEqual(order(7), ['f', 'd', 'c', 'g', 'b', 'a', 'e']);
	assert.deepEqual(order(7), order(7), 'the same seed, the same order');
	// Without answers (rounds off) it is one block, drawn as before.
	const plain = teams.map(({ request: _, ...t }) => t);
	assert.deepEqual(
		generateSchedule({ ...input, teams: plain, intn: draw(0) }).slots.map((s) => s.team),
		generateSchedule({ ...input, teams: plain, sides: [], intn: draw(0) }).slots.map((s) => s.team)
	);
});

test('a team added by hand goes at the end of its jury, one turn after the last', () => {
	const slots = [slot('a', 1, 1), slot('b', 1, 2), slot('x', 2, 1)];
	const after = appendToQueue(slots, 'late', 1, 6, '2026-11-15T14:00:00+01:00');
	const late = after.find((s) => s.team === 'late')!;
	assert.equal(late.position, 3);
	assert.equal(Date.parse(late.scheduledAt) - Date.parse(slots[0].scheduledAt), 2 * 6 * 60_000);
	const alone = appendToQueue([], 'late', 3, 6, '2026-11-15T14:00:00+01:00')[0];
	assert.equal(alone.scheduledAt, '2026-11-15T13:00:00.000Z');
	assert.equal(alone.position, 1);
});

const extraSlot = (
	team: string,
	jury: number,
	position: number,
	over: Partial<PitchExtraSlot> = {}
): PitchExtraSlot => ({ ...slot(team, jury, position), kind: 'side', ...over });

test("a jury's queue: its own teams, then the second turns sent to it, numbered on", () => {
	const main = [slot('b', 1, 2), slot('a', 1, 1), slot('x', 2, 1)];
	const extra = [
		extraSlot('p', 1, 1, { kind: 'promoted' }),
		extraSlot('m', 4, 2),
		extraSlot('n', 4, 1)
	];
	assert.deepEqual(
		juryQueue(main, extra, 1).map((s) => [s.team, s.position]),
		[
			['a', 1],
			['b', 2],
			['p', 3]
		]
	);
	assert.deepEqual(
		juryQueue(main, extra, 4).map((s) => [s.team, s.position]),
		[
			['n', 1],
			['m', 2]
		]
	);
	// The queue rules then work on it as on any queue.
	assert.equal(ahead(juryQueue(main, extra, 1), 'p'), 2);
});

test('a second turn is planned after the last one in its queue, and never before the walk there', () => {
	const now = at('2026-11-15T15:00:00+01:00');
	assert.equal(nextExtraAt([], now, 6, 6).toISOString(), '2026-11-15T14:06:00.000Z');
	const queue = [slot('a', 1, 1, { scheduledAt: '2026-11-15T16:00:00+01:00' })];
	assert.equal(nextExtraAt(queue, now, 8, 6).toISOString(), '2026-11-15T15:08:00.000Z');
});

test("two of a team's turns clash when closer than a turn plus the walk", () => {
	const t = (time: string, pending = true) => ({ jury: 1, at: at(time), pending });
	assert.equal(
		turnsClash([t('2026-11-15T15:00:00+01:00'), t('2026-11-15T15:10:00+01:00')], 6, 6),
		true
	);
	assert.equal(
		turnsClash([t('2026-11-15T15:00:00+01:00'), t('2026-11-15T15:12:00+01:00')], 6, 6),
		false
	);
	assert.equal(
		turnsClash(
			[t('2026-11-15T15:00:00+01:00', false), t('2026-11-15T15:05:00+01:00', false)],
			6,
			6
		),
		false,
		'two turns already over are history'
	);
});

test("a team's turns: when each started or is now expected; skipped ones do not count", () => {
	const main = [
		slot('a', 1, 1, { status: 'done', startedAt: '2026-11-15T09:02:00+01:00' }),
		slot('t', 1, 2)
	];
	const now = at('2026-11-15T09:05:00+01:00');
	const times = turnTimes(main, [extraSlot('t', 4, 1)], 't', now, 8);
	assert.deepEqual(
		times.map((x) => [x.jury, x.at.toISOString(), x.pending]),
		[
			[1, '2026-11-15T08:10:00.000Z', true],
			[4, '2026-11-15T08:05:00.000Z', true]
		]
	);
	assert.equal(turnsClash(times, 8, 6), true, 'jury 4 would have them in two rooms at once');
	assert.deepEqual(
		turnTimes(main, [extraSlot('t', 4, 1, { status: 'skipped' })], 't', now, 8).map((x) => x.jury),
		[1]
	);
});

test('a team that changes challenge after the draw: its turn follows it to the new jury', () => {
	// c1 is jury 1's, c2 and c3 jury 2's.
	assert.equal(challengeFollowJury(slot('a', 1, 2), juries, 'c2'), 2, 'pending: moves');
	assert.equal(challengeFollowJury(slot('a', 2, 2), juries, 'c3'), null, 'same jury: stays');
	assert.equal(
		challengeFollowJury(slot('a', 1, 2, { status: 'done' }), juries, 'c2'),
		null,
		'presented: history'
	);
	assert.equal(challengeFollowJury(slot('a', 1, 2), juries, 'c9'), null, 'no jury hears it');
	assert.equal(challengeFollowJury(undefined, juries, 'c2'), null, 'no turn yet');
});

test('a chosen challenge is fixed; choosing the same one is not a change', () => {
	assert.equal(challengeLocked('', 'c1'), false);
	assert.equal(challengeLocked('c1', 'c1'), false);
	assert.equal(challengeLocked('c1', 'c2'), true);
	assert.equal(challengeLocked('c1', ''), true);
});
