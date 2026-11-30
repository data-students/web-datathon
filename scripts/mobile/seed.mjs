// Creates the accounts the checks log in with, through the API of the throwaway
// server run.sh starts. Refuses anything that is not on this machine.
import { writeFileSync } from 'node:fs';
import { PROJECTS } from './devices.mjs';

const PB = process.env.PB_URL;
if (!/^http:\/\/127\.0\.0\.1:/.test(PB ?? '')) throw new Error(`refusing to seed ${PB}`);

const call = async (method, path, body, token) => {
	const r = await fetch(`${PB}${path}`, {
		method,
		headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: token } : {}) },
		body: body === undefined ? undefined : JSON.stringify(body)
	});
	const json = await r.json().catch(() => null);
	if (!r.ok) throw new Error(`${method} ${path} -> ${r.status} ${JSON.stringify(json)}`);
	return json;
};

const su = (await call('POST', '/api/collections/_superusers/auth-with-password', {
	identity: 'su@datathon.test',
	password: 'superprueba123'
})).token;

const staffRecord = (await call('GET', `/api/collections/admins/records?filter=${encodeURIComponent("email='staff@datathon.test'")}`, undefined, su)).items[0];
const staffToken = (await call('POST', `/api/collections/admins/impersonate/${staffRecord.id}`, { duration: 7200 }, su)).token;

const makeUser = async (email, status) => {
	const user = await call('POST', '/api/collections/users/records', {
		email, password: 'datathon123', passwordConfirm: 'datathon123', verified: true, status
	}, su);
	return user;
};
const nameProfile = async (user, name) => {
	const found = await call('GET', `/api/collections/profiles/records?filter=${encodeURIComponent(`uid='${user.id}'`)}`, undefined, su);
	if (found.items[0]) await call('PATCH', `/api/collections/profiles/records/${found.items[0].id}`, { name }, su);
	else await call('POST', '/api/collections/profiles/records', { uid: user.id, name }, su);
};

const challenges = [];
for (const name of ['Challenge amb un nom força llarg per a mòbils petits', 'Challenge B', 'Challenge C']) {
	challenges.push((await call('POST', '/api/collections/challenges/records', { name, description: 'Prova', link: '' }, su)).id);
}

let code = 0;
const makeTeam = async (leader, challenge) =>
	call('POST', '/api/collections/teams/records', {
		name: 'Equip de prova amb nom llarg', code: `m${String(code++).padStart(4, '0')}`, leader: leader.id, team_members: [], challenge
	}, su);

// One set per device: booking a turn or sending the form uses an account up.
for (const project of PROJECTS) {
	await makeUser(`draft-${project.name}@datathon.test`, 'DRAFT');
	// Sending the form uses an account up, so repeated runs need one each.
	for (let n = 0; n < Number(process.env.FLOW_ACCOUNTS ?? 3); n++) await makeUser(`flow${n}-${project.name}@datathon.test`, 'DRAFT');
	const solo = await makeUser(`solo-${project.name}@datathon.test`, 'VERIFIED');
	await nameProfile(solo, 'Maria Antònia Puig i Vilaseca de la Torre');
	const picker = await makeUser(`picker-${project.name}@datathon.test`, 'VERIFIED');
	await nameProfile(picker, 'Tria Challenge');
	await makeTeam(picker, '');
	const signer = await makeUser(`signer-${project.name}@datathon.test`, 'VERIFIED');
	await nameProfile(signer, 'Apunta Equip');
	await makeTeam(signer, challenges[0]);
}

// The VR mission open now, with hours to pick from, and the sign-up open.
await call('POST', '/api/collections/mission_settings/records', { mission: 'vr', active_override: 'active' }, staffToken);
const q = 15 * 60_000;
const start = Math.ceil((Date.now() + 40 * 60_000) / q) * q;
await call('POST', '/api/tickets/vr/slots/generate', {
	start: new Date(start).toISOString(), end: new Date(start + 4 * q).toISOString(), minutes: 15, capacity: 16
}, staffToken);
await call('POST', '/api/tickets/pitch/registration/switch', { manual: 'on', reason: 'Prova mòbil' }, staffToken);

writeFileSync(process.env.SEED_OUT, JSON.stringify({ staffToken, staffRecord }));
console.log('seeded a throwaway database');
