/**
 * The decision pool, as the staff screens read it.
 *
 * Mirrors `backend/extensions/status.go`, which is the authority. Staff work
 * through applications over weeks and everybody has to hear on the same day, so
 * a decision parks in ACCEPTED or DECLINED and nothing leaves until the batch
 * is dispatched. Until then a decision is free to change, which is the property
 * the whole screen is built around: no confirmation dialogs, no irreversible
 * button, just a pool you curate and one send at the end.
 */

import type { ProfilesResponse, UsersResponse } from '$lib/utils/pocketbase-types';
import { UsersStatusOptions } from '$lib/utils/pocketbase-types';

/**
 * One applicant, as every staff screen holds them: the account that carries the
 * status and the profile that carries everything else. A participant without a
 * profile is possible — the hook creates one at signup, but a failure there
 * must not drop them out of the register.
 */
export interface Person {
	user: UsersResponse;
	profile: ProfilesResponse | null;
}

/** What a parked decision becomes when the batch goes out. */
export const DISPATCHES_TO: Record<string, UsersStatusOptions> = {
	[UsersStatusOptions.ACCEPTED]: UsersStatusOptions.VERIFIED,
	[UsersStatusOptions.DECLINED]: UsersStatusOptions.REJECTED
};

/** Submitted, and nothing sent back yet: the work the review screen owns. */
export const isUnsent = (status: string): boolean =>
	status === UsersStatusOptions.PENDING ||
	status === UsersStatusOptions.ACCEPTED ||
	status === UsersStatusOptions.DECLINED;

/** Submitted and not yet decided either way: what the queue serves. */
export const isUndecided = (status: string): boolean => status === UsersStatusOptions.PENDING;

/** Decided, waiting for the send. */
export const isParked = (status: string): boolean => status in DISPATCHES_TO;
