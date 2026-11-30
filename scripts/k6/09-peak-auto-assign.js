// The other peak: 500 press "give me a turn" at once and the server hands out
// the first free seat. 160 seats, so 160 assigned and 340 told it is full.
import { sleep } from 'k6';
import { Counter } from 'k6/metrics';
import { MAX_VUS, accounts, call, common, drawVrSlots, summarize, thresholds, userIndex } from './lib/common.js';
import { VR_READ, vrRead } from './lib/screens.js';

const ok = new Counter('outcome_assigned');
const full = new Counter('outcome_full');
const other = new Counter('outcome_other');
const violations = new Counter('integrity_violations');
const seats = Math.min(160, MAX_VUS);

export const options = {
	...common,
	scenarios: { rush: { executor: 'per-vu-iterations', vus: MAX_VUS, iterations: 1, maxDuration: '3m', gracefulStop: '60s' } },
	thresholds: thresholds(['peak', 'read'], ['POST vr/request', ...VR_READ], {
		outcome_assigned: [`count==${seats}`],
		integrity_violations: ['count==0']
	})
};

export function setup() {
	const data = accounts();
	drawVrSlots(data.staff[0]);
	return { ...data, at: Date.now() + 20_000 };
}

export default function (data) {
	sleep(Math.max(0, (data.at - Date.now()) / 1000));
	const token = data.tokens[userIndex()];
	const res = call('POST vr/request', 'peak', 'POST', '/api/tickets/vr/request', {}, token);
	const outcome = res.status === 200 ? res.json('outcome') : `http ${res.status}`;
	if (outcome === 'assigned') ok.add(1);
	else if (outcome === 'full') full.add(1);
	else other.add(1, { outcome });
	vrRead(token);
}

export function teardown(data) {
	const slots = call('setup', 'setup', 'GET', '/api/tickets/vr/slots', undefined, data.staff[0]).json();
	const tickets = slots.flatMap((s) => s.tickets.map((t) => ({ ...t, slot: s.slot.id })));
	if (tickets.length !== seats) violations.add(1);
	if (new Set(tickets.map((t) => `${t.slot}/${t.seat}`)).size !== tickets.length) violations.add(1);
	if (new Set(tickets.map((t) => t.uid)).size !== tickets.length) violations.add(1);
	if (slots.some((s) => s.tickets.length > 16)) violations.add(1);
}
export const handleSummary = summarize('09-peak-auto-assign');
