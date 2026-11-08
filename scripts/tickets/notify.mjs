// Drives the presentations so notifications would fire. Usage: bun notify-t8.mjs <step>
//   setup   juries, draw, publish
//   advance a member of the first team of jury 1 scans; then a skip + requeue of the
//           next team (which must not send the one-left email twice)
const PB = process.env.PB_URL ?? 'http://127.0.0.1:8090';
const step = process.argv[2];
const call = async (method, path, body, token) => {
	const r = await fetch(`${PB}${path}`, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
	return { status: r.status, json: await r.json().catch(() => null) };
};
const su = (await call('POST', '/api/collections/_superusers/auth-with-password', { identity: 'su@datathon.test', password: 'superprueba123' })).json.token;
const imp = async (c, id) => (await call('POST', `/api/collections/${c}/impersonate/${id}`, { duration: 600 }, su)).json.token;
const staff = await imp('admins', 'staffadmin00001');

if (step === 'setup') {
	await call('POST', '/api/tickets/pitch/juries', { reason: 'setup', juries: [
		{ number: 1, label: 'Jurat 1', room: 'A1', challenges: ['chal00000000001'] },
		{ number: 2, label: 'Jurat 2', room: 'A2', challenges: ['chal00000000002', 'chal00000000003'] }
	] }, staff);
	const g = await call('POST', '/api/tickets/pitch/generate', { startAt: new Date(Date.now() + 30 * 60_000).toISOString(), minutesPerTeam: 8 }, staff);
	const p = await call('POST', '/api/tickets/pitch/publish', {}, staff);
	console.log('teams scheduled:', g.json.rows.length, '| publish:', p.status);
}

if (step === 'advance') {
	const rows = (await call('GET', '/api/tickets/pitch/schedule', undefined, staff)).json.rows.filter((r) => r.jury === 1).sort((a, b) => a.position - b.position);
	// Any member's QR starts the turn: the team's leader will do.
	const leader = (await call('GET', `/api/collections/teams/records/${rows[0].team}`, undefined, su)).json.leader;
	const member = await imp('users', leader);
	const qr = (await call('GET', '/api/attendance/qr-token', undefined, member)).json.token;
	const s = await call('POST', `/api/tickets/pitch/scan/${encodeURIComponent(qr)}`, { jury: 1 }, staff);
	console.log('scan first of jury 1:', s.json.outcome, '| team now one-left:', rows[2].teamName);
	// The team with one left is skipped and put back: it reaches one-left again
	// later, but must not get a second email.
	await call('POST', '/api/tickets/pitch/override', { action: 'skip', team: rows[1].team, reason: 'test' }, staff);
	await call('POST', '/api/tickets/pitch/override', { action: 'requeue', team: rows[1].team, reason: 'test' }, staff);
	console.log('skip + requeue of', rows[1].teamName, 'done');
}
