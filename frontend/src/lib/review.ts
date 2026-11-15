/**
 * Loading and voting for the staff screens. The shapes and the predicates
 * live in `$lib/config/review.ts`; this is the part that talks to the server.
 */

import { pb } from '$lib/utils/pocketbase';
import type {
	AttendanceResponse,
	ChallengesResponse,
	PitchRegistrationsResponse,
	ProfilesResponse,
	ReviewVotesResponse,
	TeamsResponse,
	UsersResponse,
	UsersStatusOptions
} from '$lib/utils/pocketbase-types';
import { noVotes, Vote, type Person, type Tally } from '$lib/config/review';

/**
 * A vote row with its note. `note` arrives with the 1790001100 migration;
 * `pocketbase-types.ts` picks it up on the next `bun run typegen`, after which
 * this intersection only restates what the generated type says.
 */
type VoteRow = ReviewVotesResponse & { note?: string };

/**
 * Everyone who signed up, with their profile, the votes on them and the team
 * they are in — and the teams themselves, which the overview lists.
 *
 * Teams form before anybody is verified, so a reviewer reading one application
 * needs to see who it came with; loading them here means every staff screen
 * has that without a second request.
 */
export async function loadPeople(): Promise<{
	people: Person[];
	teams: TeamsResponse[];
	challengeName: Map<string, string>;
	sideChallengeByTeam: Map<string, string[]>;
	evaluationNameByTeam: Map<string, string>;
	repoUrlByTeam: Map<string, string>;
	registeredTeamIds: Set<string>;
}> {
	const me = pb.authStore.record?.id;
	const [users, profiles, votes, teams, attendance, challenges, registrations] = await Promise.all([
		pb.collection('users').getFullList<UsersResponse>({ sort: 'created' }),
		pb.collection('profiles').getFullList<ProfilesResponse>(),
		pb.collection('review_votes').getFullList<VoteRow>(),
		pb.collection('teams').getFullList<TeamsResponse>({ sort: 'name' }),
		pb.collection('attendance').getFullList<AttendanceResponse>(),
		pb.collection('challenges').getFullList<ChallengesResponse>(),
		pb.collection('pitch_registrations').getFullList<PitchRegistrationsResponse>()
	]);

	const attendedAt = new Map(attendance.map((row) => [row.uid, row.created]));
	const challengeName = new Map(challenges.map((challenge) => [challenge.id, challenge.name]));
	// Empty until a team signs up to present and picks one, zero, one or two —
	// stored joined with "--" (extensions/tickets_registration.go's splitSides).
	const sideChallengeByTeam = new Map(
		registrations
			.filter((r) => r.side_challenge)
			.map((r) => [r.team, r.side_challenge.split('--')])
	);
	// The exact repo/team name to grade: UPC Sostenible or Tinybird as the
	// team's main challenge, or Tinybird among its side challenges.
	const evaluationNameByTeam = new Map(
		registrations.filter((r) => r.evaluation_team_name).map((r) => [r.team, r.evaluation_team_name])
	);
	// The team's public repo, under "Submissions".
	const repoUrlByTeam = new Map(
		registrations.filter((r) => r.repo_url).map((r) => [r.team, r.repo_url])
	);
	// Every team with a row here asked for the ticket at all — "completed the
	// form", whether or not it answered every optional question on it.
	const registeredTeamIds = new Set(registrations.map((r) => r.team));

	const teamOf = new Map<string, TeamsResponse>();
	for (const team of teams) {
		for (const id of [team.leader, ...(team.team_members ?? [])]) teamOf.set(id, team);
	}

	const byUid = new Map(profiles.map((profile) => [profile.uid, profile]));
	const tallies = new Map<string, Tally>();
	for (const vote of votes) {
		const tally = tallies.get(vote.applicant) ?? noVotes();
		if (vote.vote === Vote.FOR) tally.for++;
		else tally.against++;
		if (vote.reviewer === me) tally.mine = vote.vote;
		if (vote.note)
			tally.notes.push({ vote: vote.vote, text: vote.note, mine: vote.reviewer === me });
		tallies.set(vote.applicant, tally);
	}

	const people = users.map((user) => ({
		user,
		profile: byUid.get(user.id) ?? null,
		votes: tallies.get(user.id) ?? noVotes(),
		team: teamOf.get(user.id) ?? null,
		attendedAt: attendedAt.get(user.id) ?? null
	}));
	return {
		people,
		teams,
		challengeName,
		sideChallengeByTeam,
		evaluationNameByTeam,
		repoUrlByTeam,
		registeredTeamIds
	};
}

/**
 * Moves one application off the waitlist and into the review queue, once a
 * place has freed up. Returns the status the server gave it.
 */
export async function admitFromWaitlist(person: Person): Promise<Person> {
	const { status } = await pb.send<{ status: UsersStatusOptions }>(
		`/api/applications/${person.user.id}/admit`,
		{ method: 'POST' }
	);
	return { ...person, user: { ...person.user, status } };
}

/**
 * Records that somebody gave up their place, for a person who wrote in. The
 * server also takes them off their team and tells whoever needs telling.
 */
export const withdrawOnBehalf = (person: Person) =>
	pb.send<{ status: UsersStatusOptions }>(`/api/applications/${person.user.id}/withdraw`, {
		method: 'POST'
	});

interface VoteResult {
	id: string;
	status: UsersStatusOptions;
	for: number;
	against: number;
	vote: Vote | '';
	note: string;
}

/**
 * Casts, changes or (with `null`) takes back the signed-in reviewer's vote,
 * and returns the person as the server now has them. The pool they land in
 * comes back from the server rather than being guessed here.
 *
 * `note` is the reviewer's reason. Left out, the note already on the vote
 * stays; taking the vote back takes the note with it.
 */
export async function castVote(person: Person, vote: Vote | null, note?: string): Promise<Person> {
	const result = await pb.send<VoteResult>(`/api/applications/${person.user.id}/vote`, {
		method: 'POST',
		body: note === undefined ? { vote: vote ?? '' } : { vote: vote ?? '', note }
	});
	const others = person.votes.notes.filter((n) => !n.mine);
	const mine =
		result.vote && result.note ? [{ vote: result.vote, text: result.note, mine: true }] : [];
	return {
		...person,
		user: { ...person.user, status: result.status },
		votes: {
			for: result.for,
			against: result.against,
			mine: result.vote || null,
			notes: [...others, ...mine]
		}
	};
}
