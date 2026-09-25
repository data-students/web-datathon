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

import type { ProfilesResponse, TeamsResponse, UsersResponse } from '$lib/utils/pocketbase-types';
import { ReviewVotesVoteOptions, UsersStatusOptions } from '$lib/utils/pocketbase-types';

export type Vote = ReviewVotesVoteOptions;
export const Vote = ReviewVotesVoteOptions;

/**
 * The votes cast on one application: how many each way, and which way the
 * reviewer looking at the screen voted, if they have.
 *
 * Which pool that puts the application in is *not* derived here. The server
 * decides it (`poolFor` in `status.go`) and writes it to `users.status`, and
 * the screens read the status — so the rule has one home.
 */
export interface Tally {
	for: number;
	against: number;
	mine: Vote | null;
}

export const noVotes: Tally = { for: 0, against: 0, mine: null };

/**
 * One applicant, as every staff screen holds them: the account that carries the
 * status and the submission time, the profile that carries everything else,
 * and the votes. A participant without a profile is possible — the hook creates
 * one at signup, but a failure there must not drop them out of the register.
 */
export interface Person {
	user: UsersResponse;
	profile: ProfilesResponse | null;
	votes: Tally;
	/** The team they lead or belong to. Teams form before verification. */
	team: TeamsResponse | null;
}

/** Everyone on `team`, leader first, as the people the staff screens hold. */
export const teammatesOf = (team: TeamsResponse, byId: Map<string, Person>): Person[] =>
	[team.leader, ...(team.team_members ?? [])]
		.map((id) => byId.get(id))
		.filter((person): person is Person => !!person);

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

/**
 * What a reviewer's queue serves: every unsent application they have not voted
 * on, whether or not somebody else already has. Being in a pool does not take
 * an application out of anybody's queue — each reviewer sees everyone once.
 */
export const awaitsMyVote = (person: Person): boolean =>
	isUnsent(person.user.status) && !person.votes.mine;

/** Oldest submission first, which is the order the queue is worked in. */
export const bySubmission = (a: Person, b: Person): number =>
	(a.user.submitted_at || a.user.created).localeCompare(b.user.submitted_at || b.user.created);

/**
 * A PocketBase datetime as a `Date`. They arrive as `2026-09-19 09:12:00.000Z`,
 * with a space where ISO puts a `T`, and not every engine parses that form.
 */
export const parseDate = (value: string): Date => new Date(value.replace(' ', 'T'));

const submittedFormat = new Intl.DateTimeFormat('en-GB', {
	day: 'numeric',
	month: 'short',
	hour: '2-digit',
	minute: '2-digit'
});

/** When somebody sent their application, or nothing if they have not. */
export const submittedOn = (user: UsersResponse): string =>
	user.submitted_at ? submittedFormat.format(parseDate(user.submitted_at)) : '';

/** Decided, waiting for the send. */
export const isParked = (status: string): boolean => status in DISPATCHES_TO;

/**
 * How many rows a staff list shows before it folds the rest behind "Show N
 * more". Every list folds at the same count, so the screens read alike.
 */
export const LIST_PREVIEW = 10;

/** The rows a list shows: the first `LIST_PREVIEW`, or all once expanded. */
export const previewOf = <T>(rows: readonly T[], expanded: boolean): readonly T[] =>
	expanded ? rows : rows.slice(0, LIST_PREVIEW);
