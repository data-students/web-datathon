// The peak: all 500 press "book" for the SAME VR slot at the same instant. It
// has 16 seats, so exactly 16 must get in, nobody twice, and no one gets a 5xx.
import { sleep } from 'k6';
import { Counter } from 'k6/metrics';
import { MAX_VUS, accounts, call, common, drawVrSlots, summarize, thresholds, userIndex } from './lib/common.js';
import { VR_READ, vrRead } from './lib/screens.js';

const ok = new Counter('outcome_assigned');
const full = new Counter('outcome_full');
const other = new Counter('outcome_other');
const violations = new Counter('integrity_violations');
const seats = Math.min(16, MAX_VUS);

export const options = {
	...common,
	scenarios: { rush: { executor: 'per-vu-iterations', vus: MAX_VUS, iterations: 1, maxDuration: '3m', gracefulStop: '60s' } },
	thresholds: thresholds(['peak', 'read'], ['POST vr/choose', ...VR_READ], {
		outcome_assigned: [`count==${seats}`],
		integrity_violations: ['count==0']
	})
};

export function setup() {
	const data = accounts();
	const slots = drawVrSlots(data.staff[0]);
	return { ...data, slot: slots[0], at: Date.now() + 20_000 };
}

export default function (data) {
	sleep(Math.max(0, (data.at - Date.now()) / 1000));
	const token = data.tokens[userIndex()];
	const res = call('POST vr/choose', 'peak', 'POST', '/api/tickets/vr/choose', { slot: data.slot }, token);
	const outcome = res.status === 200 ? res.json('outcome') : `http ${res.status}`;
	if (outcome === 'assigned') ok.add(1);
	else if (outcome === 'full') full.add(1);
	else other.add(1, { outcome });
	vrRead(token);
}

export function teardown(data) {
	const slots = call('setup', 'setup', 'GET', '/api/tickets/vr/slots', undefined, data.staff[0]).json();
	const tickets = slots.flatMap((s) => s.tickets.map((t) => ({ ...t, slot: s.slot.id })));
	const here = tickets.filter((t) => t.slot === data.slot);
	if (here.length !== seats) violations.add(1);
	if (new Set(here.map((t) => t.seat)).size !== here.length) violations.add(1);
	if (new Set(tickets.map((t) => t.uid)).size !== tickets.length) violations.add(1);
	if (tickets.length !== seats) violations.add(1);
}
export const handleSummary = summarize('08-peak-same-slot');
