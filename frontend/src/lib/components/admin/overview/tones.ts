import {
	ProfilesFirstHackathonOptions,
	ProfilesGenderOptions,
	UsersStatusOptions
} from '$lib/utils/pocketbase-types';
import { UNANSWERED } from '$lib/overview';

/**
 * The fill each status takes in a chart, in the hues `StatusPill` reads them
 * in. Decided-but-unsent is the lighter step of its outcome with a hatch,
 * which is the chart's version of the pill's dashed border. Checked with the
 * dataviz palette validator: every adjacent pair clears the colour-blind and
 * normal-vision floors; the draft grey is deliberately neutral.
 */
export const fill: Record<string, string> = {
	[UsersStatusOptions.DRAFT]: 'bg-[#9aa1ad]',
	[UsersStatusOptions.WAITLIST]: 'bg-[#4b5563]',
	[UsersStatusOptions.PENDING]: 'bg-signal-ink',
	[UsersStatusOptions.ACCEPTED]: 'hatch bg-[#4fbfc0]',
	[UsersStatusOptions.VERIFIED]: 'bg-[#1b7f7a]',
	[UsersStatusOptions.DECLINED]: 'hatch bg-[#e07f75]',
	[UsersStatusOptions.REJECTED]: 'bg-danger',
	[UsersStatusOptions.WITHDRAWN]: 'bg-[#cfd3d9]'
};

/**
 * Identity, in the three hues that clear the validator together, plus the
 * neutral for an answer that says nothing. Status colours are not reused here:
 * a gender is not an outcome.
 */
const NEUTRAL = 'bg-[#9aa1ad]';

export const genderFill: Record<string, string> = {
	[ProfilesGenderOptions.WOMAN]: 'bg-[#00958e]',
	[ProfilesGenderOptions.MAN]: 'bg-[#8a5cc2]',
	[ProfilesGenderOptions.NON_BINARY]: 'bg-[#e0913a]',
	[ProfilesGenderOptions.PREFER_NOT_TO_SAY]: NEUTRAL,
	[UNANSWERED]: 'bg-[#cfd3d9]'
};

/** One group is the story: first-timers in the accent, the rest out of the way. */
export const firstTimerFill: Record<string, string> = {
	[ProfilesFirstHackathonOptions.YES]: 'bg-[#00958e]',
	[ProfilesFirstHackathonOptions.NO]: NEUTRAL,
	[UNANSWERED]: 'bg-[#cfd3d9]'
};

/**
 * Teams as a validated ordinal ramp, fullest darkest, so the eye reads "how far
 * from done". The two without a team leave the ramp, because they are not a
 * smaller team: amber for the undecided, who are the ones to chase.
 */
export const teamFill: Record<string, string> = {
	TEAM_4: 'bg-[#085550]',
	TEAM_3: 'bg-[#0a8a84]',
	TEAM_2: 'bg-[#34b3ae]',
	TEAM_1: 'bg-[#60c0bb]',
	SOLO: 'bg-[#8a5cc2]',
	NONE: 'bg-[#e0913a]'
};
