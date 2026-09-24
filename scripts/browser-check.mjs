/**
 * Renders the registration form in a real browser and reports anything the
 * console throws.
 *
 * The HTTP checks in smoke.sh cannot see this class of bug: a client-side
 * exception aborts Svelte's render mid-flush, so the server looks perfectly
 * healthy while the page sits on "Loading..." for ever.
 *
 * Needs a Chrome with an open debugging port. The easiest one to get:
 *
 *   docker run -d --rm --name chrome-debug --network host zenika/alpine-chrome \
 *     --no-sandbox --headless --remote-allow-origins='*' \
 *     --remote-debugging-address=0.0.0.0 --remote-debugging-port=9222 about:blank
 *
 *   set -a && . ./.env && set +a && bun run scripts/browser-check.mjs
 *
 * --remote-allow-origins is not optional: Chrome refuses the CDP websocket
 * without it.
 */

const CDP = process.env.CDP_URL ?? 'http://localhost:9222';
const PB = process.env.PUBLIC_POCKETBASE_URL ?? 'http://localhost:8090';
const APP = process.env.PUBLIC_APP_URL ?? 'http://localhost:3000';
const PASSWORD = process.env.PB_DEV_PASSWORD ?? 'datathon123';

let failures = 0;
const check = (label, ok, detail = '') => {
	console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${label}${ok || !detail ? '' : ` (${detail})`}`);
	if (!ok) failures++;
};

const login = (identity, password) =>
	fetch(`${PB}/api/collections/users/auth-with-password`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ identity, password })
	}).then((r) => r.json());

const auth = await login('draft@datathon.test', PASSWORD);
if (!auth.token) {
	console.error('Could not log in as draft@datathon.test — is PB_DEV_SEED on?');
	process.exit(1);
}

const target = await (await fetch(`${CDP}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
	ws.onopen = resolve;
	ws.onerror = () => reject(new Error(`No Chrome on ${CDP} — see the header of this file`));
});

let nextId = 1;
const pending = new Map();
const events = [];
ws.onmessage = (message) => {
	const parsed = JSON.parse(message.data);
	if (parsed.id && pending.has(parsed.id)) {
		pending.get(parsed.id)(parsed.result);
		pending.delete(parsed.id);
	} else if (parsed.method) {
		events.push(parsed);
	}
};

const send = (method, params = {}) =>
	new Promise((resolve) => {
		const id = nextId++;
		pending.set(id, resolve);
		ws.send(JSON.stringify({ id, method, params }));
	});

const evaluate = async (expression) =>
	(await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }))?.result
		?.value;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

await send('Runtime.enable');
await send('Page.enable');

// Seed the SDK's auth store so the guard lets the page through.
await send('Page.navigate', { url: APP });
await wait(2500);
await evaluate(
	`localStorage.setItem('pocketbase_auth', ${JSON.stringify(
		JSON.stringify({ token: auth.token, record: auth.record })
	)}); 'ok'`
);

events.length = 0;
await send('Page.navigate', { url: `${APP}/profile` });
await wait(6000);

console.log('REGISTRATION FORM IN A BROWSER');
check('the page reaches /profile', (await evaluate('location.pathname')) === '/profile');
// A draft sees the form as a four-step wizard: the progress bar only renders
// once the profile has loaded, and the first step asks for the personal data.
check(
	'the form replaces the loading state',
	(await evaluate("document.querySelectorAll('[role=progressbar]').length")) === 1
);
check(
	'the first step renders its fields',
	(await evaluate("document.querySelectorAll('input,select,textarea').length")) > 5
);
// The birthdate is three selects — day, month, year — seeded from the stored
// value. They used to be derived from it and repainted only once all three were
// set, so the first two picks showed answers the form did not hold. A stored
// date has to reach all three, or none.
const dateParts = await evaluate(
	"['field-birthdate', 'field-birthdate-month', 'field-birthdate-year'].map((id) => document.getElementById(id)?.value ?? 'missing').join('|')"
);
check(
	'a stored date reaches the day, month and year selects',
	/^(\d{1,2}\|\d{1,2}\|\d{4}|\|\|)$/.test(dateParts ?? ''),
	`got ${dateParts}`
);

const thrown = events.filter((event) => event.method === 'Runtime.exceptionThrown');
check('nothing is thrown in the console', thrown.length === 0);
for (const event of thrown.slice(0, 5)) {
	console.log('        ', event.params.exceptionDetails.exception?.description?.split('\n')[0]);
}

ws.close();
console.log(`\n=== ${failures === 0 ? 'all checks passed' : `${failures} failed`} ===`);
process.exit(failures === 0 ? 0 : 1);
