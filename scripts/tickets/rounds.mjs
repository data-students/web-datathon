// Side rounds API checks, against the throwaway
// PocketBase test-local.sh starts with PITCH_ROUNDS_ENABLED=true, right after
// api.mjs: the order is out, juries 1–3 hear challenges A–C.
//
//   - The ticket asks which side challenges to opt for, zero, one or two;
//     members racing to change it: one wins, the others are told.
//   - Staff set the side challenges and their juries (4 and 5).
//   - Second turns: a side round in jury 4 and a team moved up by the AED to
//     the end of jury 1; scans per room; clashes refused unless forced.
const PB = process.env.PB_URL ?? '';
if (!PB.startsWith('http://127.0.0.1:')) throw new Error('refusing: PB_URL must be a local throwaway server');
let pass = 0;
let fail = 0;
const check = (label, ok, detail = '') => {
	console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  -> ${detail}`}`);
	ok ? pass++ : fail++;
};
const call = async (method, path, body, token) => {
	const r = await fetch(`${PB}${path}`, {
		method,
		headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: token } : {}) },
		body: body === undefined ? undefined : JSON.stringify(body)
	});
	return { status: r.status, json: await r.json().catch(() => null) };
};
const j = (x) => JSON.stringify(x);
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

const su = (await call('POST', '/api/collections/_superusers/auth-with-password', { identity: 'su@datathon.test', password: 'superprueba123' })).json.token;
const impersonate = async (collection, id) =>
	(await call('POST', `/api/collections/${collection}/impersonate/${id}`, { duration: 3600 }, su)).json.token;
const staff = await impersonate('admins', 'staffadmin00001');
const uid = (i) => `user${String(i).padStart(11, '0')}`;
const tokens = await Promise.all(Array.from({ length: 36 }, (_, i) => impersonate('users', uid(i))));
const teamToken = (t, k = 0) => tokens[3 * t + k];
const teamId = (t) => `team${String(t).padStart(11, '0')}`;
const qr = async (token) => (await call('GET', '/api/attendance/qr-token', undefined, token)).json.token;

/* ---------------- The ticket ---------------- */
let r = await call('GET', '/api/tickets/pitch/me', undefined, teamToken(5));
check('the ticket asks for the side challenges', r.json.registration?.rounds === true &&
	j(r.json.registration.sides.map((s) => s.id)) === j(['tukey', 'tinybird']), j(r.json.registration));
check('a team signed up before the rounds has no answers yet', j(r.json.registration?.request) === j({ sides: [] }), j(r.json.registration));

await call('POST', '/api/tickets/pitch/registration/switch', { manual: 'on', reason: 'Assaig rondes' }, staff);
const none = { registered: true, sides: [] };
r = await call('POST', '/api/tickets/pitch/registration', { register: true, request: { sides: ['nope'] }, expect: none }, teamToken(5));
check('a side challenge that does not exist -> unknown-side', r.json?.code === 'unknown-side', j(r));
// Tinybird is among the sides: the ticket also needs the exact repo to grade.
r = await call('POST', '/api/tickets/pitch/registration', { register: true, request: { sides: ['tukey', 'tinybird'] }, expect: none }, teamToken(5, 1));
check('a side with Tinybird, no evaluation name -> evaluation-name-required', r.json?.code === 'evaluation-name-required', j(r));
await sleep(2100); // the per-person cooldown
r = await call('POST', '/api/tickets/pitch/registration', { register: true, request: { sides: ['tukey', 'tinybird'] }, evaluationTeamName: 'Equip 5 real', repoUrl: 'https://github.com/example/equip5', expect: none }, teamToken(5, 1));
check('a member changes the answers, and the card names them',
	j(r.json?.registration?.request) === j({ sides: ['tukey', 'tinybird'] }) &&
		r.json.registration.needsEvaluationName === true &&
		r.json.registration.by === 'u016@datathon.test', j(r.json?.registration));
await sleep(2100); // the per-person cooldown
r = await call('POST', '/api/tickets/pitch/registration', { register: true, request: { sides: [] }, expect: none }, teamToken(5, 2));
check('another member, from an older screen -> changed', r.json?.code === 'changed', j(r));

// Three members of team 6 answer at once, each from the same screen.
const race = await Promise.all([
	{ request: { sides: ['tukey'] } },
	{ request: { sides: ['tinybird'] }, evaluationTeamName: 'Equip 6 real' },
	{ request: { sides: [] } }
].map((body, k) => call('POST', '/api/tickets/pitch/registration', { register: true, expect: none, ...body }, teamToken(6, k))));
const won = race.filter((x) => x.status === 200);
check('three members at once: one wins, two are told it changed',
	won.length === 1 && race.filter((x) => x.json?.code === 'changed').length === 2, j(race.map((x) => x.json?.code ?? x.status)));
r = await call('GET', '/api/tickets/pitch/me', undefined, teamToken(6, 0));
check('and the ticket holds the winner\'s answers', j(r.json.registration.request) === j(won[0]?.json?.registration?.request), j(r.json.registration));
await call('POST', '/api/tickets/pitch/registration/switch', { manual: 'off', reason: 'Tancat' }, staff);

/* ---------------- Side challenges and their juries ---------------- */
r = await call('POST', '/api/tickets/pitch/sides', { sides: [{ id: 'Bad Id', name: 'x', jury: 4 }], reason: 'x' }, staff);
check('a bad side challenge -> bad-sides', r.json?.code === 'bad-sides', j(r));
r = await call('POST', '/api/tickets/pitch/sides', { sides: [{ id: 'tukey', name: 'FME Tukey', jury: 4 }, { id: 'tinybird', name: 'Tinybird', jury: 5 }], reason: 'Aules 4 i 5' }, staff);
check('side challenges saved', r.json?.ok === true, j(r));
let sched = (await call('GET', '/api/tickets/pitch/schedule', undefined, staff)).json;
check('the panel sees the rounds, the side challenges and each team\'s answers',
	sched.rounds === true && sched.sides.length === 2 &&
		sched.rows.some((x) => x.team === teamId(5) && j(x.sides) === j(['tukey', 'tinybird']) &&
			x.evaluationTeamName === 'Equip 5 real' && x.repoUrl === 'https://github.com/example/equip5'),
	j(sched.rows.find((x) => x.team === teamId(5))));
const five = [...sched.juries, { number: 4, label: 'FME Tukey', room: 'A4', challenges: [] }, { number: 5, label: 'Tinybird', room: 'A5', challenges: [] }];
r = await call('POST', '/api/tickets/pitch/rebalance', { juries: five, reason: 'Jurats de les side challenges' }, staff);
check('juries 4 and 5, with no challenge of their own', Array.isArray(r.json?.moved) && r.json.moved.length === 0, j(r));

/* ---------------- Second turns ---------------- */
// A team that has already presented in jury 1: its side round cannot clash.
sched = (await call('GET', '/api/tickets/pitch/schedule', undefined, staff)).json;
const doneRow = sched.rows.find((x) => x.jury === 1 && x.status === 'done');
const top = Number(doneRow.team.slice(4));
r = await call('POST', '/api/tickets/pitch/turn', { team: teamId(top), jury: 9, kind: 'side', reason: 'x' }, staff);
check('a jury that does not exist -> no-jury', r.json?.code === 'no-jury', j(r));
r = await call('POST', '/api/tickets/pitch/turn', { team: teamId(top), jury: 4, kind: 'side', reason: 'Top Tukey, aula 1' }, staff);
// It presented in jury 1 a moment ago: on the day the round starts once every
// side team has finished, here it is forced, saying why.
check('right after its drawn turn -> clash', r.json?.code === 'clash', j(r));
r = await call('POST', '/api/tickets/pitch/turn', { team: teamId(top), jury: 4, kind: 'side', reason: 'Top Tukey, aula 1: la ronda ja comença', force: true }, staff);
check('a side round turn in jury 4', r.json?.ok === true, j(r));
r = await call('POST', '/api/tickets/pitch/turn', { team: teamId(top), jury: 4, kind: 'side', reason: 'x' }, staff);
check('twice in the same queue -> already-in-queue', r.json?.code === 'already-in-queue', j(r));

r = await call('GET', '/api/tickets/pitch/me', undefined, teamToken(top));
check('the team sees its second turn, in its room', r.json.extra?.length === 1 && r.json.extra[0].jury === 4 &&
	r.json.extra[0].kind === 'side' && r.json.extra[0].room === 'A4' && r.json.extra[0].ahead === 0, j(r.json.extra));
check('and its drawn turn is still its own', r.json.turn?.jury === 1, j(r.json.turn));

r = (await call('POST', `/api/tickets/pitch/scan/${encodeURIComponent(await qr(teamToken(top, 1)))}`, { jury: 4 }, staff)).json;
check('jury 4\'s scanner takes the team\'s second turn', r.outcome === 'recorded' || r.outcome === 'joined', j(r));
const other = sched.rows.find((x) => x.jury === 2);
r = (await call('POST', `/api/tickets/pitch/scan/${encodeURIComponent(await qr(teamToken(Number(other.team.slice(4)))))}`, { jury: 4 }, staff)).json;
check('a team with no turn there is sent to its own room', r.outcome === 'wrong-jury' && r.jury === 2, j(r));
r = await call('GET', '/api/tickets/pitch/me', undefined, teamToken(top));
check('the second turn is done', r.json.extra[0]?.status === 'done', j(r.json.extra));

// Another team in jury 5 now (forced: it may still be waiting in its own
// jury), then in jury 4 too: its two side turns would be minutes apart.
const pair = top === 2 ? 3 : 2;
r = await call('POST', '/api/tickets/pitch/turn', { team: teamId(pair), jury: 5, kind: 'side', reason: 'Top Tinybird', force: true }, staff);
check('forced, with a reason', r.json?.ok === true, j(r));
r = await call('POST', '/api/tickets/pitch/turn', { team: teamId(pair), jury: 4, kind: 'side', reason: 'x' }, staff);
check('two of a team\'s turns minutes apart -> clash', r.json?.code === 'clash', j(r));
sched = (await call('GET', '/api/tickets/pitch/schedule', undefined, staff)).json;
const two = sched.rows.filter((x) => x.team === teamId(pair));
check('a team with two turns shows in both queues', two.length === 2 && two.some((x) => x.kind === 'main') && two.some((x) => x.jury === 5 && x.kind === 'side'), j(two));

// The AED jury moves a team of challenge B up to the end of jury 1.
const promoted = sched.rows.find((x) => x.jury === 2 && x.kind === 'main');
r = await call('POST', '/api/tickets/pitch/turn', { team: promoted.team, jury: 1, kind: 'promoted', reason: "L'AED el puja", force: true }, staff);
check('moved up by the AED', r.json?.ok === true, j(r));
sched = (await call('GET', '/api/tickets/pitch/schedule', undefined, staff)).json;
const one = sched.rows.filter((x) => x.jury === 1).sort((a, b) => a.position - b.position);
check('at the end of jury 1, numbered on without a gap',
	one.at(-1).team === promoted.team && one.at(-1).kind === 'promoted' && one.every((x, i) => x.position === i + 1), j(one.map((x) => x.position)));

r = await call('POST', '/api/tickets/pitch/override', { action: 'skip', team: promoted.team, queue: 1, reason: 'No hi són' }, staff);
sched = (await call('GET', '/api/tickets/pitch/schedule', undefined, staff)).json;
check('staff act on the second turn by naming its queue; the drawn one is untouched',
	r.json?.ok === true && sched.rows.find((x) => x.team === promoted.team && x.jury === 1)?.status === 'skipped' &&
	sched.rows.find((x) => x.team === promoted.team && x.jury === 2)?.status !== 'skipped', j(r));
r = await call('POST', '/api/tickets/pitch/override', { action: 'remove', team: promoted.team, queue: 2, reason: 'x' }, staff);
check('the drawn turn cannot be taken away -> not-found', r.json?.code === 'not-found', j(r));
r = await call('POST', '/api/tickets/pitch/override', { action: 'remove', team: promoted.team, queue: 1, reason: 'Error' }, staff);
sched = (await call('GET', '/api/tickets/pitch/schedule', undefined, staff)).json;
check('a second turn taken away', r.json?.ok === true && !sched.rows.some((x) => x.team === promoted.team && x.jury === 1), j(r));

r = await call('POST', '/api/tickets/pitch/rebalance', { juries: sched.juries.filter((x) => x.number !== 4), reason: 'x' }, staff);
check('a jury with second turns cannot go -> jury-has-turns', r.json?.code === 'jury-has-turns', j(r));

const log = (await call('GET', '/api/tickets/audit', undefined, staff)).json.map((e) => e.action);
check('the log has the answers, the side challenges and every second turn',
	['registration_change', 'save_sides', 'turn_side', 'turn_promoted', 'remove_turn'].every((a) => log.includes(a)), j(log.slice(0, 12)));

/* ---------------- Who can read it (pb_migrations/1790001500) ---------------- */
// The answers and the second turns live in staff-only collections now; nothing
// of them is left in ticket_settings, which anybody signed in can read.
r = await call('GET', `/api/collections/ticket_settings/records?filter=${encodeURIComponent("key='pitch_answers' || key='pitch_extra'")}`, undefined, staff);
check('nothing of the answers or second turns in ticket_settings', r.json?.totalItems === 0, j(r.json));
const asParticipant = await Promise.all(
	['pitch_registrations', 'pitch_extra_slots'].map((c) => call('GET', `/api/collections/${c}/records`, undefined, teamToken(5)))
);
check('a participant reads no ticket answers and no second turns', asParticipant.every((x) => x.status === 200 && x.json.totalItems === 0), j(asParticipant.map((x) => x.json?.totalItems)));
const asStaff = await call('GET', '/api/collections/pitch_registrations/records?perPage=200', undefined, staff);
check('staff read the answers on the ticket rows', asStaff.json?.items?.some((x) => x.side_challenge !== '' && x.updated_by !== ''), j(asStaff.json?.items?.slice(0, 2)));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
