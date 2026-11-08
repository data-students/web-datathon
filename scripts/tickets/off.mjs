// With VR_ENABLED and PITCH_ENABLED off: no tickets route exists and the VR mission scans as before.
const PB = process.env.PB_URL ?? 'http://127.0.0.1:8090';
const call = async (method, path, body, token) => {
	const r = await fetch(`${PB}${path}`, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
	return { status: r.status, json: await r.json().catch(() => null) };
};
const su = (await call('POST', '/api/collections/_superusers/auth-with-password', { identity: 'su@datathon.test', password: 'superprueba123' })).json.token;
const imp = async (c, id) => (await call('POST', `/api/collections/${c}/impersonate/${id}`, { duration: 600 }, su)).json.token;
const staff = await imp('admins', 'staffadmin00001');
const user = await imp('users', 'user00000000219');
const me = (await call('GET', '/api/tickets/vr/me', undefined, user)).status;
const publish = (await call('POST', '/api/tickets/pitch/publish', {}, staff)).status;
console.log('GET /api/tickets/vr/me ->', me, '| POST /api/tickets/pitch/publish ->', publish);
await call('POST', '/api/collections/mission_settings/records', { mission: 'vr', active_override: 'active' }, staff);
const qr = (await call('GET', '/api/attendance/qr-token', undefined, user)).json.token;
const r = await call('POST', `/api/missions/scan/${encodeURIComponent(qr)}`, { mission: 'vr', mode: 'visit' }, staff);
console.log('VR visit without any ticket, tickets off ->', JSON.stringify(r.json));
const ok = me === 404 && publish === 404 && r.json?.outcome === 'recorded';
console.log(ok ? 'PASS  tickets off: no routes, VR scans as before' : 'FAIL  tickets off');
process.exit(ok ? 0 : 1);
