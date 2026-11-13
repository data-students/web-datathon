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
	/**
	 * Why reviewers voted as they did, where they said. Notes are not signed:
	 * staff read the reasons, not who gave them, as with the counts.
	 */
	notes: VoteNote[];
}

/** One reviewer's reason for their vote. */
export interface VoteNote {
	vote: Vote;
	text: string;
	/** Written by the reviewer looking at the screen. */
	mine: boolean;
}

/** A tally with nobody's vote in it. A function, so no two share a notes list. */
export const noVotes = (): Tally => ({ for: 0, against: 0, mine: null, notes: [] });

/** This reviewer's own note on an application, or an empty string. */
export const myNote = (tally: Tally): string => tally.notes.find((note) => note.mine)?.text ?? '';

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
	/** ISO time of their door scan (`attendance`), or null if they never checked in. */
	attendedAt: string | null;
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

/** The two piles a dispatch can send, one at a time. */
export type Pile = UsersStatusOptions.ACCEPTED | UsersStatusOptions.DECLINED;

/**
 * Votes on both sides of an unsent application. `poolFor` in `status.go` keeps
 * such an application PENDING, so no dispatch can send it; this only tells the
 * screens why it is still waiting when somebody has plainly looked at it.
 */
export const isSplit = (person: Person): boolean =>
	person.user.status === UsersStatusOptions.PENDING &&
	person.votes.for > 0 &&
	person.votes.against > 0;

/** A split vote, read as a status of its own on the staff screens. */
export const AMBIGUOUS = 'AMBIGUOUS';

/**
 * Where somebody stands as staff read it: their status, except that a split
 * vote reads as AMBIGUOUS rather than as untouched.
 */
export const standingOf = (person: Person): string =>
	isSplit(person) ? AMBIGUOUS : person.user.status;

/**
 * Which way a standing points. A parked decision and a sent one share a side,
 * because a newcomer turned down by a team that is already in is the same
 * problem whether or not the team's mail has gone out.
 */
const SIDE: Record<string, string> = {
	[UsersStatusOptions.ACCEPTED]: 'in',
	[UsersStatusOptions.VERIFIED]: 'in',
	[UsersStatusOptions.DECLINED]: 'out',
	[UsersStatusOptions.REJECTED]: 'out',
	[AMBIGUOUS]: 'split',
	[UsersStatusOptions.PENDING]: 'waiting',
	[UsersStatusOptions.WAITLIST]: 'waitlist',
	[UsersStatusOptions.WITHDRAWN]: 'out',
	[UsersStatusOptions.DRAFT]: 'draft'
};

/** Teammates who do not stand where `person` does, grouped by their standing. */
export interface Discord {
	standing: string;
	names: string[];
}

/**
 * How `person`'s team disagrees with them, if it does. Empty when the whole
 * team points the same way, or when there is no team. Leader first, as the
 * team is listed everywhere else.
 */
export function teamDiscord(person: Person, byId: Map<string, Person>): Discord[] {
	if (!person.team) return [];
	const mine = SIDE[standingOf(person)];
	const groups = new Map<string, string[]>();
	for (const mate of teammatesOf(person.team, byId)) {
		if (mate.user.id === person.user.id) continue;
		const standing = standingOf(mate);
		if (SIDE[standing] === mine) continue;
		groups.set(standing, [...(groups.get(standing) ?? []), firstName(mate)]);
	}
	return [...groups].map(([standing, names]) => ({ standing, names }));
}

/** Whole years old on `date`, from a PocketBase birthdate. */
export function ageOn(birthdate: string, date: Date): number {
	const born = parseDate(birthdate);
	const years = date.getFullYear() - born.getFullYear();
	const hadBirthday =
		date.getMonth() > born.getMonth() ||
		(date.getMonth() === born.getMonth() && date.getDate() >= born.getDate());
	return hadBirthday ? years : years - 1;
}

/**
 * Somebody on a team who will not be at the event with it: turned down, gone, or
 * never sent the form. They keep their seat until the leader removes them.
 */
export const holdsNoPlace = (person: Person): boolean => {
	const standing = standingOf(person);
	return SIDE[standing] === 'out' || SIDE[standing] === 'draft';
};

/** What a person is called on a staff screen, falling back to their address. */
export const nameOf = (person: Person): string => person.profile?.name || person.user.email;

const firstName = (person: Person): string => nameOf(person).split(/[\s@]/)[0];

/**
 * The order teammates are worked in: back to back, each team where its first
 * submission falls, the leader first. Reading a team together is how staff
 * avoid accepting half of it without noticing.
 */
export function byTeam(people: Person[]): Person[] {
	const key = (person: Person) => person.team?.id ?? person.user.id;
	const position = (person: Person) => {
		const order = person.team ? [person.team.leader, ...(person.team.team_members ?? [])] : [];
		return order.indexOf(person.user.id);
	};
	const earliest = new Map<string, string>();
	for (const person of people) {
		const at = person.user.submitted_at || person.user.created;
		const k = key(person);
		if (!earliest.has(k) || at < earliest.get(k)!) earliest.set(k, at);
	}
	return [...people].sort(
		(a, b) =>
			earliest.get(key(a))!.localeCompare(earliest.get(key(b))!) ||
			key(a).localeCompare(key(b)) ||
			position(a) - position(b)
	);
}

/**
 * The reviewer's queue as the screen works it: every team back to back, then
 * everybody without one, oldest first. It holds what still waits on this
 * reviewer's vote, plus whoever they voted on during this visit (`kept`), so
 * stepping back to change a vote never loses the person who was just decided.
 */
export function reviewQueue(people: Person[], kept: ReadonlySet<string>): Person[] {
	const mine = people.filter(
		(person) => isUnsent(person.user.status) && (!person.votes.mine || kept.has(person.user.id))
	);
	return [
		...byTeam(mine.filter((person) => person.team)),
		...mine.filter((person) => !person.team).sort(bySubmission)
	];
}
