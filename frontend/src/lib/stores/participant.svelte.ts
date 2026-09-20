/**
 * The two records every participant screen needs, loaded once.
 *
 * The name in the greeting, the badge in the corner, the phase on the dashboard
 * and whether the Equip screen shows a team or four ways to get one are all read
 * off the same profile and the same team. Fetching them per route would mean
 * four round trips and four chances to disagree.
 *
 * The layout owns loading; pages read. `refresh` is for the screens that change
 * one of these — joining a team, sending the application — so the rest of the
 * portal notices without a reload.
 */

import { pb, refreshAuth } from '$lib/utils/pocketbase';
import { loadProfile } from '$lib/application';
import { loadTeam, type TeamView } from '$lib/participation';
import { phaseOf, type Phase } from '$lib/config/participant';
import type { ProfilesResponse, UsersResponse } from '$lib/utils/pocketbase-types';

class ParticipantState {
	profile = $state<ProfilesResponse | null>(null);
	team = $state<TeamView | null>(null);
	loading = $state(true);
	error = $state('');

	/**
	 * Set by the form the moment it sends the application, read once by the
	 * verification screen and cleared there.
	 *
	 * A route change is not a confirmation. Somebody who has just spent ten
	 * minutes on a form and pressed a button has to be told, in words, that it
	 * arrived — and "being verified" is the state afterwards, not the news.
	 */
	justSubmitted = $state(false);

	/** The id the current data belongs to, so a re-login cannot show stale rows. */
	#loadedFor: string | null = null;

	/**
	 * The signed-in record, mirrored into reactive state.
	 *
	 * `pb.authStore.record` is a plain property on an object Svelte knows
	 * nothing about, so reading it straight out of a getter put `status` — and
	 * with it `phase`, the greeting and every guard that reads them — outside
	 * the reactive graph. The screens only caught up on a reload: sending the
	 * application moved `users.status` to PENDING on the server and the
	 * dashboard went on drawing phase 01 until the page was refreshed by hand.
	 * The mirror below is fed by `authStore.onChange`, which fires for a sign-in,
	 * a sign-out and every `authRefresh`.
	 */
	#account = $state<UsersResponse | null>(readAccount());

	get user(): UsersResponse | null {
		return this.#account;
	}

	/** Called by the store's own `authStore.onChange` subscription. */
	syncAccount(): void {
		this.#account = readAccount();
	}

	get status(): string | undefined {
		return this.user?.status;
	}

	/**
	 * The comps greet people by first name. The form asks for a full name, so the
	 * first word is the closest true thing; the email local part covers a profile
	 * that has not been filled in yet.
	 */
	get firstName(): string {
		const full = this.profile?.name?.trim();
		if (full) return full.split(/\s+/)[0];
		return this.user?.email?.split('@')[0] ?? '';
	}

	get fullName(): string {
		return this.profile?.name?.trim() || this.firstName;
	}

	get phase(): Phase {
		return phaseOf({
			status: this.status,
			hasTeam: !!this.team,
			participation: this.profile?.participation
		});
	}

	async load(force = false): Promise<void> {
		const user = this.user;
		if (!user) {
			this.reset();
			return;
		}
		if (!force && this.#loadedFor === user.id) return;

		this.loading = true;
		this.error = '';
		try {
			const [profile, team] = await Promise.all([loadProfile(user.id), loadTeam(user.id)]);
			this.profile = profile;
			this.team = team;
			this.#loadedFor = user.id;
		} catch (cause) {
			this.error = cause instanceof Error ? cause.message : String(cause);
		} finally {
			this.loading = false;
		}
	}

	/**
	 * Re-read everything after something the participant did changed it.
	 *
	 * `users.status` is the spine of the whole portal and it does not live in
	 * the two collections below — it rides the auth record, which only a token
	 * refresh brings back from the server. Sending the application, joining a
	 * team and being verified by staff all move it, so a refresh that skipped it
	 * left every screen a phase behind.
	 */
	async refresh(): Promise<void> {
		// A failure here is not fatal: the profile and the team are still worth
		// re-reading, and the guard is what owns an expired session.
		await refreshAuth().catch(() => {});
		await this.load(true);
	}

	reset(): void {
		this.#account = null;
		this.profile = null;
		this.team = null;
		this.error = '';
		this.justSubmitted = false;
		this.loading = false;
		this.#loadedFor = null;
	}
}

/** The signed-in participant, or null when the record belongs to staff. */
function readAccount(): UsersResponse | null {
	const record = pb.authStore.record;
	return record?.collectionName === 'users' ? (record as unknown as UsersResponse) : null;
}

export const participant = new ParticipantState();

// A sign-out or an account switch must not leave the previous person's name on
// screen for the instant before the redirect lands.
pb.authStore.onChange(() => {
	if (!pb.authStore.record) {
		participant.reset();
		return;
	}
	participant.syncAccount();
});
