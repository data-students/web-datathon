// Dashboard, team and profile: what every page behind the login loads, plus the
// occasional save (a profile edit and a team rename).
import { accounts, common, isLeader, ramp, summarize, thresholds, userIndex } from './lib/common.js';
import { PORTAL, editProfile, portal, renameTeam, think } from './lib/screens.js';

const ENDPOINTS = [...PORTAL, 'PATCH profile', 'PATCH team name'];
export const options = { ...common, scenarios: { portal: ramp() }, thresholds: thresholds(['read', 'write'], ENDPOINTS) };
export const setup = () => accounts();

export default function (data) {
	const i = userIndex();
	const token = data.tokens[i];
	portal(i, token);
	if (Math.random() < 0.1) editProfile(i, token, __ITER);
	if (isLeader(i) && Math.random() < 0.1) renameTeam(i, token, __ITER);
	think();
}
export const handleSummary = summarize('02-portal-profile');
