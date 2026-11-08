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
	/** SOLO, once declared. */
	participation: string | undefined;
	now?: Date;
}

/**
 * Rejected applicants are deliberately absent from this list. Rejection is not
 * a step on the way to competing, so it is not a phase; the verification screen
 * handles it on its own.
 */
/**
 * Submitted, and nothing sent back yet.
 *
 * ACCEPTED and DECLINED are decisions staff have parked in the pool and not yet
 * dispatched. The applicant must not be able to tell them from PENDING — that
 * privacy is what lets staff change their mind — so every one of the three
 * reads as the same phase here.
 *
 * WAITLIST is submitted too, and stands in the same place on the bar: the form
 * is sent and the next move is staff's. Only the words differ (`isWaitlisted`).
 */
export const awaitingDecision = (status: string | undefined): boolean =>
	status === UsersStatusOptions.WAITLIST ||
	status === UsersStatusOptions.PENDING ||
	status === UsersStatusOptions.ACCEPTED ||
	status === UsersStatusOptions.DECLINED;

/**
 * Holding, or waiting for, a place — what can be given up. Mirrors
 * `canWithdraw` in `withdraw.go`, which decides; this only shows the button.
 */
export const canWithdraw = (status: string | undefined): boolean =>
	awaitingDecision(status) || status === UsersStatusOptions.VERIFIED;

/** Gave up their place. Final: the dashboard says so and offers nothing. */
export const hasWithdrawn = (status: string | undefined): boolean =>
	status === UsersStatusOptions.WITHDRAWN;

/** Sent after the places ran out, and waiting for one to free up. */
export const isWaitlisted = (status: string | undefined): boolean =>
	status === UsersStatusOptions.WAITLIST;

export function phaseOf({ status, hasTeam, participation, now }: PhaseInput): Phase {
	if (status !== UsersStatusOptions.VERIFIED) {
		return awaitingDecision(status) ? 'REVIEW' : 'PROFILE';
	}

	const settled = hasTeam || participation === ProfilesParticipationOptions.SOLO;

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
	label: 'createProfile' | 'editProfile' | 'team' | 'teamStatus' | 'generateQr' | 'goToQr';
}

export const phaseActions: Record<Phase, readonly PhaseAction[]> = {
	// One step, not two: before the form is sent there is no verification to
	// look at, and offering it implies there is.
	PROFILE: [{ href: '/profile', label: 'createProfile' }],
	REVIEW: [{ href: '/profile', label: 'editProfile' }],
	TEAM: [{ href: '/teams', label: 'team' }],
	WAIT: [
		{ href: '/qr', label: 'generateQr' },
		{ href: '/teams', label: 'teamStatus' }
	],
	COMPETE: [
		{ href: '/qr', label: 'goToQr' },
		{ href: '/teams', label: 'teamStatus' }
	]
};
