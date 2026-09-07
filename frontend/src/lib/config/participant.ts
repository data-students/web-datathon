/**
 * The participant's journey, as one ordered list.
 *
 * The dashboard comps show a numbered phase, a progress bar and a pair of
 * buttons that all say the same thing in three ways. Deriving them from one
 * array means they cannot disagree: the number is the index, the bar is the
 * index over the length, and the actions are the phase's own.
 *
 * A phase is *reached*, never chosen. `phaseOf` reads the two facts that decide
 * it — `users.status` and how the person is taking part — plus the calendar.
 */

import { EVENT } from '$lib/config/site';
import { UsersStatusOptions, ProfilesParticipationOptions } from '$lib/utils/pocketbase-types';

export const PHASES = ['PROFILE', 'REVIEW', 'TEAM', 'WAIT', 'COMPETE'] as const;
export type Phase = (typeof PHASES)[number];

/** 1-based, the way the comp prints it: 01 … 05. */
export const phaseNumber = (phase: Phase) => PHASES.indexOf(phase) + 1;

/** How much of the bar is filled. The first phase is already an achievement. */
export const phaseProgress = (phase: Phase) => phaseNumber(phase) / PHASES.length;

/**
 * The first moment of the event, in the browser's own zone.
 *
 * The competition phase is the only one the participant does not unlock by
 * doing something, so it comes from the calendar rather than from a record.
 */
export const eventStart = new Date(EVENT.year, EVENT.month, EVENT.days[0], 9, 0, 0);

export const eventHasStarted = (now: Date = new Date()) => now >= eventStart;

export interface PhaseInput {
	status: string | undefined;
	/** True once they lead or belong to a team. */
	hasTeam: boolean;
	/** SOLO or RANDOM, once declared. */
	participation: string | undefined;
	now?: Date;
}

/**
 * Rejected applicants are deliberately absent from this list. Rejection is not
 * a step on the way to competing, so it is not a phase; the verification screen
 * handles it on its own.
 */
export function phaseOf({ status, hasTeam, participation, now }: PhaseInput): Phase {
	if (status !== UsersStatusOptions.VERIFIED) {
		return status === UsersStatusOptions.PENDING ? 'REVIEW' : 'PROFILE';
	}

	const settled =
		hasTeam ||
		participation === ProfilesParticipationOptions.SOLO ||
		participation === ProfilesParticipationOptions.RANDOM;

	if (!settled) return 'TEAM';
	return eventHasStarted(now) ? 'COMPETE' : 'WAIT';
}

/**
 * What each phase offers, in the order the comps put the buttons: the step's own
 * action first, then the way to look at where you stand.
 *
 * `label` is a key in `t.portal.actions`, so these travel in both languages.
 */
export interface PhaseAction {
	href: string;
	label:
		| 'createProfile'
		| 'editProfile'
		| 'verification'
		| 'team'
		| 'teamStatus'
		| 'generateQr'
		| 'goToQr';
}

export const phaseActions: Record<Phase, readonly PhaseAction[]> = {
	PROFILE: [
		{ href: '/profile', label: 'createProfile' },
		{ href: '/verification', label: 'verification' }
	],
	REVIEW: [
		{ href: '/profile', label: 'editProfile' },
		{ href: '/verification', label: 'verification' }
	],
	TEAM: [
		{ href: '/teams', label: 'team' },
		{ href: '/verification', label: 'verification' }
	],
	WAIT: [
		{ href: '/qr', label: 'generateQr' },
		{ href: '/teams', label: 'teamStatus' }
	],
	COMPETE: [
		{ href: '/qr', label: 'goToQr' },
		{ href: '/teams', label: 'teamStatus' }
	]
};
