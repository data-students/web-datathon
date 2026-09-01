/**
 * Everything the Equip screen does, kept out of the component.
 *
 * Four ways to take part, and they are mutually exclusive: lead a team, join
 * one with its code, enter alone, or ask to be placed. The exclusivity is
 * enforced in backend/extensions/participation.go — the functions here mirror
 * it only so the screen can disable what would fail.
 *
 * A note on what is visible: `users` and `profiles` are both readable only by
 * their owner and by staff, so a member cannot load their teammates. The team
 * record itself is readable, so the seat count is known and the names are not.
 * Nothing here works around that; the screen shows seats, not people.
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

/** Outstanding invitations for a team. Readable by its leader only. */
export async function loadInvites(teamId: string): Promise<TeamInvitesResponse[]> {
	return pb.collection('team_invites').getFullList<TeamInvitesResponse>({
		filter: pb.filter('team = {:team}', { team: teamId }),
		sort: 'created'
	});
}

/**
 * Splits what was typed into addresses and sends one invitation each. The
 * server caps the total against the team's remaining seats and mails the code,
 * so a rejection here is a rejection there.
 */
export function parseEmails(raw: string): string[] {
	return [
		...new Set(
			raw
				.split(/[,\s;]+/)
				.map((entry) => entry.trim().toLowerCase())
				.filter(Boolean)
		)
	];
}

export async function invite(teamId: string, email: string): Promise<void> {
	await pb.collection('team_invites').create({ team: teamId, email });
}

export async function revokeInvite(inviteId: string): Promise<void> {
	await pb.collection('team_invites').delete(inviteId);
}

/**
 * The two declarations that replace a team. `participation_name` is what a solo
 * entrant competes under; a random placement has no name to give yet, so the
 * field is cleared with it.
 */
export async function declareSolo(profileId: string, name: string): Promise<void> {
	await pb.collection('profiles').update(profileId, {
		participation: ProfilesParticipationOptions.SOLO,
		participation_name: name.trim()
	});
}

export async function declareRandom(profileId: string): Promise<void> {
	await pb.collection('profiles').update(profileId, {
		participation: ProfilesParticipationOptions.RANDOM,
		participation_name: ''
	});
}

/** Undo either declaration, which is what frees the person to join a team. */
export async function clearParticipation(profileId: string): Promise<void> {
	await pb.collection('profiles').update(profileId, {
		participation: '',
		participation_name: ''
	});
}
