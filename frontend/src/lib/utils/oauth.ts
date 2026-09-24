import type { RecordAuthResponse } from 'pocketbase';
import { pb } from './pocketbase';
import type { UsersResponse } from './pocketbase-types';

/**
 * OAuth2 sign-in through a popup, that notices when the popup is closed.
 *
 * The SDK's `authWithOAuth2()` waits for the provider's answer over realtime
 * and never looks at its popup. Close the window halfway through and the
 * promise stays pending for ever: the buttons stay disabled and the only way
 * out is reloading the page. This is the same flow — `@oauth2` realtime
 * subscription, the provider's URL with the realtime client id as `state`,
 * then `authWithOAuth2Code()` — with a watch on the window.
 *
 * A closed popup is not by itself a cancellation. PocketBase's redirect page
 * closes the window on success, a moment after it has sent the code, so a
 * closed window gets `SETTLE_MS` for that code to arrive before the attempt is
 * given up. Once the code is in, closing no longer matters.
 */

/** How often a pending sign-in checks its window. */
const POLL_MS = 500;

/** How long a closed window's code has to arrive before the attempt is over. */
const SETTLE_MS = 2_000;

export class PopupClosedError extends Error {
	constructor() {
		super('The sign-in window was closed before it finished');
		this.name = 'PopupClosedError';
	}
}

/** The same centred window the SDK opens, so nothing about the look changes. */
function openPopup(): Window | null {
	const width = Math.min(1024, window.innerWidth);
	const height = Math.min(768, window.innerHeight);
	const left = window.innerWidth / 2 - width / 2;
	const top = window.innerHeight / 2 - height / 2;
	return window.open(
		'',
		'oauth2_popup',
		`width=${width},height=${height},top=${top},left=${left},resizable,menubar=no`
	);
}

export function signInWithProvider(provider: string): Promise<RecordAuthResponse<UsersResponse>> {
	// Opened before anything is awaited: a browser only allows a popup inside
	// the click that asked for it, and a single await is enough to lose that.
	const popup = openPopup();
	if (!popup) return Promise.reject(new Error('The browser blocked the sign-in window'));
	return authenticate(provider, popup).finally(() => popup.close());
}

async function authenticate(
	provider: string,
	popup: Window
): Promise<RecordAuthResponse<UsersResponse>> {
	const users = pb.collection('users');
	const methods = await users.listAuthMethods();
	const info = methods.oauth2.providers.find((entry) => entry.name === provider);
	if (!info) throw new Error(`Unknown OAuth2 provider "${provider}"`);

	const redirectURL = pb.buildURL('/api/oauth2-redirect');

	let settle!: { resolve: (code: string) => void; reject: (cause: Error) => void };
	const code = new Promise<string>((resolve, reject) => (settle = { resolve, reject }));

	const unsubscribe = await pb.realtime.subscribe(
		'@oauth2',
		(message: { state?: string; code?: string; error?: string }) => {
			if (message.state !== pb.realtime.clientId) {
				settle.reject(new Error("State parameters don't match"));
			} else if (message.error || !message.code) {
				settle.reject(new Error(`OAuth2 redirect error: ${message.error || 'missing code'}`));
			} else {
				settle.resolve(message.code);
			}
		}
	);

	const watch = setInterval(() => {
		if (!popup.closed) return;
		clearInterval(watch);
		// A no-op if the code has already arrived: a settled promise stays settled.
		setTimeout(() => settle.reject(new PopupClosedError()), SETTLE_MS);
	}, POLL_MS);

	try {
		const url = new URL(info.authURL + redirectURL);
		url.searchParams.set('state', pb.realtime.clientId);
		popup.location.href = url.toString();

		return await users.authWithOAuth2Code<UsersResponse>(
			info.name,
			await code,
			info.codeVerifier,
			redirectURL
		);
	} finally {
		clearInterval(watch);
		await unsubscribe();
	}
}
