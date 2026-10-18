/**
 * Whether a form sent now joins the waitlist.
 *
 * The switch is the backend's (`REGISTRATION_WAITLIST`, see `waitlist.go`), so
 * flipping it is a restart rather than a rebuild of this static site, and the
 * server — which is what puts an application on the list — is the only one
 * deciding. This asks it once per page load and holds the answer.
 *
 * `waitlist` is `null` until the answer arrives: the landing and the form say
 * nothing about places rather than say the wrong thing first. A failed request
 * settles on `false`, the state the site was built to describe.
 */

import { browser } from '$app/environment';
import { REGISTRATION_OPEN } from '$lib/config/site';
import { pb } from '$lib/utils/pocketbase';

class RegistrationState {
	waitlist = $state<boolean | null>(null);
	#asked = false;

	/** Asks the server, once. Called by whatever is about to read the answer. */
	ask(): void {
		if (this.#asked || !browser || !REGISTRATION_OPEN) return;
		this.#asked = true;
		pb.send<{ waitlist: boolean }>('/api/registration', {})
			.then((state) => (this.waitlist = state.waitlist === true))
			.catch(() => (this.waitlist = false));
	}
}

export const registration = new RegistrationState();
