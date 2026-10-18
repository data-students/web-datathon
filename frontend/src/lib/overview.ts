/**
 * What the staff overview reads out of the people and the teams.
 *
 * Every figure here is derived from records the review screen already loads,
 * so the overview adds no request and no second source of truth: it only
 * counts. Pure functions, so the page is layout and nothing else.
 */

import {
	ProfilesDegreeFieldOptions,
	ProfilesParticipationOptions,
	ProfilesStudyLevelOptions,
	ProfilesStudyYearOptions,
	UsersStatusOptions,
	type TeamsResponse
} from '$lib/utils/pocketbase-types';
import { EVENT } from '$lib/config/site';
import { awaitsMyVote, isParked, isUnsent, parseDate, type Person } from '$lib/config/review';

/** The statuses in the order an application moves through them. */
export const FUNNEL = [
	UsersStatusOptions.DRAFT,
	UsersStatusOptions.WAITLIST,
	UsersStatusOptions.PENDING,
	UsersStatusOptions.ACCEPTED,
	UsersStatusOptions.VERIFIED,
	UsersStatusOptions.DECLINED,
	UsersStatusOptions.REJECTED,
	UsersStatusOptions.WITHDRAWN
] as const;

export interface Share {
	key: string;
	n: number;
}

export const funnel = (people: Person[]): Share[] =>
	FUNNEL.map((status) => ({
		key: status,
		n: people.filter((person) => person.user.status === status).length
	}));

const submitted = (people: Person[]) => people.filter((person) => person.user.submitted_at);

/** Midnight of the day `date` falls on, in the reader's own timezone. */
const dayOf = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

export interface Day {
	date: Date;
	n: number;
}

/** Submissions per calendar day for the last `days` days, today last. */
export function submissionsByDay(people: Person[], days: number, now = new Date()): Day[] {
	const today = dayOf(now);
	const series: Day[] = Array.from({ length: days }, (_, index) => ({
		date: new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1 - index)),
		n: 0
	}));
	const first = series[0].date.getTime();

	for (const person of submitted(people)) {
		const day = dayOf(parseDate(person.user.submitted_at));
		const index = Math.round((day.getTime() - first) / 86_400_000);
		if (index >= 0 && index < days) series[index].n++;
	}
	return series;
}

/** Where the signed-in reviewer stands against everything still unsent. */
export function reviewerProgress(people: Person[]) {
	const unsent = people.filter((person) => isUnsent(person.user.status));
	const mine = people.filter(awaitsMyVote);
	const oldest = mine
		.map((person) => parseDate(person.user.submitted_at))
		.sort((a, b) => a.getTime() - b.getTime())[0];

	return {
		waiting: mine.length,
		voted: unsent.length - mine.length,
		unsent: unsent.length,
		/** Unsent, and nobody on the staff has voted on it. */
		untouched: unsent.filter((person) => !person.votes.for && !person.votes.against).length,
		ready: people.filter((person) => isParked(person.user.status)).length,
		oldest: oldest ?? null
	};
}

/**
 * Where applicants study, largest first, with everything past `top` folded
 * into one remainder. A sixth-former or an FP student names their centre in
 * free text, so it is counted under the name they typed.
 */
export function universities(people: Person[], top: number): { top: Share[]; rest: number } {
	const counts = new Map<string, number>();
	for (const { profile } of submitted(people)) {
		const picked = profile?.university;
		const place = picked && picked !== 'OTHER' ? picked : profile?.university_other?.trim();
		if (place) counts.set(place, (counts.get(place) ?? 0) + 1);
	}
	const sorted = [...counts].map(([key, n]) => ({ key, n })).sort((a, b) => b.n - a.n);
	return {
		top: sorted.slice(0, top),
		rest: sorted.slice(top).reduce((sum, share) => sum + share.n, 0)
	};
}

/**
 * Submitted applicants per field of study, largest first. The field is the
 * server's reading of the degree they typed (`degrees.go`), so an empty one
 * means it has not been normalised yet and is left out rather than guessed.
 */
export function fields(people: Person[]): Share[] {
	return Object.values(ProfilesDegreeFieldOptions)
		.map((field) => ({
			key: field,
			n: submitted(people).filter((person) => person.profile?.degree_field === field).length
		}))
		.filter((share) => share.n)
		.sort((a, b) => b.n - a.n);
}

/** Submitted applicants per study level, in the order the form lists them. */
export const levels = (people: Person[]): Share[] =>
	Object.values(ProfilesStudyLevelOptions).map((level) => ({
		key: level,
		n: submitted(people).filter((person) => person.profile?.study_level === level).length
	}));

/** Submitted applicants per year of study, first to sixth. */
export const years = (people: Person[]): Share[] =>
	Object.values(ProfilesStudyYearOptions).map((year) => ({
		key: year,
		n: submitted(people).filter((person) => person.profile?.study_year === year).length
	}));

/**
 * Verified participants the organisers still have to think about: those in no
 * team who have not said they are entering alone, and those who have.
 */
export function teamless(people: Person[], teams: TeamsResponse[]) {
	const placed = new Set(teams.flatMap((team) => [team.leader, ...(team.team_members ?? [])]));
	const loose = people.filter(
		(person) => person.user.status === UsersStatusOptions.VERIFIED && !placed.has(person.user.id)
	);
	const solo = loose.filter(
		(person) => person.profile?.participation === ProfilesParticipationOptions.SOLO
	).length;
	return { needTeam: loose.length - solo, solo };
}

/** Whole days from today to the first day of the event; negative once it has begun. */
export function daysToEvent(now = new Date()): number {
	const start = new Date(EVENT.year, EVENT.month, EVENT.days[0]);
	return Math.round((start.getTime() - dayOf(now).getTime()) / 86_400_000);
}
