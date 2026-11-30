// Login: the sign-in page's provider list, the OAuth2 exchange (against the
// local mock of Google, never the real one) and the session check that follows.
import { accounts, call, common, ramp, summarize, thresholds, think, userIndex } from './lib/common.js';

const ENDPOINTS = ['GET auth-methods', 'POST auth-with-oauth2', 'POST auth-refresh'];
export const options = { ...common, scenarios: { login: ramp() }, thresholds: thresholds(['read', 'auth'], ENDPOINTS) };
export const setup = () => accounts();

export default function () {
	const i = userIndex();
	call('GET auth-methods', 'read', 'GET', '/api/collections/users/auth-methods');
	const res = call('POST auth-with-oauth2', 'auth', 'POST', '/api/collections/users/auth-with-oauth2', {
		provider: 'google',
		code: `user-${i}`,
		codeVerifier: 'simulacre',
		redirectURL: 'http://127.0.0.1/api/oauth2-redirect'
	});
	if (res.status === 200) call('POST auth-refresh', 'read', 'POST', '/api/collections/users/auth-refresh', undefined, res.json('token'));
	think();
}
export const handleSummary = summarize('01-login');
