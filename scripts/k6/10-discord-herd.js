// A mission notice. The cron posts to the MOCK webhook (run.sh sets the URL to
// 127.0.0.1; the real Discord is unreachable from the test's network), and when
// the post lands all 500 open the web within three seconds.
import http from 'k6/http';
import { sleep } from 'k6';
import { MAX_VUS, MOCK, accounts, common, summarize, thresholds, userIndex } from './lib/common.js';
import { MISSIONS, VR_READ, missions, vrRead } from './lib/screens.js';

export const options = {
	...common,
	scenarios: { herd: { executor: 'constant-vus', vus: MAX_VUS, duration: __ENV.DURATION || '4m', gracefulStop: '15s' } },
	thresholds: thresholds(['read'], [...MISSIONS, ...VR_READ])
};
export const setup = () => accounts();

let seen = 0;
export default function (data) {
	// The mock is polled, not the app: waiting must not add load to what is measured.
	const accepted = http.get(`${MOCK}/__stats`, { tags: { name: 'mock stats', kind: 'mock' } }).json('accepted');
	if (accepted > seen) {
		seen = accepted;
		sleep(Math.random() * 3);
		const i = userIndex();
		missions(i, data.tokens[i]);
		vrRead(data.tokens[i]);
	}
	sleep(1);
}
export const handleSummary = summarize('10-discord-herd');
