// What each screen of the portal asks for, in the order the SPA asks for it
// (participant.svelte.ts, guards.svelte.ts, missions/source.ts, tickets/live.ts).
import { call, q, uid, profileId, teamId, teamIndex, think } from './common.js';

const LIST = 'page=1&perPage=500&skipTotal=1';

export const PORTAL = ['POST auth-refresh', 'GET profiles (mine)', 'GET teams (mine)', 'GET registration', 'GET roster', 'GET challenges'];
export const MISSIONS = ['GET mission_settings', 'GET mission_scans (mine)'];
export const VR_READ = ['GET vr/me', 'GET vr/open'];

export function portal(i, token) {
	const me = uid(i);
	call('POST auth-refresh', 'read', 'POST', '/api/collections/users/auth-refresh', undefined, token);
	call('GET profiles (mine)', 'read', 'GET', `/api/collections/profiles/records?${LIST}&filter=${q(`uid="${me}"`)}`, undefined, token);
	call('GET teams (mine)', 'read', 'GET', `/api/collections/teams/records?${LIST}&filter=${q(`leader="${me}" || team_members~"${me}"`)}`, undefined, token);
	call('GET registration', 'read', 'GET', '/api/registration', undefined, token);
	call('GET roster', 'read', 'GET', '/api/teams/mine/members', undefined, token);
	call('GET challenges', 'read', 'GET', `/api/collections/challenges/records?${LIST}&sort=name`, undefined, token);
}

export function missions(i, token) {
	call('GET mission_settings', 'read', 'GET', `/api/collections/mission_settings/records?${LIST}`, undefined, token);
	call('GET mission_scans (mine)', 'read', 'GET', `/api/collections/mission_scans/records?${LIST}&filter=${q(`uid="${uid(i)}"`)}`, undefined, token);
}

export function vrRead(token) {
	call('GET vr/me', 'read', 'GET', '/api/tickets/vr/me', undefined, token);
	call('GET vr/open', 'read', 'GET', '/api/tickets/vr/open', undefined, token);
}

export function renameTeam(i, token, n) {
	call('PATCH team name', 'write', 'PATCH', `/api/collections/teams/records/${teamId(teamIndex(i))}`, { name: `Equip ${teamIndex(i)} v${n}` }, token);
}

export function editProfile(i, token, n) {
	call('PATCH profile', 'write', 'PATCH', `/api/collections/profiles/records/${profileId(i)}`, { linkedIn: `https://www.linkedin.com/in/simulacre-${i}-${n}` }, token);
}

export { think };
