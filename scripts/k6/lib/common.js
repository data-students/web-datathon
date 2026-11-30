// Shared pieces of the k6 load tests. Everything here assumes the throwaway
// server run.sh starts: a brand-new database with @datathon.test accounts.
import http from 'k6/http';
import { check, sleep } from 'k6';
import exec from 'k6/execution';
import { Counter } from 'k6/metrics';

export const BASE = __ENV.BASE_URL || 'http://127.0.0.1:18090';
export const MOCK = __ENV.MOCK_URL || 'http://127.0.0.1:18099';

// The one guard that must never be relaxed: production and Discord are not
// reachable by construction, whatever is passed on the command line.
for (const url of [BASE, MOCK]) {
	if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(url)) {
		throw new Error(`refusing to run: ${url} is not a local throwaway server`);
	}
}

export const MAX_VUS = Number(__ENV.MAX_VUS || 500);
export const USERS = 500;
export const STAFF = 40;
const RAMP = __ENV.RAMP || '45s';
const HOLD = __ENV.HOLD || '90s';
const VENUE = __ENV.VENUE_IP === '1';

export const serverErrors = new Counter('server_errors');
export const rateLimited = new Counter('rate_limited');

export const uid = (i) => `load${String(i).padStart(11, '0')}`;
export const profileId = (i) => `lp${String(i).padStart(13, '0')}`;
export const staffId = (s) => `loadstaff${String(s).padStart(6, '0')}`;
// The layout seed.py writes: 110 teams of four, then 20 of three.
export const teamIndex = (i) => (i < 440 ? Math.floor(i / 4) : 110 + Math.floor((i - 440) / 3));
export const teamId = (t) => `loadteam${String(t).padStart(7, '0')}`;
export const isLeader = (i) => (i < 440 ? i % 4 === 0 : (i - 440) % 3 === 0);

/** The account a virtual user plays. Staff are the first 40 VUs where a flow has staff. */
export const userIndex = () => (exec.vu.idInTest - 1) % USERS;
export const think = (from = 3, to = 8) => sleep(from + Math.random() * (to - from));
export const q = (value) => encodeURIComponent(value);

// Production reads the visitor from CF-Connecting-IP (deploy/.env.example), so
// this is what decides whether the rate limiter sees 500 people or one venue.
function clientIp() {
	if (VENUE) return '203.0.113.7';
	const n = exec.vu.idInTest;
	return `10.20.${Math.floor(n / 250)}.${(n % 250) + 1}`;
}

const expectedCache = {};
function expected(ok) {
	const key = ok.join();
	return (expectedCache[key] ??= http.expectedStatuses(...ok));
}

/**
 * One request. `kind` picks the latency threshold (read, write, auth, peak) and
 * `ok` lists the statuses that are a correct answer: a 409 from a door scanner
 * on an already-confirmed QR is the app working, not an error.
 */
export function call(name, kind, method, path, body, token, ok = [200]) {
	const headers = { 'Content-Type': 'application/json', 'CF-Connecting-IP': clientIp() };
	if (token) headers.Authorization = token;
	const res = http.request(method, `${BASE}${path}`, body === undefined ? null : JSON.stringify(body), {
		headers,
		tags: { name, kind },
		timeout: '30s',
		responseCallback: expected(ok)
	});
	check(res, { [`${name} answers as expected`]: (r) => ok.includes(r.status) });
	if (res.status === 429) rateLimited.add(1);
	if (res.status === 0 || res.status >= 500) serverErrors.add(1);
	return res;
}

/** Superuser login plus one token per seeded account; superusers skip the limiter. */
export function accounts() {
	const su = http
		.post(
			`${BASE}/api/collections/_superusers/auth-with-password`,
			JSON.stringify({ identity: 'su@datathon.test', password: 'superprueba123' }),
			{ headers: { 'Content-Type': 'application/json' }, tags: { name: 'setup', kind: 'setup' } }
		)
		.json('token');
	const mint = (collection, ids) => {
		const out = [];
		for (let k = 0; k < ids.length; k += 25) {
			const part = ids.slice(k, k + 25).map((id) => ({
				method: 'POST',
				url: `${BASE}/api/collections/${collection}/impersonate/${id}`,
				body: JSON.stringify({ duration: 7200 }),
				params: {
					headers: { 'Content-Type': 'application/json', Authorization: su },
					tags: { name: 'setup', kind: 'setup' }
				}
			}));
			out.push(...http.batch(part).map((r) => r.json('token')));
		}
		return out;
	};
	return {
		tokens: mint('users', Array.from({ length: USERS }, (_, i) => uid(i))),
		staff: mint('admins', Array.from({ length: STAFF }, (_, s) => staffId(s)))
	};
}

/** The real day's floor: ten 15-minute slots of 16 seats (160 for everybody). */
export function drawVrSlots(staffToken) {
	const quarter = 15 * 60_000;
	const start = Math.ceil((Date.now() + 60 * 60_000) / quarter) * quarter;
	const made = call('setup', 'setup', 'POST', '/api/tickets/vr/slots/generate', {
		start: new Date(start).toISOString(),
		end: new Date(start + 10 * quarter).toISOString(),
		minutes: 15,
		capacity: 16
	}, staffToken);
	if (made.status !== 200) throw new Error(`could not draw the slots: ${made.status} ${made.body}`);
	const slots = call('setup', 'setup', 'GET', '/api/tickets/vr/slots', undefined, staffToken).json();
	return slots.map((s) => s.slot.id);
}

/** Juries and a draft of the presentations, ready for staff to publish. */
export function draftPitch(staffToken) {
	const challenges = ['loadchal0000001', 'loadchal0000002', 'loadchal0000003'];
	const juries = challenges.map((c, k) => ({ number: k + 1, label: `Jurat ${k + 1}`, room: `Sala ${k + 1}`, challenges: [c] }));
	call('setup', 'setup', 'POST', '/api/tickets/pitch/juries', { juries, reason: 'Simulacre' }, staffToken);
	const before = call('setup', 'setup', 'GET', '/api/tickets/pitch/schedule', undefined, staffToken).json('draft');
	const made = call('setup', 'setup', 'POST', '/api/tickets/pitch/generate', {
		startAt: new Date(Date.now() - 60_000).toISOString(),
		minutesPerTeam: 6,
		draft: before
	}, staffToken);
	if (made.status !== 200) throw new Error(`could not draw the order: ${made.status} ${made.body}`);
	return made.json('draft');
}

export function ramp(extra = {}) {
	return {
		executor: 'ramping-vus',
		startVUs: 0,
		stages: [
			{ duration: RAMP, target: Math.round(MAX_VUS / 2) },
			{ duration: RAMP, target: MAX_VUS },
			{ duration: HOLD, target: MAX_VUS },
			{ duration: '15s', target: 0 }
		],
		gracefulRampDown: '10s',
		gracefulStop: '15s',
		...extra
	};
}

const LATENCY = {
	read: ['p(95)<500', 'p(99)<1500'],
	write: ['p(95)<1000', 'p(99)<2500'],
	auth: ['p(95)<2000', 'p(99)<4000'],
	peak: ['p(95)<3000', 'p(99)<5000']
};

/**
 * The pass marks, fixed before the first run. `max>=0` and `rate>=0` always
 * pass: they exist only so the summary keeps per-endpoint figures.
 */
export function thresholds(kinds, endpoints = [], extra = {}) {
	const out = {
		http_req_failed: ['rate<0.01'],
		checks: ['rate>0.99'],
		server_errors: ['count==0'],
		...extra
	};
	for (const kind of kinds) out[`http_req_duration{kind:${kind}}`] = LATENCY[kind];
	for (const name of endpoints) {
		out[`http_req_duration{name:${name}}`] = ['max>=0'];
		out[`http_req_failed{name:${name}}`] = ['rate>=0'];
	}
	return out;
}

export const common = {
	setupTimeout: '5m',
	teardownTimeout: '2m',
	summaryTrendStats: ['med', 'p(95)', 'p(99)', 'max', 'count'],
	discardResponseBodies: false
};

export function summarize(name) {
	return (data) => {
		const dir = __ENV.RESULTS_DIR;
		return dir ? { [`${dir}/${name}.json`]: JSON.stringify(data) } : { stdout: JSON.stringify(data.metrics) };
	};
}
