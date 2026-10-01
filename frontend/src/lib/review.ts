/**
 * Loading and voting for the staff screens. The shapes and the predicates
 * live in `$lib/config/review.ts`; this is the part that talks to the server.
 */

import { pb } from '$lib/utils/pocketbase';
import type {
	ProfilesResponse,
	ReviewVotesResponse,
	TeamsResponse,
	UsersResponse,
	UsersStatusOptions
} from '$lib/utils/pocketbase-types';
import { noVotes, Vote, type Person, type Pile, type Tally } from '$lib/config/review';

/**
 * Everyone who signed up, with their profile, the votes on them and the team
 * they are in — and the teams themselves, which the overview lists.
 *
 * Teams form before anybody is verified, so a reviewer reading one application
 * needs to see who it came with; loading them here means every staff screen
 * has that without a second request.
 */
export async function loadPeople(): Promise<{ people: Person[]; teams: TeamsResponse[] }> {
	const me = pb.authStore.record?.id;
	const [users, profiles, votes, teams] = await Promise.all([
		pb.collection('users').getFullList<UsersResponse>({ sort: 'created' }),
		pb.collection('profiles').getFullList<ProfilesResponse>(),
		pb.collection('review_votes').getFullList<ReviewVotesResponse>(),
		pb.collection('teams').getFullList<TeamsResponse>({ sort: 'name' })
	]);

	const teamOf = new Map<string, TeamsResponse>();
	for (const team of teams) {
		for (const id of [team.leader, ...(team.team_members ?? [])]) teamOf.set(id, team);
	}

	const byUid = new Map(profiles.map((profile) => [profile.uid, profile]));
	const tallies = new Map<string, Tally>();
	for (const vote of votes) {
		const tally = tallies.get(vote.applicant) ?? { ...noVotes };
		if (vote.vote === Vote.FOR) tally.for++;
		else tally.against++;
		if (vote.reviewer === me) tally.mine = vote.vote;
		tallies.set(vote.applicant, tally);
	}

	const people = users.map((user) => ({
		user,
		profile: byUid.get(user.id) ?? null,
		votes: tallies.get(user.id) ?? noVotes,
		team: teamOf.get(user.id) ?? null
	}));
	return { people, teams };
}

interface VoteResult {
	id: string;
	status: UsersStatusOptions;
	for: number;
	against: number;
	vote: Vote | '';
}

/**
 * Casts, changes or (with `null`) takes back the signed-in reviewer's vote,
 * and returns the person as the server now has them. The pool they land in
 * comes back from the server rather than being guessed here.
 */
export async function castVote(person: Person, vote: Vote | null): Promise<Person> {
	const result = await pb.send<VoteResult>(`/api/applications/${person.user.id}/vote`, {
		method: 'POST',
		body: { vote: vote ?? '' }
	});
	return {
		...person,
		user: { ...person.user, status: result.status },
		votes: { for: result.for, against: result.against, mine: result.vote || null }
	};
}

/**
 * Sends one pile of parked decisions and mails everybody in it. The server
 * sends the whole pile as it stands, not a selection, and refuses anything
 * but the accepted or the declined pile.
 */
export const dispatchPile = (pile: Pile) =>
	pb.send<{ sent: number; failed: number }>('/api/applications/dispatch', {
		method: 'POST',
		body: { pile }
	});
