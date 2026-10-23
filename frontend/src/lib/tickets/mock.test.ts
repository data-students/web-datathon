// Run with `bun test src/lib/tickets` from frontend/.
// The mock is what rehearsals run on, so it must follow the same rules as the
// server: these cases drive it with a fixed clock and a fixed draw.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MOCK_ME, TicketsError, createTicketsMock } from './mock';

const OPENED = Date.parse('2026-11-14T17:07:00+01:00');

function scene(status = 'open', rounds = false) {
	let now = OPENED;
	const mock = createTicketsMock({
		now: () => new Date(now),
		intn: () => 0,
		vrMissionStatus: () => status,
		rounds
	});
	return { ...mock, later: (minutes: number) => (now += minutes * 60_000) };
}

const refuses = async (promise: Promise<unknown>, code: string) =>
	assert.rejects(promise, (e: unknown) => e instanceof TicketsError && e.code === code);

test('the scene opens with a slot running and the next one a seat short', async () => {
	const { admin } = scene();
	const slots = await admin.vrSlots();
	assert.equal(slots[1].slot.startsAt, '2026-11-14T16:00:00.000Z', 'running: 17:00');
	assert.equal(slots[0].tickets.filter((t) => t.status === 'no_show').length, 2);
	assert.equal(slots[1].tickets.length, 16);
	assert.equal(slots[2].tickets.length, 15);
});

test('asking for a turn takes the last seat of the next slot, and asking again changes nothing', async () => {
	const { source, admin } = scene();
	assert.equal((await source.vr()).ticket, null);

	const first = await source.requestVr();
	assert.equal(first.outcome, 'assigned');
	assert.ok(first.outcome === 'assigned' && first.view.ticket?.seat === 16);
	assert.equal(
		first.outcome === 'assigned' && first.view.ticket?.window.from,
		'2026-11-14T16:13:00.000Z'
	);

	const again = await source.requestVr();
	assert.equal(again.outcome, 'existing');
	assert.equal((await admin.vrSlots())[2].tickets.length, 16);
});

test('a done mission or a closed queue gives no ticket; an existing one still comes back', async () => {
	assert.equal((await scene('scheduled').source.requestVr()).outcome, 'assigned');
	assert.equal((await scene('done').source.requestVr()).outcome, 'locked');

	const { source, admin } = scene();
	await admin.setVrQueueOpen(false, 'prou per avui');
	assert.equal((await source.requestVr()).outcome, 'closed');
	await admin.setVrQueueOpen(true, 'tornem');
	await source.requestVr();
	await admin.setVrQueueOpen(false, 'tancat');
	assert.equal((await source.requestVr()).outcome, 'existing');
});

test('a ticket left unused past its grace reads as a no-show, and cannot be asked for again', async () => {
	const { source, later } = scene();
	await source.requestVr();
	later(14);
	assert.equal((await source.vr()).ticket?.status, 'no_show');
	assert.equal((await source.requestVr()).outcome, 'existing');
});

test('staff changes need a reason, are logged, and a reassign keeps one ticket', async () => {
	const { source, admin } = scene();
	await source.requestVr();
	const target = (await admin.vrSlots())[4].slot.id;

	await refuses(
		admin.vrOverride({ action: 'reassign', uid: MOCK_ME, slot: target, reason: '  ' }),
		'reason-required'
	);
	await admin.vrOverride({ action: 'reassign', uid: MOCK_ME, slot: target, reason: 'arriba tard' });
	const slots = await admin.vrSlots();
	assert.equal(slots.flatMap((s) => s.tickets).filter((t) => t.uid === MOCK_ME).length, 1);
	assert.equal((await source.vr()).ticket?.slot.id, target);

	const full = slots[1].slot.id;
	await refuses(
		admin.vrOverride({ action: 'reassign', uid: MOCK_ME, slot: full, reason: 'x' }),
		'slot-full'
	);
	await refuses(
		admin.generateVrSlots({ start: '', end: '', minutes: 15, capacity: 16 }),
		'tickets-exist'
	);

	const log = await admin.audit();
	assert.equal(log[0].action, 'reassign');
	assert.equal(log[0].reason, 'arriba tard');
	assert.equal(log[0].actor, 'staff@datathon.test');
	assert.equal(log.length, 1, 'refused changes leave no trace');
});

test('the participant sees one team ahead in their own jury, and no names', async () => {
	const { source } = scene();
	const view = await source.pitch();
	assert.equal(view.published, true);
	assert.equal(view.turn?.jury, 1);
	assert.equal(view.turn?.ahead, 1);
	assert.equal(view.turn?.active, false);
	assert.ok(!JSON.stringify(view).includes('Mar'), 'the team ahead is never named');
});

const MY_TEAM = 'mock-team';

test('any member starts their turn at the right jury; teammates join it, once each', async () => {
	const { source, admin } = scene();
	assert.equal((await admin.scanPitch('mock-me', 1)).outcome, 'not-yet');
	assert.equal((await admin.scanPitch('t-mar-1', 2)).outcome, 'wrong-jury');
	assert.equal((await admin.scanPitch('', 1)).outcome, 'invalid');

	assert.equal((await admin.scanPitch('t-mar-2', 1)).outcome, 'recorded', 'any member');
	assert.equal((await admin.scanPitch('t-mar-1', 1)).outcome, 'joined');
	assert.equal((await admin.scanPitch('t-mar-1', 1)).outcome, 'already');
	const row = (await admin.pitchSchedule()).rows.find((r) => r.team === 't-mar')!;
	assert.deepEqual(
		row.checkins.map((c) => c.uid),
		['t-mar-1', 't-mar-2']
	);
	assert.equal(row.confirmed, true);
	const view = await source.pitch();
	assert.equal(view.turn?.ahead, 0);
	assert.equal(view.turn?.active, true);
	assert.equal(view.turn?.meScanned, false);
});

test('"Comença presentació" stops the hold, unconfirmed until a member is scanned', async () => {
	const { source, admin } = scene();
	await refuses(
		admin.pitchOverride({ action: 'start', team: 't-mar', reason: ' ' }),
		'reason-required'
	);
	await admin.pitchOverride({ action: 'start', team: 't-mar', reason: 'el QR no carrega' });
	let row = (await admin.pitchSchedule()).rows.find((r) => r.team === 't-mar')!;
	assert.equal(row.status, 'done');
	assert.equal(row.confirmed, false);
	assert.equal((await source.pitch()).turn?.active, true, 'the next team is up');

	await admin.pitchOverride({ action: 'start', team: MY_TEAM, reason: 'ja hi són' });
	assert.equal((await source.pitch()).turn?.unconfirmed, true);
	assert.equal((await admin.scanPitch('mock-anna', 1)).outcome, 'joined');
	const view = await source.pitch();
	assert.equal(view.turn?.unconfirmed, false);
	assert.equal(view.turn?.meScanned, false, 'only Anna is down as having presented');
	row = (await admin.pitchSchedule()).rows.find((r) => r.team === MY_TEAM)!;
	assert.equal(row.confirmed, true);
	assert.deepEqual(
		(await admin.audit()).map((e) => e.action),
		['start', 'start']
	);
});

test('a turn holding its jury is flagged; automatic advance, off by default, moves it on', async () => {
	const { source, admin, later } = scene();
	later(6);
	let rows = (await admin.pitchSchedule()).rows;
	assert.equal(rows.find((r) => r.team === 't-mar')?.overdue, 6);
	assert.equal(rows.find((r) => r.team === MY_TEAM)?.overdue, null, 'only the head of a queue');

	later(5);
	let schedule = await admin.pitchSchedule();
	assert.equal(schedule.autoAdvance, false);
	assert.equal(
		schedule.rows.find((r) => r.team === 't-mar')?.status,
		'pending',
		'off: nothing moves'
	);

	await refuses(admin.setPitchAuto(true, ''), 'reason-required');
	await admin.setPitchAuto(true, 'jurats sense staff');
	schedule = await admin.pitchSchedule();
	assert.equal(schedule.rows.find((r) => r.team === 't-mar')?.status, 'done');
	assert.equal(schedule.rows.find((r) => r.team === 't-mar')?.confirmed, false);
	const auto = (await admin.audit())[0];
	assert.equal(auto.action, 'auto_start');
	assert.equal(auto.actor, '');
	assert.equal((await source.pitch()).turn?.active, true);
	rows = schedule.rows;
	assert.equal(rows.find((r) => r.team === MY_TEAM)?.overdue, null, 'just became due');
});

test('skip, requeue and move keep positions without gaps', async () => {
	const { admin } = scene();
	await admin.pitchOverride({ action: 'skip', team: 't-mar', reason: 'no hi són' });
	assert.equal((await admin.scanPitch('mock-me', 1)).outcome, 'recorded', 'next after a skip');

	await admin.pitchOverride({ action: 'requeue', team: 't-mar', reason: 'ja han arribat' });
	let jury1 = (await admin.pitchSchedule()).rows.filter((r) => r.jury === 1);
	assert.deepEqual(
		jury1.map((r) => [r.team, r.position]),
		[
			['t-ona', 1],
			['t-pau', 2],
			['mock-team', 3],
			['t-mar', 4]
		]
	);

	await admin.pitchOverride({
		action: 'move',
		team: 't-mar',
		jury: 2,
		position: 1,
		reason: 'canvi de sala'
	});
	const rows = (await admin.pitchSchedule()).rows;
	jury1 = rows.filter((r) => r.jury === 1);
	assert.deepEqual(
		jury1.map((r) => r.position),
		[1, 2, 3]
	);
	assert.deepEqual(
		rows.filter((r) => r.jury === 2).map((r) => [r.team, r.position]),
		[
			['t-mar', 1],
			['t-riu', 2],
			['t-sol', 3],
			['t-nit', 4]
		]
	);
});

test('a draft can only be drawn unpublished, and leaves out who cannot present', async () => {
	const { admin, unpublish } = scene();
	await refuses(
		admin.generatePitch({ startAt: '2026-11-15T09:00:00+01:00', minutesPerTeam: 8 }),
		'published'
	);
	unpublish();
	const draft = await admin.generatePitch({
		startAt: '2026-11-15T09:00:00+01:00',
		minutesPerTeam: 10
	});
	assert.deepEqual(
		draft.excluded.map((e) => [e.team, e.reason]),
		[
			['t-buit', 'no-checked-in'],
			['t-sense', 'no-challenge']
		]
	);
	assert.equal(draft.rows.length, 7, 'nine teams, two left out');
	assert.ok(draft.rows.every((r) => r.status === 'pending'));
	await refuses(
		admin.saveJuries(
			[
				{ number: 1, label: '', room: '', challenges: ['c1'] },
				{ number: 2, label: '', room: '', challenges: ['c1'] }
			],
			'x'
		),
		'jury-problems'
	);
	await admin.publishPitch();
	assert.equal((await admin.pitchSchedule()).published, true);
});

test('the VR door: no ticket, too early, inside the window, then used', async () => {
	const { source, admin, vrGate, checkInVr, later } = scene();
	assert.equal(vrGate(MOCK_ME), 'no-ticket');
	await source.requestVr();
	assert.equal(vrGate(MOCK_ME), 'too-early', 'the slot starts at 17:15');
	later(7);
	assert.equal(vrGate(MOCK_ME), 'ok', '17:14, inside the two early minutes');
	checkInVr(MOCK_ME);
	assert.equal((await source.vr()).ticket?.status, 'checked_in');
	assert.equal(vrGate(MOCK_ME), 'ok', 'a used ticket passes; the mission rules say already');
	assert.equal(await admin.vrQueueOpen(), true);
});

test('after publishing, juries change by rebalancing whole challenges that have not started', async () => {
	const { admin } = scene();
	const third = [
		{ number: 1, label: 'Jurat 1', room: 'A1', challenges: ['c1'] },
		{ number: 2, label: 'Jurat 2', room: 'A2', challenges: ['c2'] },
		{ number: 3, label: 'Jurat 3', room: 'A3', challenges: ['c3'] }
	];
	await refuses(admin.saveJuries(third, 'x'), 'published');
	await refuses(admin.rebalancePitch(third, ' '), 'reason-required');
	assert.deepEqual(await admin.rebalancePitch(third, 'ha arribat un altre jurat'), {
		moved: ['t-sol']
	});
	const schedule = await admin.pitchSchedule();
	assert.deepEqual(
		schedule.rows.filter((r) => r.jury === 3).map((r) => [r.team, r.position]),
		[['t-sol', 1]]
	);
	assert.equal(schedule.juries.length, 3);
	assert.equal(
		schedule.challenges.find((c) => c.id === 'c1')?.teams,
		4,
		'the team plus Ona, Pau and Mar'
	);
	// Jury 1 has heard c1 in part: it cannot hand c1 over.
	await refuses(
		admin.rebalancePitch([{ number: 2, label: '', room: '', challenges: ['c1', 'c2', 'c3'] }], 'x'),
		'challenge-started'
	);
	assert.equal((await admin.audit())[0].action, 'rebalance');
});

test('VR scores: a tied slot, a final across slots, a decline, and closing', async () => {
	const { admin, later } = scene();
	const board = await admin.vrScoreBoard();
	const [ended, running] = board.slots.map((s) => s.slot.id);
	const reason = 'rehearsal';

	// The ended slot is tied at 14 between seats 3 and 9; the running one has 14 too.
	await refuses(admin.vrScoreChange({ action: 'close', reason }), 'cannot-close');
	await refuses(
		admin.vrScoreChange({
			action: 'score',
			slot: ended,
			uid: 'mock-vr-0-15',
			game: 'round',
			attempt: 1,
			kills: 3,
			supersedes: null,
			reason: ''
		}),
		'not-checked-in'
	);
	for (const [uid, kills] of [
		['mock-vr-0-3', 2],
		['mock-vr-0-9', 6]
	] as const) {
		await admin.vrScoreChange({
			action: 'score',
			slot: ended,
			uid,
			game: 'tiebreak',
			attempt: 1,
			kills,
			supersedes: null,
			reason: ''
		});
	}

	// Still tied across slots: the final is for all three, tiebreak or not.
	await admin.vrScoreChange({ action: 'call_final', reason });
	let final = (await admin.vrScoreBoard()).final!;
	assert.deepEqual(final.candidates, ['mock-vr-0-3', 'mock-vr-0-9', 'mock-vr-1-2']);
	await admin.vrScoreChange({
		action: 'final_response',
		uid: 'mock-vr-0-3',
		response: 'declined',
		reason
	});
	await admin.vrScoreChange({
		action: 'final_response',
		uid: 'mock-vr-0-9',
		response: 'declined',
		reason
	});
	await admin.vrScoreChange({
		action: 'final_response',
		uid: 'mock-vr-1-2',
		response: 'accepted',
		reason
	});
	final = (await admin.vrScoreBoard()).final!;
	assert.equal(final.responses['mock-vr-1-2'], 'accepted');

	// Every slot over: it closes, and nothing changes until it is reopened.
	later(4 * 60);
	await admin.vrScoreChange({ action: 'close', reason });
	const entry = (await admin.vrScoreBoard()).entries.find((e) => e.uid === 'mock-vr-0-1')!;
	await refuses(
		admin.vrScoreChange({
			action: 'score',
			slot: running,
			uid: 'mock-vr-0-1',
			game: 'round',
			attempt: 1,
			kills: 1,
			supersedes: entry.id,
			reason
		}),
		'closed'
	);
	await admin.vrScoreChange({ action: 'reopen', reason });
	const log = await admin.audit();
	assert.deepEqual(
		log.slice(0, 2).map((e) => e.action),
		['scores_reopen', 'scores_close']
	);
});

test('two staff on the same ticket or turn: the first wins, the second is told it changed', async () => {
	const { source, admin } = scene();
	await source.requestVr();
	const mine = (await admin.vrSlots()).find((s) => s.tickets.some((t) => t.uid === MOCK_ME))!;
	const shown = mine.tickets.find((t) => t.uid === MOCK_ME)!;
	const expect = { slot: mine.slot.id, status: shown.status, manual: shown.manual };

	await admin.vrOverride({ action: 'force_on', uid: MOCK_ME, reason: 'deixa-la passar', expect });
	await refuses(
		admin.vrOverride({ action: 'cancel', uid: MOCK_ME, reason: 'ja no ve', expect }),
		'changed'
	);
	assert.equal(
		(await admin.audit()).filter((e) => e.targetId === MOCK_ME).length,
		1,
		'the refused change is not logged'
	);

	const row = (await admin.pitchSchedule()).rows.find((r) => r.team === 't-mar')!;
	const seen = { jury: row.jury, status: row.status, manual: row.manual };
	await admin.pitchOverride({ action: 'skip', team: 't-mar', reason: 'no hi són', expect: seen });
	await refuses(
		admin.pitchOverride({ action: 'start', team: 't-mar', reason: 'ja hi són', expect: seen }),
		'changed'
	);
	assert.equal(
		(await admin.pitchSchedule()).rows.find((r) => r.team === 't-mar')?.status,
		'skipped'
	);
});

test('the challenge choice closes on time; staff can reopen it and close it again', async () => {
	const { source, admin } = scene();
	// The scene runs on Saturday afternoon, after the 14:00 close.
	let view = await source.pitch();
	assert.equal(view.challenge?.open, false);
	assert.equal(view.challenge?.current, 'c1');
	await refuses(source.pickChallenge('c2'), 'challenge-closed');

	await refuses(admin.setChallengePick('on', ''), 'reason-required');
	await admin.setChallengePick('on', 'equips que arriben tard');
	assert.equal((await admin.pitchSchedule()).challengePick.open, true);
	await refuses(source.pickChallenge('nope'), 'not-found');
	await refuses(source.pickChallenge('c2'), 'challenge-locked');

	await admin.setChallengePick('off', 'tancat');
	await refuses(source.pickChallenge('c3'), 'challenge-closed');
	assert.equal((await admin.audit())[0].action, 'challenge_off');
});

test("staff change the challenge from A to B: the turn moves to B's jury, and it is logged", async () => {
	const { source, admin, setTeamChallenge } = scene();
	// The scene's order is out: the team is 4th in jury 1, which hears c1 (A).
	assert.equal((await source.pitch()).turn?.jury, 1);

	setTeamChallenge('mock-team', 'c2');
	const view = await source.pitch();
	assert.equal(view.challenge?.current, 'c2');
	assert.equal(view.turn?.jury, 2, 'jury 2 hears c2 (B)');
	const rows = (await admin.pitchSchedule()).rows;
	const mine = rows.find((r) => r.team === 'mock-team');
	assert.deepEqual([mine?.jury, mine?.position, mine?.challenge], [2, 4, 'Challenge B']);
	assert.deepEqual(
		rows.filter((r) => r.jury === 1).map((r) => r.position),
		[1, 2, 3],
		'jury 1 closes the gap'
	);
	assert.equal((await admin.audit())[0].action, 'challenge_follow');

	// Back to A: back to jury 1, at the end. A rebalance still works afterwards.
	setTeamChallenge('mock-team', 'c1');
	assert.equal((await source.pitch()).turn?.jury, 1);
	await admin.rebalancePitch(
		[
			{ number: 1, label: 'Jurat 1', room: 'A1', challenges: ['c1'] },
			{ number: 2, label: 'Jurat 2', room: 'A2', challenges: ['c2'] },
			{ number: 3, label: 'Jurat 3', room: 'A3', challenges: ['c3'] }
		],
		'un jurat més'
	);
});

test('a chosen challenge is fixed: a member cannot choose another, nor change it through the ticket', async () => {
	const { source, admin, setTeamChallenge } = scene();
	await admin.setChallengePick('on', 'assaig');
	await refuses(source.pickChallenge('c2'), 'challenge-locked');
	assert.equal(
		(await source.pickChallenge('c1')).challenge?.current,
		'c1',
		'the same one: no change'
	);

	await admin.setRegistration('on', 'assaig');
	await refuses(source.registerPitch({ register: true, challenge: 'c2' }), 'challenge-locked');
	assert.equal(
		(await source.registerPitch({ register: true, challenge: 'c1' })).registration?.registered,
		true
	);

	// Staff can still change it, and the turn follows.
	setTeamChallenge('mock-team', 'c3');
	const view = await source.pitch();
	assert.deepEqual([view.challenge?.current, view.turn?.jury], ['c3', 2]);
});

test('signing up to present: closed outside its hours, staff can open it, and the draw needs it', async () => {
	const { source, admin, unpublish } = scene();
	let view = await source.pitch();
	assert.equal(view.registration?.open, false, 'Saturday: it opens on Sunday');
	assert.equal(view.registration?.registered, true, 'the scene has every team signed up');
	await refuses(source.registerPitch({ register: false }), 'registration-closed');

	await admin.setRegistration('on', 'assaig');
	view = await source.registerPitch({ register: false });
	assert.equal(view.registration?.registered, false);
	assert.equal((await admin.pitchSchedule()).registration.registered, 8);

	unpublish();
	const draft = await admin.generatePitch({
		startAt: '2026-11-15T14:30:00+01:00',
		minutesPerTeam: 6
	});
	assert.ok(draft.excluded.some((e) => e.team === 'mock-team' && e.reason === 'not-registered'));
	view = await source.registerPitch({ register: true });
	assert.equal(view.registration?.by, 'Tu (prova)');
});

test('with the side rounds on, the ticket asks for a side challenge and the sponsors; another member changing it first is caught', async () => {
	const off = scene();
	assert.equal((await off.source.pitch()).registration?.rounds, false, 'off by default');
	assert.equal((await off.source.pitch()).registration?.request, null);

	const { source, admin } = scene('open', true);
	let view = await source.pitch();
	assert.equal(view.registration?.rounds, true);
	assert.deepEqual(
		view.registration?.sides.map((s) => s.id),
		['tukey', 'tinybird']
	);
	assert.deepEqual(view.registration?.request, { side: null, sponsor: false });
	await admin.setRegistration('on', 'assaig');

	const seen = { registered: true, side: null, sponsor: false };
	await refuses(
		source.registerPitch({
			register: true,
			request: { side: 'nope', sponsor: false },
			expect: seen
		}),
		'unknown-side'
	);
	view = await source.registerPitch({
		register: true,
		request: { side: 'tukey', sponsor: true },
		expect: seen
	});
	assert.deepEqual(view.registration?.request, { side: 'tukey', sponsor: true });
	// A second member, whose screen still showed the old answers.
	await refuses(
		source.registerPitch({ register: true, request: { side: null, sponsor: false }, expect: seen }),
		'changed'
	);
	assert.deepEqual((await source.pitch()).registration?.request, { side: 'tukey', sponsor: true });

	view = await source.registerPitch({
		register: false,
		expect: { registered: true, side: 'tukey', sponsor: true }
	});
	assert.equal(view.registration?.registered, false);
	assert.equal(view.registration?.request, null);
});

test('the draft: a redraw makes older screens stale, a seed replays it, and a left-out team is added by hand', async () => {
	// No fixed draw: every draft comes from its seed, as on the day.
	const { admin, unpublish } = createTicketsMock({ now: () => new Date(OPENED), rounds: true });
	unpublish();
	const input = { startAt: '2026-11-15T14:00:00+01:00', minutesPerTeam: 6 };
	const first = await admin.generatePitch({ ...input, seed: 7, draft: 0 });
	assert.equal(first.draft, 1);
	assert.equal(first.seed, 7);
	const order = (s: typeof first) => s.rows.map((r) => `${r.jury}/${r.team}`);
	// Jury 1 hears c1: side challenges first (t-ona Tukey, t-mar Tinybird), then t-pau (sponsors).
	assert.deepEqual(
		first.rows.filter((r) => r.jury === 1).map((r) => r.team),
		['t-ona', 't-mar', 't-pau', 'mock-team']
	);

	const replay = await admin.generatePitch({ ...input, seed: 7, draft: 1 });
	assert.equal(replay.draft, 2);
	assert.deepEqual(order(replay), order(first), 'the same seed, the same order');
	// A screen still on draft 1 is told somebody redrew it.
	await refuses(admin.generatePitch({ ...input, draft: 1 }), 'changed');
	await refuses(
		admin.pitchOverride({
			action: 'move',
			team: 't-ona',
			jury: 1,
			position: 2,
			reason: 'x',
			draft: 1
		}),
		'changed'
	);
	await refuses(admin.publishPitch(1), 'changed');

	const left = replay.excluded.find((e) => e.team === 't-sense')!;
	assert.equal(left.reason, 'no-challenge');
	await admin.pitchOverride({
		action: 'add',
		team: 't-sense',
		jury: 2,
		reason: 've tard',
		draft: 2
	});
	const added = await admin.pitchSchedule();
	const row = added.rows.find((r) => r.team === 't-sense')!;
	assert.equal(row.position, added.rows.filter((r) => r.jury === 2).length, 'at the end');
	assert.ok(!added.excluded.some((e) => e.team === 't-sense'));
	await refuses(
		admin.pitchOverride({ action: 'add', team: 't-sense', jury: 1, reason: 'x', draft: 2 }),
		'already-scheduled'
	);
	await admin.publishPitch(2);
	assert.equal((await admin.pitchSchedule()).published, true);
	await refuses(
		admin.pitchOverride({ action: 'add', team: 't-buit', jury: 1, reason: 'x' }),
		'published'
	);
});

test('second turns: a side round in its own jury and a team moved up by the AED, with clashes caught', async () => {
	await refuses(
		scene().admin.addTurn({ team: 't-ona', jury: 1, kind: 'side', reason: 'x' }),
		'rounds-off'
	);
	const { source, admin } = scene('open', true);
	const before = await admin.pitchSchedule();
	// The side challenges' juries: no challenge of their own, only their round.
	await admin.rebalancePitch(
		[...before.juries, { number: 4, label: 'FME Tukey', room: 'A4', challenges: [] }],
		'jurat de la side challenge'
	);
	await refuses(admin.addTurn({ team: 't-ona', jury: 9, kind: 'side', reason: 'x' }), 'no-jury');
	await admin.addTurn({ team: 't-ona', jury: 4, kind: 'side', reason: 'top 3 Tukey, aula 1' });
	await refuses(
		admin.addTurn({ team: 't-ona', jury: 4, kind: 'side', reason: 'x' }),
		'already-in-queue'
	);
	// The participant's team is still waiting in jury 1: a turn in jury 4 right
	// after t-ona's would have it in two rooms at once.
	await refuses(
		admin.addTurn({ team: 'mock-team', jury: 4, kind: 'side', reason: 'top Tukey' }),
		'clash'
	);
	await admin.addTurn({
		team: 'mock-team',
		jury: 4,
		kind: 'side',
		reason: 'el jurat 1 els avança',
		force: true
	});
	let schedule = await admin.pitchSchedule();
	const four = schedule.rows.filter((r) => r.jury === 4);
	assert.deepEqual(
		four.map((r) => [r.team, r.position, r.kind]),
		[
			['t-ona', 1, 'side'],
			['mock-team', 2, 'side']
		]
	);
	assert.ok(four[1].conflict, 'flagged to staff');
	assert.ok(schedule.rows.some((r) => r.team === 'mock-team' && r.jury === 1 && r.kind === 'main'));

	let view = await source.pitch();
	assert.equal(view.turn?.jury, 1);
	assert.deepEqual(
		view.extra.map((e) => [e.jury, e.kind, e.ahead]),
		[[4, 'side', 1]]
	);

	// Jury 4's scanner: t-ona first, then the participant's team.
	let scan = await admin.scanPitch('mock-me', 4);
	assert.equal(scan.outcome, 'not-yet');
	assert.equal(scan.ahead, 1);
	assert.equal((await admin.scanPitch('t-ona-1', 4)).outcome, 'recorded');
	assert.equal((await admin.scanPitch('mock-me', 4)).outcome, 'recorded');
	// Somebody whose team has no turn there is sent to its own room.
	scan = await admin.scanPitch('t-riu-1', 4);
	assert.equal(scan.outcome, 'wrong-jury');
	assert.equal(scan.jury, 2);
	view = await source.pitch();
	assert.equal(view.extra[0].status, 'done');
	assert.equal(view.turn?.status, 'pending', 'the turn from the draw is its own');

	// The AED jury moves t-riu up (it presented first in jury 2): at the end of jury 1's queue.
	await admin.addTurn({ team: 't-riu', jury: 1, kind: 'promoted', reason: "l'AED el puja" });
	schedule = await admin.pitchSchedule();
	const one = schedule.rows.filter((r) => r.jury === 1);
	assert.deepEqual(one.at(-1) && [one.at(-1)!.team, one.at(-1)!.position, one.at(-1)!.kind], [
		't-riu',
		one.length,
		'promoted'
	]);
	// Staff act on that turn by naming its queue; the drawn one is untouched.
	await admin.pitchOverride({ action: 'skip', team: 't-riu', queue: 1, reason: 'no hi són' });
	schedule = await admin.pitchSchedule();
	assert.equal(schedule.rows.find((r) => r.team === 't-riu' && r.jury === 1)?.status, 'skipped');
	assert.equal(schedule.rows.find((r) => r.team === 't-riu' && r.jury === 2)?.status, 'done');
	await admin.pitchOverride({ action: 'remove', team: 't-riu', queue: 1, reason: 'error' });
	await refuses(
		admin.pitchOverride({ action: 'remove', team: 't-riu', queue: 2, reason: 'x' }),
		'not-found'
	);
	assert.ok(!(await admin.pitchSchedule()).rows.some((r) => r.team === 't-riu' && r.jury === 1));
	const log = (await admin.audit()).map((e) => e.action);
	assert.ok(
		log.includes('turn_side') && log.includes('turn_promoted') && log.includes('remove_turn')
	);
});

test('staff replace the side challenges; a ticket then offers the new ones', async () => {
	const { source, admin } = scene('open', true);
	await refuses(admin.saveSides([{ id: 'Bad Id', name: 'x', jury: 4 }], 'x'), 'bad-sides');
	await admin.saveSides([{ id: 'tukey', name: 'FME Tukey', jury: 6 }], 'només una');
	assert.deepEqual((await source.pitch()).registration?.sides, [
		{ id: 'tukey', name: 'FME Tukey' }
	]);
	assert.deepEqual((await admin.pitchSchedule()).sides, [
		{ id: 'tukey', name: 'FME Tukey', jury: 6 }
	]);
});
