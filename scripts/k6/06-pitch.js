// Sunday's presentations: everybody looking at their turn, staff panels open.
import exec from 'k6/execution';
import { STAFF, accounts, call, common, draftPitch, ramp, summarize, thresholds, userIndex } from './lib/common.js';
import { think } from './lib/screens.js';

const ENDPOINTS = ['GET pitch/me', 'GET pitch/schedule'];
export const options = { ...common, scenarios: { pitch: ramp() }, thresholds: thresholds(['read'], ENDPOINTS) };

export function setup() {
	const data = accounts();
	const draft = draftPitch(data.staff[0]);
	const pub = call('setup', 'setup', 'POST', '/api/tickets/pitch/publish', { draft }, data.staff[0]);
	if (pub.status !== 200) throw new Error(`could not publish: ${pub.status} ${pub.body}`);
	return data;
}

export default function (data) {
	const vu = exec.vu.idInTest;
	if (vu <= STAFF) call('GET pitch/schedule', 'read', 'GET', '/api/tickets/pitch/schedule', undefined, data.staff[vu - 1]);
	else call('GET pitch/me', 'read', 'GET', '/api/tickets/pitch/me', undefined, data.tokens[userIndex()]);
	think();
}
export const handleSummary = summarize('06-pitch');
