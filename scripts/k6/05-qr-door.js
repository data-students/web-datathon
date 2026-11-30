// The door: participants open and renew their QR while 40 staff phones scan
// them into the check-in and into a mission opened by hand.
import { sleep } from 'k6';
import exec from 'k6/execution';
import { accounts, STAFF, USERS, call, common, ramp, summarize, thresholds } from './lib/common.js';
import { think } from './lib/screens.js';

const ENDPOINTS = ['GET qr-token', 'POST attendance/confirm', 'POST missions/scan'];
export const options = { ...common, scenarios: { door: ramp() }, thresholds: thresholds(['read', 'write'], ENDPOINTS) };

export function setup() {
	const data = accounts();
	call('setup', 'setup', 'POST', '/api/collections/mission_settings/records', { mission: 'github', active_override: 'active' }, data.staff[0]);
	return data;
}

export default function (data) {
	const vu = exec.vu.idInTest;
	if (vu <= STAFF) {
		const guest = Math.floor(Math.random() * USERS);
		const qr = call('GET qr-token', 'read', 'GET', '/api/attendance/qr-token', undefined, data.tokens[guest]).json('token');
		const staff = data.staff[vu - 1];
		// 409 is "already confirmed": someone scanned twice.
		call('POST attendance/confirm', 'write', 'POST', `/api/attendance/confirm/${encodeURIComponent(qr)}`, {}, staff, [200, 409]);
		call('POST missions/scan', 'write', 'POST', `/api/missions/scan/${encodeURIComponent(qr)}`, { mission: 'github', mode: 'visit' }, staff);
		sleep(2.6); // the scanner's HOLD_MS
		return;
	}
	call('GET qr-token', 'read', 'GET', '/api/attendance/qr-token', undefined, data.tokens[(vu - 1) % USERS]);
	think();
}
export const handleSummary = summarize('05-qr-door');
