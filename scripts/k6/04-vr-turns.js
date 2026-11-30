// VR turns at the real size: 160 seats for 500 people. Everybody asks once,
// keeps looking at the hour table, and some move to another hour.
import { accounts, call, common, drawVrSlots, ramp, summarize, thresholds, userIndex } from './lib/common.js';
import { VR_READ, think, vrRead } from './lib/screens.js';

const ENDPOINTS = [...VR_READ, 'POST vr/request', 'POST vr/choose'];
export const options = { ...common, scenarios: { vr: ramp() }, thresholds: thresholds(['read', 'write'], ENDPOINTS) };

export function setup() {
	const data = accounts();
	return { ...data, slots: drawVrSlots(data.staff[0]) };
}

export default function (data) {
	const i = userIndex();
	const token = data.tokens[i];
	vrRead(token);
	// 429 is the app's own "too fast" for a double tap, a correct answer.
	if (__ITER === 0) call('POST vr/request', 'write', 'POST', '/api/tickets/vr/request', {}, token, [200, 429]);
	else if (Math.random() < 0.15) {
		const slot = data.slots[Math.floor(Math.random() * data.slots.length)];
		call('POST vr/choose', 'write', 'POST', '/api/tickets/vr/choose', { slot }, token, [200, 429]);
	}
	think();
}
export const handleSummary = summarize('04-vr-turns');
