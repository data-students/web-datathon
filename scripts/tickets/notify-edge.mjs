// Edge cases for notifications. Usage: bun notify-edge.mjs <again|next>
//   again  the team now one-left is moved to the end and back: it reaches
//          one-left a second time and must not get a second email
//   next   a member of the team whose turn it is in jury 2 scans, making a new team one-left
const PB = process.env.PB_URL ?? 'http://127.0.0.1:8090';
const call = async (method, path, body, token) => {
	const r = await fetch(`${PB}${path}`, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
	return { status: r.status, json: await r.json().catch(() => null) };
};
const su = (await call('POST', '/api/collections/_superusers/auth-with-password', { identity: 'su@datathon.test', password: 'superprueba123' })).json.token;
const imp = async (c, id) => (await call('POST', `/api/collections/${c}/impersonate/${id}`, { duration: 600 }, su)).json.token;
const staff = await imp('admins', 'staffadmin00001');
const queue = async (jury) => (await call('GET', '/api/tickets/pitch/schedule', undefined, staff)).json.rows.filter((r) => r.jury === jury && r.status === 'pending').sort((a, b) => a.position - b.position);

if (process.argv[2] === 'again') {
	const q = await queue(1);
	const oneLeft = q[1];
	await call('POST', '/api/tickets/pitch/override', { action: 'move', team: oneLeft.team, jury: 1, position: 99, reason: 'test' }, staff);
	await call('POST', '/api/tickets/pitch/override', { action: 'move', team: oneLeft.team, jury: 1, position: oneLeft.position, reason: 'test' }, staff);
	console.log('moved away and back:', oneLeft.teamName);
}
if (process.argv[2] === 'next') {
	const q = await queue(2);
	// Any member's QR starts the turn: the team's leader will do.
	const leader = (await call('GET', `/api/collections/teams/records/${q[0].team}`, undefined, su)).json.leader;
	const member = await imp('users', leader);
	const qr = (await call('GET', '/api/attendance/qr-token', undefined, member)).json.token;
	const s = await call('POST', `/api/tickets/pitch/scan/${encodeURIComponent(qr)}`, { jury: 2 }, staff);
	console.log('jury 2 scan:', s.json.outcome, '| now one-left:', q[2]?.teamName);
}
