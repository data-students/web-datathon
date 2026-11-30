// The realistic mix. 40 VUs are staff at the door; the rest browse the portal
// the way a weekend's traffic splits between its screens.
import { sleep } from 'k6';
import exec from 'k6/execution';
import { STAFF, USERS, accounts, call, common, drawVrSlots, isLeader, ramp, summarize, thresholds, userIndex } from './lib/common.js';
import { MISSIONS, PORTAL, VR_READ, editProfile, missions, portal, renameTeam, think, vrRead } from './lib/screens.js';

const ENDPOINTS = [...PORTAL, ...MISSIONS, ...VR_READ, 'POST vr/request', 'POST vr/choose', 'GET qr-token', 'POST attendance/confirm', 'POST missions/scan',
	'GET pitch/me', 'GET auth-methods', 'POST auth-with-oauth2', 'PATCH profile', 'PATCH team name'];
export const options = { ...common, scenarios: { mix: ramp({ stages: mixStages() }) }, thresholds: thresholds(['read', 'write', 'auth'], ENDPOINTS) };

function mixStages() {
	const base = ramp().stages.slice();
	base[2] = { duration: __ENV.HOLD_COMBINED || '180s', target: base[2].target };
	return base;
}

export function setup() {
	const data = accounts();
	call('setup', 'setup', 'POST', '/api/collections/mission_settings/records', { mission: 'github', active_override: 'active' }, data.staff[0]);
	const slots = drawVrSlots(data.staff[0]);
	return { ...data, slots };
}

function staffShift(data, vu) {
	const guest = Math.floor(Math.random() * USERS);
	const qr = call('GET qr-token', 'read', 'GET', '/api/attendance/qr-token', undefined, data.tokens[guest]).json('token');
	call('POST attendance/confirm', 'write', 'POST', `/api/attendance/confirm/${encodeURIComponent(qr)}`, {}, data.staff[vu - 1], [200, 409]);
	call('POST missions/scan', 'write', 'POST', `/api/missions/scan/${encodeURIComponent(qr)}`, { mission: 'github', mode: 'visit' }, data.staff[vu - 1]);
	sleep(2.6);
}

export default function (data) {
	const vu = exec.vu.idInTest;
	if (vu <= STAFF) return staffShift(data, vu);
	const i = userIndex();
	const token = data.tokens[i];
	const pick = Math.random();
	if (pick < 0.3) {
		portal(i, token);
		if (Math.random() < 0.05) editProfile(i, token, __ITER);
		if (isLeader(i) && Math.random() < 0.05) renameTeam(i, token, __ITER);
	} else if (pick < 0.55) missions(i, token);
	else if (pick < 0.75) {
		vrRead(token);
		if (__ITER === 0) call('POST vr/request', 'write', 'POST', '/api/tickets/vr/request', {}, token, [200, 429]);
		else if (Math.random() < 0.1) call('POST vr/choose', 'write', 'POST', '/api/tickets/vr/choose', { slot: data.slots[Math.floor(Math.random() * data.slots.length)] }, token, [200, 429]);
	} else if (pick < 0.9) call('GET qr-token', 'read', 'GET', '/api/attendance/qr-token', undefined, token);
	else if (pick < 0.95) call('GET pitch/me', 'read', 'GET', '/api/tickets/pitch/me', undefined, token);
	else {
		call('GET auth-methods', 'read', 'GET', '/api/collections/users/auth-methods');
		call('POST auth-with-oauth2', 'auth', 'POST', '/api/collections/users/auth-with-oauth2', { provider: 'google', code: `user-${i}`, codeVerifier: 'simulacre', redirectURL: 'http://127.0.0.1/api/oauth2-redirect' });
	}
	think();
}
export const handleSummary = summarize(__ENV.RUN_NAME || '07-combined');
