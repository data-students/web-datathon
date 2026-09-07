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

import { pb } from '$lib/utils/pocketbase';
import { loadProfile } from '$lib/application';
import { loadTeam, type TeamView } from '$lib/participation';
import { phaseOf, type Phase } from '$lib/config/participant';
import type { ProfilesResponse, UsersResponse } from '$lib/utils/pocketbase-types';

class ParticipantState {
	profile = $state<ProfilesResponse | null>(null);
	team = $state<TeamView | null>(null);
	loading = $state(true);
	error = $state('');

	/** The id the current data belongs to, so a re-login cannot show stale rows. */
	#loadedFor: string | null = null;

	get user(): UsersResponse | null {
		const record = pb.authStore.record;
		return record?.collectionName === 'users' ? (record as unknown as UsersResponse) : null;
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

	refresh(): Promise<void> {
		return this.load(true);
	}

	reset(): void {
		this.profile = null;
		this.team = null;
		this.error = '';
		this.loading = false;
		this.#loadedFor = null;
	}
}

export const participant = new ParticipantState();

// A sign-out or an account switch must not leave the previous person's name on
// screen for the instant before the redirect lands.
pb.authStore.onChange(() => {
	if (!pb.authStore.record) participant.reset();
});
