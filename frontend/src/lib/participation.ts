/**
 * Everything the Equip screen does, kept out of the component.
 *
 * Four ways to take part, and they are mutually exclusive: lead a team, join
 * one with its code, enter alone, or ask to be placed. The exclusivity is
 * enforced in backend/extensions/participation.go — the functions here mirror
 * it only so the screen can disable what would fail.
 *
 * A note on what is visible: `users` and `profiles` are both readable only by
 * their owner and by staff, so a member cannot load their teammates from the
 * collections. `GET /api/teams/mine/members` is the narrow way round that — the
 * server resolves the caller's own team and answers with a name and a photo per
 * member, and with nothing else. The read rules stay shut; see registerRosterAPI
 * in backend/extensions/participation.go.
 */

import { pb } from '$lib/utils/pocketbase';
import { MAX_TEAM_SIZE, normaliseCode } from '$lib/config/teams';
import { ProfilesParticipationOptions } from '$lib/utils/pocketbase-types';
import type { TeamsResponse, TeamInvitesResponse } from '$lib/utils/pocketbase-types';

export interface TeamView {
	record: TeamsResponse;
	/** Members including the leader. */
	size: number;
	isLeader: boolean;
	isFull: boolean;
}

/** The team this user leads or belongs to, or null. */
export async function loadTeam(userId: string): Promise<TeamView | null> {
	const matches = await pb.collection('teams').getFullList<TeamsResponse>({
		filter: pb.filter('leader = {:id} || team_members ~ {:id}', { id: userId })
	});

	const record = matches[0];
	if (!record) return null;

	const size = (record.team_members?.length ?? 0) + 1;
	return {
		record,
		size,
		isLeader: record.leader === userId,
		isFull: size >= MAX_TEAM_SIZE
	};
}

/**
 * `code` is left out on purpose: the column autogenerates it and is unique, so
 * letting the client propose one would only invite collisions.
 */
export async function createTeam(userId: string, name: string): Promise<void> {
	await pb.collection('teams').create({ name: name.trim(), leader: userId });
}

/** Only the leader may rename; `checkTeamEdit` in `extensions/hooks.go` holds that. */
export async function renameTeam(view: TeamView, name: string): Promise<void> {
	await pb.collection('teams').update(view.record.id, { name: name.trim() });
}

export class JoinError extends Error {}

/**
 * Joining goes through its own endpoint, not a PATCH on `teams`.
 *
 * `teams.updateRule` is scoped to the leader and existing members, which is
 * right for editing a team but leaves a newcomer no way in — a collection rule
 * cannot tell "joining with a valid code" apart from "editing someone else's
 * team". `POST /api/teams/join/{code}` is that narrow route, and it re-applies
 * the membership, participation and capacity rules server-side.
 */
export async function joinTeam(rawCode: string): Promise<void> {
	const code = normaliseCode(rawCode);

	try {
		await pb.send(`/api/teams/join/${encodeURIComponent(code)}`, { method: 'POST' });
	} catch (cause) {
		const status = (cause as { status?: number })?.status;
		const message = String((cause as { message?: string })?.message ?? '');

		if (status === 404) throw new JoinError('not-found');
		if (/already in a team/i.test(message)) throw new JoinError('already-member');
		if (/full/i.test(message)) throw new JoinError('full');
		throw cause;
	}
}

/**
 * A leader deletes the team; a member steps out of it. Deleting cascades to the
 * invitations, which is why they are not removed here.
 */
export async function leaveTeam(view: TeamView, userId: string): Promise<void> {
	if (view.isLeader) {
		await pb.collection('teams').delete(view.record.id);
		return;
	}
	await pb.collection('teams').update(view.record.id, {
		team_members: (view.record.team_members ?? []).filter((id) => id !== userId)
	});
}

/**
 * The leader drops somebody from the team.
 *
 * The same write a member makes to leave, from the other side: `checkTeamEdit`
 * in `extensions/hooks.go` lets the leader change `team_members` freely and
 * refuses everyone else anything but their own removal, so the rule this
 * depends on is the server's.
 */
export async function removeMember(view: TeamView, userId: string): Promise<void> {
	await pb.collection('teams').update(view.record.id, {
		team_members: (view.record.team_members ?? []).filter((id) => id !== userId)
	});
}

/**
 * Entering without a team.
 *
 * It once meant competing alone under `participation_name`, beside a separate
 * "place me at random" mode. The organisers run no assignment, so the two said
 * the same thing about the same person: somebody without a team is paired with
 * others looking for one. One mode, and no name to ask for.
 */
export async function declareSolo(profileId: string): Promise<void> {
	await pb.collection('profiles').update(profileId, {
		participation: ProfilesParticipationOptions.SOLO,
		participation_name: ''
	});
}

/** Undo that declaration, which is what frees the person to join a team. */
export async function clearParticipation(profileId: string): Promise<void> {
	await pb.collection('profiles').update(profileId, {
		participation: '',
		participation_name: ''
	});
}

export interface TeamMember {
	id: string;
	/** The profile the name and the photo came from; the photo URL needs it. */
	profileId: string;
	/** Empty for someone who joined with the code before filling in the form. */
	name: string;
	photo: string;
	isLeader: boolean;
	isYou: boolean;
	/**
	 * Whether they have a place. A decision staff have made but not sent reads
	 * as `pending`, so a team never learns it before the person does.
	 */
	state: MemberState;
}

export type MemberState = 'verified' | 'pending' | 'rejected';

/**
 * The people on this user's team, the caller included.
 *
 * There is no team id to pass because there is no team to ask for but your own:
 * the server reads it off the authentication. A 404 means the caller is in no
 * team, which the screen already knows before it asks.
 */
export async function loadTeamRoster(): Promise<TeamMember[]> {
	const body = await pb.send<{ members?: TeamMember[] }>('/api/teams/mine/members', {
		method: 'GET'
	});
	return body.members ?? [];
}

/**
 * `profiles.photo` is an unprotected file field, so the SDK builds the URL from
 * the record id and the filename with no access token — the same call the
 * profile form makes for the owner's own photo.
 *
 * The thumb is not cosmetic: `photo` has no `maxSize`, so without it a facepile
 * of four downloads four full-resolution uploads to fill four 44px circles.
 */
export function memberPhotoUrl(member: TeamMember): string {
	if (!member.profileId || !member.photo) return '';
	return pb.files.getURL({ id: member.profileId, collectionName: 'profiles' }, member.photo, {
		thumb: '160x160'
	});
}

/**
 * First and last initial, for the avatar of a member with no photo. Empty for a
 * member with no name yet, which the caller renders as an unnamed seat.
 */
export function initialsOf(name: string): string {
	const words = name.trim().split(/\s+/).filter(Boolean);
	if (!words.length) return '';
	const last = words.length > 1 ? words[words.length - 1][0] : '';
	return (words[0][0] + last).toUpperCase();
}
