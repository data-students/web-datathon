// Load test for the day (docs/PLAN_DIA_D.md §6), against the THROWAWAY server
// test-local.sh --load starts on 127.0.0.1, seeded by seed-load.py: 450
// participants, 129 teams, 40 staff. Never point it anywhere else: it refuses
// any PB_URL that is not 127.0.0.1, and every account is @datathon.test.
//
//   A. VR: 450 ask for a turn at once (plus the table and their own turn).
//   A2. Everybody asks again. A3. 100 race for the 16 seats of one slot.
//   E. The presentation ticket at 12:00 (docs/PLAN_DIA_D_V2.md, side rounds
//      on): every team withdrawn, then all 450 ask at once, each member with
//      their own answers from the same screen — one per team wins.
//   F. 40 staff on the draft at once: moves, moves from an older draft,
//      5 redraws racing and publishes from an older draft.
//   B. Presentations: 450 cards polling, 40 staff panels, 3 jury scanners, and
//      10 staff changing the same 5 teams at once. Automatic advance off, then on.
//   C. 40 staff scan the same 20 QR codes at once.
//   D. The venue's single IP: PocketBase's default per-IP limits, then the
//      proposed ones.
const PB = process.env.PB_URL ?? '';
if (!PB.startsWith('http://127.0.0.1:')) throw new Error('refusing: PB_URL must be a local throwaway server');
const SECONDS = Number(process.env.LOAD_SECONDS ?? 60);

const results = {};
let failures = 0;
const check = (label, ok, detail = '') => {
	console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok ? '' : `  -> ${detail}`}`);
	if (!ok) failures++;
};
const j = (x) => JSON.stringify(x);
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** Every request, timed and filed under a label, for p50/p95/max at the end. */
const timings = {};
const call = async (method, path, body, token, label = `${method} ${path.split('?')[0].replace(/\/[^/]{20,}/, '/…')}`) => {
	const t0 = performance.now();
	let status = 0;
	let json = null;
	try {
		const r = await fetch(`${PB}${path}`, {
			method,
			headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: token } : {}) },
			body: body === undefined ? undefined : JSON.stringify(body)
		});
		status = r.status;
		json = await r.json().catch(() => null);
	} catch {
		status = -1;
	}
	const ms = performance.now() - t0;
	(timings[label] ??= { ms: [], status: {} }).ms.push(ms);
	timings[label].status[status] = (timings[label].status[status] ?? 0) + 1;
	return { status, json, ms };
};
const pct = (xs, p) => {
	const s = [...xs].sort((a, b) => a - b);
	return s.length ? s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)] : 0;
};
const report = (title) => {
	console.log(`\n  ${title}`);
	console.log('  endpoint                                  n     p50    p95    max   statuses');
	const rows = {};
	for (const [label, { ms, status }] of Object.entries(timings)) {
		rows[label] = { n: ms.length, p50: Math.round(pct(ms, 50)), p95: Math.round(pct(ms, 95)), max: Math.round(Math.max(...ms)), status };
		console.log(`  ${label.padEnd(40)} ${String(ms.length).padStart(4)} ${String(rows[label].p50).padStart(6)} ${String(rows[label].p95).padStart(6)} ${String(rows[label].max).padStart(6)}   ${j(status)}`);
	}
	results[title] = rows;
	for (const k of Object.keys(timings)) delete timings[k];
	return rows;
};
const count = (answers, key = (a) => (a.status === 200 ? a.json?.outcome : `http ${a.status}`)) => {
	const out = {};
	for (const a of answers) out[key(a)] = (out[key(a)] ?? 0) + 1;
	return out;
};

/* ---------------- Accounts ---------------- */
const su = (await call('POST', '/api/collections/_superusers/auth-with-password', { identity: 'su@datathon.test', password: 'superprueba123' })).json.token;
const impersonate = async (collection, id) =>
	(await call('POST', `/api/collections/${collection}/impersonate/${id}`, { duration: 7200 }, su)).json.token;
const uid = (i) => `load${String(i).padStart(11, '0')}`;
const users = await Promise.all(Array.from({ length: 450 }, (_, i) => impersonate('users', uid(i))));
const staff = await Promise.all(Array.from({ length: 40 }, (_, s) => impersonate('admins', `loadstaff${String(s).padStart(6, '0')}`)));
// Team t's members, as seed-load.py lays them out.
const teamMembers = (t) => {
	const start = t < 63 ? 4 * t : 252 + 3 * (t - 63);
	return Array.from({ length: t < 63 ? 4 : 3 }, (_, k) => start + k);
};
const qrCache = new Map();
const qr = async (i) => {
	if (!qrCache.has(i)) qrCache.set(i, (await call('GET', '/api/attendance/qr-token', undefined, users[i], 'GET qr-token')).json.token);
	return qrCache.get(i);
};
for (const k of Object.keys(timings)) delete timings[k];

/* ---------------- A. VR ---------------- */
console.log('\n== A. 450 ask for a VR turn at once');
const q = 15 * 60_000;
const start = Math.ceil((Date.now() + 60 * 60_000) / q) * q;
let r = await call('POST', '/api/tickets/vr/slots/generate', { start: new Date(start).toISOString(), end: new Date(start + 10 * q).toISOString(), minutes: 15, capacity: 16 }, staff[0]);
check('10 slots of 16 drawn', r.json?.slots === 10, j(r));

const asks = users.map((token) => call('POST', '/api/tickets/vr/request', {}, token));
const looks = users.flatMap((token) => [call('GET', '/api/tickets/vr/open', undefined, token), call('GET', '/api/tickets/vr/me', undefined, token)]);
const [answers] = await Promise.all([Promise.all(asks), Promise.all(looks)]);
const outcomes = count(answers);
console.log('  outcomes:', j(outcomes));
check('exactly 160 turns given, 290 told it is full', outcomes.assigned === 160 && outcomes.full === 290, j(outcomes));
check('no server error and no "busy"', !answers.some((a) => a.status >= 500 || a.status < 0), j(outcomes));
const slots = (await call('GET', '/api/tickets/vr/slots', undefined, staff[0])).json;
const seats = slots.flatMap((s) => s.tickets.map((t) => `${s.slot.id}/${t.seat}`));
check('at most 16 per slot, no seat twice, one ticket per person',
	slots.every((s) => s.tickets.length <= 16) && new Set(seats).size === seats.length &&
	new Set(slots.flatMap((s) => s.tickets.map((t) => t.uid))).size === 160, j(slots.map((s) => s.tickets.length)));
report('A. VR rush (450 requests + 900 reads at once)');

console.log('\n== A2. Everybody asks again');
const again = await Promise.all(users.map((token) => call('POST', '/api/tickets/vr/request', {}, token)));
const againOut = count(again);
console.log('  outcomes:', j(againOut));
const after = (await call('GET', '/api/tickets/vr/slots', undefined, staff[0])).json;
check('nobody gets a second turn: 160 existing, the rest too fast or full',
	againOut.existing === 160 && after.flatMap((s) => s.tickets).length === 160, j(againOut));
report('A2. asking again');

console.log('\n== A3. 100 race for the 16 seats of one slot');
// Staff free a slot: its 16 people move to "cancelled" (a real day would reassign).
const freed = after[5];
await Promise.all(freed.tickets.map((t, k) =>
	call('POST', '/api/tickets/vr/override', { action: 'cancel', uid: t.uid, reason: 'Prova de càrrega' }, staff[k % 40])));
await sleep(2100); // the per-person cooldown since A2
const holders = new Set(after.flatMap((s) => s.tickets.map((t) => t.uid)));
const racers = users.filter((_, i) => !holders.has(uid(i))).slice(0, 100);
const race = await Promise.all(racers.map((token) => call('POST', '/api/tickets/vr/choose', { slot: freed.slot.id }, token)));
const raceOut = count(race);
console.log('  outcomes:', j(raceOut));
check('16 get the seats, 84 are told it is full', raceOut.assigned === 16 && raceOut.full === 84, j(raceOut));
report('A3. last seats');

/* ---------------- E. The presentation ticket at 12:00 ---------------- */
console.log('\n== E. 450 ask for their team\'s ticket at once, each with their own answers');
r = await call('POST', '/api/tickets/pitch/registration/switch', { manual: 'on', reason: 'Prova de càrrega' }, staff[0]);
check('ticket window opened by staff', r.status === 200, j(r));
// Every team starts without a ticket, as on Sunday morning. (Their first
// members may have just asked for a VR turn: wait out the cooldown.)
await sleep(2100);
const withdrawn = await Promise.all(Array.from({ length: 129 }, (_, t) =>
	call('POST', '/api/tickets/pitch/registration', { register: false }, users[teamMembers(t)[0]], 'POST registration (withdraw)')));
check('129 teams withdrawn first', withdrawn.every((x) => x.status === 200 && x.json?.registration?.registered === false), j(count(withdrawn, (a) => a.status)));
await sleep(2100); // the per-person cooldown
const sideOf = (i) => (i % 5 === 0 ? 'tukey' : i % 7 === 0 ? 'tinybird' : null);
const seenNone = { registered: false, side: null, sponsor: false };
const tickets = await Promise.all(users.flatMap((token, i) => [
	call('POST', '/api/tickets/pitch/registration', { register: true, request: { side: sideOf(i), sponsor: i % 3 === 0 }, expect: seenNone }, token, 'POST registration (ticket)'),
	call('GET', '/api/tickets/pitch/me', undefined, token)
]));
const asked = tickets.filter((_, k) => k % 2 === 0);
const ticketOut = count(asked, (a) => (a.status === 200 ? 'got it' : a.json?.code ?? `http ${a.status}`));
console.log('  outcomes:', j(ticketOut));
check('one member per team gets it, the other 321 are told somebody changed it first',
	ticketOut['got it'] === 129 && ticketOut.changed === 321, j(ticketOut));
check('no server error', !tickets.some((a) => a.status >= 500 || a.status < 0), j(ticketOut));
let sched = (await call('GET', '/api/tickets/pitch/schedule', undefined, staff[0])).json;
check('129 tickets, one per team', sched.registration.registered === 129, j(sched.registration));
const winners = new Map();
for (let t = 0; t < 129; t++) {
	const answers = await Promise.all(teamMembers(t).map((i) => call('GET', '/api/tickets/pitch/me', undefined, users[i], 'GET pitch/me (check)')));
	winners.set(t, answers.map((a) => j(a.json?.registration?.request)));
}
check('every member of a team sees the same answers, and they are one member\'s',
	[...winners].every(([t, seen]) => new Set(seen).size === 1 &&
		teamMembers(t).some((i) => seen[0] === j({ side: sideOf(i), sponsor: i % 3 === 0 }))), '');
await call('POST', '/api/tickets/pitch/registration/switch', { manual: 'off', reason: 'Tancat' }, staff[0]);
report('E. ticket rush (450 tickets + 450 reads at once)');

/* ---------------- F. 40 staff on the draft ---------------- */
console.log('\n== F. 40 staff on the draft at once');
const challenges = ['loadchal0000001', 'loadchal0000002', 'loadchal0000003'];
const juries = challenges.map((c, k) => ({ number: k + 1, label: `Jurat ${k + 1}`, room: `Sala ${k + 1}`, challenges: [c] }));
r = await call('POST', '/api/tickets/pitch/juries', { juries, reason: 'Un jurat per challenge' }, staff[0]);
check('three juries, one per challenge', r.json?.ok === true, j(r));
const startAt = new Date(Date.now() - 60_000).toISOString();
r = await call('POST', '/api/tickets/pitch/generate', { startAt, minutesPerTeam: 6, draft: sched.draft }, staff[0]);
check('the draw places all 129 teams with a ticket', r.json?.rows?.length === 129 && r.json.excluded.length === 0, j({ rows: r.json?.rows?.length, ex: r.json?.excluded }));
const blocksInOrder = (rows) => [1, 2, 3].every((n) => {
	const rank = (x) => (x.side === 'tukey' ? 0 : x.side === 'tinybird' ? 1 : x.sponsor ? 2 : 3);
	const ranks = rows.filter((x) => x.jury === n).sort((a, b) => a.position - b.position).map(rank);
	return ranks.every((v, i) => i === 0 || ranks[i - 1] <= v);
});
check('inside each jury: Tukey, then Tinybird, then the sponsors, then the rest', blocksInOrder(r.json.rows), '');
const draft = r.json.draft;
const rowsF = r.json.rows;
const edits = await Promise.all([
	// 30 staff move a team each, from the draft they see.
	...staff.slice(0, 30).map((token, k) => {
		const row = rowsF[(k * 4) % 129];
		return call('POST', '/api/tickets/pitch/override', {
			action: 'move', team: row.team, jury: row.jury, position: 1 + ((k * 7) % 20), reason: 'Ajust a mà', draft,
			expect: { jury: row.jury, status: row.status, manual: row.manual }
		}, token, 'POST override (move)');
	}),
	// 5 from an older draft.
	...staff.slice(30, 35).map((token, k) => call('POST', '/api/tickets/pitch/override', {
		action: 'move', team: rowsF[k].team, jury: rowsF[k].jury, position: 2, reason: 'Pantalla vella', draft: draft - 1
	}, token, 'POST override (move)')),
	// 5 publish from an older draft.
	...staff.slice(35, 40).map((token) => call('POST', '/api/tickets/pitch/publish', { draft: draft - 1 }, token))
]);
const editOut = count(edits, (a) => (a.status === 200 ? 'applied' : a.json?.code ?? `http ${a.status}`));
console.log('  moves and stale publishes:', j(editOut));
check('30 moves applied, the 10 from an older draft told it changed', editOut.applied === 30 && editOut.changed === 10, j(editOut));
// 5 staff redraw at once from the same draft: one wins.
const redraws = await Promise.all(staff.slice(0, 5).map((token) =>
	call('POST', '/api/tickets/pitch/generate', { startAt, minutesPerTeam: 6, draft }, token)));
const redrawOut = count(redraws, (a) => (a.status === 200 ? 'drawn' : a.json?.code ?? `http ${a.status}`));
console.log('  5 redraws at once:', j(redrawOut));
check('5 redraws at once: one draft, the other 4 told it changed', redrawOut.drawn === 1 && redrawOut.changed === 4, j(redrawOut));
sched = (await call('GET', '/api/tickets/pitch/schedule', undefined, staff[0])).json;
const placesF = sched.rows.map((x) => `${x.jury}/${x.position}`);
check('after it all: 129 turns, every queue numbered without gaps',
	sched.rows.length === 129 && new Set(placesF).size === 129 &&
	[1, 2, 3].every((n) => sched.rows.filter((x) => x.jury === n).map((x) => x.position).sort((a, b) => a - b).every((p, i) => p === i + 1)), j(placesF.length));
check('no server error', !edits.concat(redraws).some((a) => a.status >= 500 || a.status < 0), '');
r = await call('POST', '/api/tickets/pitch/publish', { draft: sched.draft }, staff[0]);
check('published, from the draft on screen', r.status === 200, j(r));
report('F. 40 staff on the draft');

/* ---------------- B. Presentations ---------------- */
const teamOfUser = (i) => {
	for (let t = 0; t < 129; t++) if (teamMembers(t).includes(i)) return t;
	return -1;
};

async function presentations(title, seconds, auto) {
	console.log(`\n== ${title}`);
	if (auto !== undefined) await call('POST', '/api/tickets/pitch/auto', { on: auto, reason: 'Prova de càrrega' }, staff[0]);
	const until = Date.now() + seconds * 1000;
	const loops = [];
	// 450 cards, every 20 s with the tab visible: the worst case before P8.
	for (const token of users) {
		loops.push((async () => {
			await sleep(Math.random() * 20_000);
			while (Date.now() < until) {
				await call('GET', '/api/tickets/pitch/me', undefined, token);
				await sleep(20_000);
			}
		})());
	}
	// 37 staff panels every 30 s.
	for (const token of staff.slice(3)) {
		loops.push((async () => {
			await sleep(Math.random() * 30_000);
			while (Date.now() < until) {
				await call('GET', '/api/tickets/pitch/schedule', undefined, token);
				await sleep(30_000);
			}
		})());
	}
	// 3 jury scanners: every 5 s, the first member of the next team in their queue.
	let scans = [];
	for (let k = 0; k < 3; k++) {
		loops.push((async () => {
			while (Date.now() < until) {
				const rows = (await call('GET', '/api/tickets/pitch/schedule', undefined, staff[k])).json?.rows ?? [];
				const next = rows.filter((x) => x.jury === k + 1 && x.status === 'pending').sort((a, b) => a.position - b.position)[0];
				if (next) {
					const t = Number(next.team.slice(8));
					const s = await call('POST', `/api/tickets/pitch/scan/${encodeURIComponent(await qr(teamMembers(t)[0]))}`, { jury: k + 1 }, staff[k]);
					scans.push(s);
				}
				await sleep(5_000);
			}
		})());
	}
	// After 10 s, 10 staff change the same 5 teams at once, two on each, with
	// what their screens showed: one wins, the other is told it changed.
	let clash = [];
	loops.push((async () => {
		await sleep(10_000);
		const rows = (await call('GET', '/api/tickets/pitch/schedule', undefined, staff[30])).json.rows;
		const targets = rows.filter((x) => x.status === 'pending').slice(-5);
		clash = await Promise.all(targets.flatMap((row, n) => ['force_off', 'force_on'].map((action, m) =>
			call('POST', '/api/tickets/pitch/override', {
				action, team: row.team, reason: 'Dos staff alhora',
				expect: { jury: row.jury, status: row.status, manual: row.manual }
			}, staff[30 + ((2 * n + m) % 10)]))));
	})());
	await Promise.all(loops);
	const scanOut = count(scans);
	console.log('  jury scans:', j(scanOut), ' staff clash:', j(count(clash, (a) => (a.status === 200 ? 'applied' : a.json?.code ?? a.status))));
	check('jury scans never fail', scans.every((s) => s.status === 200), j(scanOut));
	const clashOut = count(clash, (a) => (a.status === 200 ? 'applied' : a.json?.code ?? a.status));
	check('two staff on the same team: 5 applied, 5 told it changed', clashOut.applied === 5 && clashOut.changed === 5, j(clashOut));
	const rows = (await call('GET', '/api/tickets/pitch/schedule', undefined, staff[0])).json.rows;
	const places = rows.map((x) => `${x.jury}/${x.position}`);
	check('every queue numbered without gaps or repeats',
		new Set(places).size === places.length &&
		[1, 2, 3].every((n) => rows.filter((x) => x.jury === n).map((x) => x.position).sort((a, b) => a - b).every((p, i) => p === i + 1)), j(places.length));
	const rep = report(title);
	const errors = Object.values(rep).reduce((n, x) => n + Object.entries(x.status).filter(([s]) => Number(s) >= 500 || Number(s) < 0).reduce((m, [, v]) => m + v, 0), 0);
	check('no server error under load', errors === 0, String(errors));
	// Put the five teams back to normal for the next round.
	for (const row of rows.filter((x) => x.manual !== 'auto')) {
		await call('POST', '/api/tickets/pitch/override', { action: 'auto', team: row.team, reason: 'Torna a auto' }, staff[0]);
	}
}
await presentations(`B. Presentations, automatic advance off (${SECONDS} s)`, SECONDS, false);
await presentations('B2. Presentations, automatic advance on (30 s)', 30, true);
await call('POST', '/api/tickets/pitch/auto', { on: false, reason: 'Fi de la prova' }, staff[0]);

/* ---------------- C. Scans ---------------- */
console.log('\n== C. 40 staff scan the same 20 QR codes at once');
await call('POST', '/api/collections/mission_settings/records', { mission: 'github', active_override: 'active' }, staff[0]);
const scanned = Array.from({ length: 20 }, (_, k) => 400 + k);
const codes = await Promise.all(scanned.map(qr));
const storm = await Promise.all(staff.flatMap((token) => codes.map((code) =>
	call('POST', `/api/missions/scan/${encodeURIComponent(code)}`, { mission: 'github', mode: 'visit' }, token))));
const stormOut = count(storm);
console.log('  outcomes:', j(stormOut));
check('20 recorded, 780 already, no error', stormOut.recorded === 20 && stormOut.already === 780, j(stormOut));
const rows = (await call('GET', `/api/collections/mission_scans/records?perPage=500&filter=${encodeURIComponent("mission='github'")}`, undefined, staff[0])).json;
check('one stored visit per person', rows?.totalItems === 20, j(rows?.totalItems));
report('C. scan storm (800 scans)');

/* ---------------- D. The venue's single IP ---------------- */
console.log('\n== D. Everybody behind one IP, with PocketBase\'s per-IP limits');
const settings = (await call('GET', '/api/settings', undefined, su)).json;
const burst = async () => count(await Promise.all(users.flatMap((token) => [
	call('GET', '/api/tickets/vr/me', undefined, token), call('GET', '/api/tickets/pitch/me', undefined, token)])),
	(a) => `http ${a.status}`);
r = await call('PATCH', '/api/settings', { rateLimits: { ...settings.rateLimits, enabled: true } }, su);
check('default limits on', r.status === 200, j(r.status));
const withDefaults = await burst();
console.log('  900 reads at once, default rules:', j(withDefaults), ' rules:', j(settings.rateLimits.rules.map((x) => `${x.label} ${x.maxRequests}/${x.duration}s`)));
check('the default rules turn most of the venue away (R1 confirmed)', (withDefaults['http 429'] ?? 0) > 0, j(withDefaults));
await sleep(10_500); // let the window pass
const proposed = settings.rateLimits.rules.map((x) =>
	x.label === '/api/' ? { ...x, maxRequests: 5000 } : x.label === '*:auth' ? { ...x, maxRequests: 100 } : x);
r = await call('PATCH', '/api/settings', { rateLimits: { enabled: true, rules: proposed } }, su);
const withProposed = await burst();
console.log('  900 reads at once, proposed rules:', j(withProposed));
check('the proposed rules let everybody through', !withProposed['http 429'], j(withProposed));
results['D. single IP'] = { defaults: withDefaults, proposed: withProposed, defaultRules: settings.rateLimits.rules };
for (const k of Object.keys(timings)) delete timings[k];

if (process.env.LOAD_OUT) await Bun.write(process.env.LOAD_OUT, JSON.stringify(results, null, 1));
console.log(`\n${failures === 0 ? 'ALL LOAD CHECKS PASSED' : `${failures} LOAD CHECKS FAILED`}`);
process.exit(failures === 0 ? 0 : 1);
