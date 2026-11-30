// The app's real mass notice: publishing the presentation order writes to every
// member. Here the SMTP host is a local sink (run.sh), every address is
// @datathon.test, and the test's network has no route to anywhere else.
import exec from 'k6/execution';
import { sleep } from 'k6';
import { MAX_VUS, accounts, call, common, draftPitch, summarize, thresholds, userIndex } from './lib/common.js';

export const options = {
	...common,
	scenarios: {
		cards: { executor: 'constant-vus', vus: MAX_VUS, duration: '2m', exec: 'card', gracefulStop: '10s' },
		publish: { executor: 'shared-iterations', vus: 1, iterations: 1, startTime: '45s', exec: 'publish', maxDuration: '1m' }
	},
	thresholds: thresholds(['read', 'write'], ['GET pitch/me', 'POST pitch/publish'])
};

export function setup() {
	const data = accounts();
	return { ...data, draft: draftPitch(data.staff[0]) };
}

export function card(data) {
	call('GET pitch/me', 'read', 'GET', '/api/tickets/pitch/me', undefined, data.tokens[userIndex()]);
	sleep(3 + Math.random() * 5);
}

export function publish(data) {
	call('POST pitch/publish', 'write', 'POST', '/api/tickets/pitch/publish', { draft: data.draft }, data.staff[0]);
	console.log(`published at vu ${exec.vu.idInTest}`);
}
export const handleSummary = summarize('11-publish-mail');
