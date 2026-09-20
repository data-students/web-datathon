import PocketBase from 'pocketbase';
import { env } from '$env/dynamic/public';
import { goto } from '$app/navigation';
import { REGISTRATION_OPEN } from '$lib/config/site';
import type { TypedPocketBase, UsersResponse } from './pocketbase-types';

// This client runs in the browser, so the URL has to be reachable from the
// user's machine — not the docker-internal http://pocketbase:8090.
//
// It is only required while registration is open. A public-site-only build has
// no backend, and every route that would talk to one is closed, so the client is
// constructed and never asked for anything.
const baseUrl = env.PUBLIC_POCKETBASE_URL;

if (REGISTRATION_OPEN && !baseUrl) {
	throw new Error('PUBLIC_POCKETBASE_URL is not set: copy .env.example to .env');
}

export const pb = new PocketBase(baseUrl) as TypedPocketBase;
pb.autoCancellation(false);

// A dropped connection never rejects on its own, so without a deadline a page
// that is waiting on PocketBase sits on "Loading..." for ever and the user is
// told nothing. Uploads get longer: a CV over venue wifi is legitimately slow.
const REQUEST_TIMEOUT_MS = 20_000;
const UPLOAD_TIMEOUT_MS = 60_000;

pb.beforeSend = (url, options) => {
	options.signal ??= AbortSignal.timeout(
		options.body instanceof FormData ? UPLOAD_TIMEOUT_MS : REQUEST_TIMEOUT_MS
	);
	return { url, options };
};

// Helper to get current authenticated user with proper typing
export function getCurrentUser(): UsersResponse | null {
	if (!pb.authStore.isValid || !pb.authStore.record) {
		return null;
	}
	return pb.authStore.record as UsersResponse;
}

/**
 * Signs the visitor out and takes them where they asked to go.
 *
 * Leaving before clearing, not after, and that order is the whole point.
 * Clearing first notifies the auth stores synchronously, which invalidates the
 * mounted guard's `allowed()`; the guard then redirects to its own sign-in
 * route and wins the race, so somebody who chose "log out" from the portal
 * landed on /login — invited straight back into the account they had just
 * left. Navigating first unmounts the guarded layout, so there is no guard
 * alive to argue when the store empties.
 *
 * The clear is in a `finally` because a failed navigation must not leave
 * somebody signed in after they asked not to be.
 */
export async function logout(redirect = '/') {
	try {
		await goto(redirect, { replaceState: true });
	} finally {
		pb.authStore.clear();
	}
}

export async function refreshAuth() {
	const collection = pb.authStore.record?.collectionName;
	if (!collection) throw new Error('No auth collection');
	await pb.collection(collection).authRefresh();
}
