import { goto } from '$app/navigation';
import { pb, refreshAuth } from '$lib/utils/pocketbase';
import { REGISTRATION_OPEN } from '$lib/config/site';

export interface GuardOptions {
	/** Reactive predicate — read the auth stores inside it. */
	allowed: () => boolean;
	/** Where to send the visitor when `allowed` is false. */
	redirectTo: string;
	/**
	 * Re-validate the persisted token against the server before letting the
	 * visitor in. Only needed at the outermost guarded layout; nested guards
	 * run after it has already passed.
	 */
	verifySession?: boolean;
}

/**
 * Shared route guard for the (app), (app)/(verified) and admin layouts, which
 * previously carried three near-identical copies of this logic.
 *
 * `ready` stays false until access is settled, so a layout can withhold its
 * children instead of flashing protected content before the redirect lands.
 *
 * While registration is closed every guarded route sends the visitor home,
 * whoever they are: sign-in, portal and staff screens all need a backend, and a
 * public-site-only build does not have one.
 */
export function createGuard({ allowed, redirectTo, verifySession = false }: GuardOptions) {
	let ready = $state(false);

	$effect(() => {
		if (!REGISTRATION_OPEN) {
			goto('/', { replaceState: true });
			return;
		}

		if (!allowed()) {
			ready = false;
			goto(redirectTo, { replaceState: true });
			return;
		}

		if (!verifySession) {
			ready = true;
			return;
		}

		let cancelled = false;

		refreshAuth()
			.then(() => {
				if (!cancelled) ready = true;
			})
			.catch(() => {
				if (cancelled) return;
				pb.authStore.clear();
				goto(redirectTo, { replaceState: true });
			});

		return () => {
			cancelled = true;
		};
	});

	return {
		get ready() {
			return ready;
		}
	};
}
