/**
 * What the staff overview reads out of the people and the teams.
 *
 * Every figure here is derived from records the review screen already loads,
 * so the overview adds no request and no second source of truth: it only
 * counts. Pure functions, so the page is layout and nothing else.
 */

import {
	ProfilesDegreeFieldOptions,
	ProfilesDietOptions,
	ProfilesFirstHackathonOptions,
	ProfilesGenderOptions,
	ProfilesHeardAboutOptions,
	ProfilesParticipationOptions,
	ProfilesShirtSizeOptions,
	ProfilesStudyLevelOptions,
	ProfilesStudyYearOptions,
	UsersStatusOptions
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
 * The two groups the "who" charts can describe. Confirmed have a place. Applied
 * have sent the form and not given their place up: somebody who withdrew is no
 * longer applying, so they are in the funnel and in neither of these.
 */
export type CohortKey = 'confirmed' | 'applied';

export const cohorts = (people: Person[]): Record<CohortKey, Person[]> => ({
	confirmed: people.filter((person) => person.user.status === UsersStatusOptions.VERIFIED),
	applied: submitted(people).filter((person) => person.user.status !== UsersStatusOptions.WITHDRAWN)
});

/** The row for people who left an optional question empty. */
export const UNANSWERED = 'UNANSWERED';

/** One row per option in the form's order, plus a row for no answer if there are any. */
function tally(cohort: Person[], options: string[], read: (person: Person) => unknown): Share[] {
	const rows = options.map((key) => ({
		key,
		n: cohort.filter((person) => read(person) === key).length
	}));
	const missing = cohort.length - rows.reduce((sum, row) => sum + row.n, 0);
	return missing ? [...rows, { key: UNANSWERED, n: missing }] : rows;
}

/**
 * Where a cohort studies, largest first, with everything past `top` folded
 * into one remainder. A sixth-former or an FP student names their centre in
 * free text, so it is counted under the name they typed.
 */
export function universities(cohort: Person[], top: number): { top: Share[]; rest: number } {
	const counts = new Map<string, number>();
	for (const { profile } of cohort) {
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
 * A cohort per field of study, largest first. The field is the server's reading
 * of the degree they typed (`degrees.go`), so an empty one means it has not been
 * normalised yet and is left out rather than guessed.
 */
export function fields(cohort: Person[]): Share[] {
	return Object.values(ProfilesDegreeFieldOptions)
		.map((field) => ({
			key: field,
			n: cohort.filter((person) => person.profile?.degree_field === field).length
		}))
		.filter((share) => share.n)
		.sort((a, b) => b.n - a.n);
}

/** A cohort per study level, in the order the form lists them. */
export const levels = (cohort: Person[]): Share[] =>
	Object.values(ProfilesStudyLevelOptions).map((level) => ({
		key: level,
		n: cohort.filter((person) => person.profile?.study_level === level).length
	}));

/**
 * People at one study level per year, first year up to the last one anybody is
 * in, and never fewer than `atLeast` columns. A first-year master's student and
 * a first-year bachelor's student are different people, so a year only means
 * something next to its level.
 */
export function yearsAt(cohort: Person[], level: string, atLeast: number): Share[] {
	const all = Object.values(ProfilesStudyYearOptions).map((year) => ({
		key: year as string,
		n: cohort.filter(
			(person) => person.profile?.study_level === level && person.profile?.study_year === year
		).length
	}));
	const last = all.findLastIndex((row) => row.n > 0);
	return all.slice(0, Math.max(atLeast, last + 1));
}

/** Everybody at a level with no years to draw: neither a bachelor's nor a master's. */
export const otherLevels = (cohort: Person[]): number =>
	levels(cohort)
		.filter(
			(row) =>
				row.key !== ProfilesStudyLevelOptions.GRAU && row.key !== ProfilesStudyLevelOptions.MASTER
		)
		.reduce((sum, row) => sum + row.n, 0);

export const genders = (cohort: Person[]): Share[] =>
	tally(cohort, Object.values(ProfilesGenderOptions), (person) => person.profile?.gender);

export const firstTimers = (cohort: Person[]): Share[] =>
	tally(
		cohort,
		Object.values(ProfilesFirstHackathonOptions),
		(person) => person.profile?.first_hackathon
	);

/** How they heard about it, largest first. Nobody needs the form's order here. */
export const channels = (cohort: Person[]): Share[] =>
	tally(cohort, Object.values(ProfilesHeardAboutOptions), (person) => person.profile?.heard_about)
		.filter((row) => row.n)
		.sort((a, b) => b.n - a.n);

/** The first day of the event. */
const eventStart = () => new Date(EVENT.year, EVENT.month, EVENT.days[0]);

/**
 * Where a cohort stands with its team, counting only teammates in that same
 * cohort: a confirmed person whose three teammates were turned down is a team of
 * one, whatever the record says about its seats. This is the reading the
 * organisers need to help people find a team.
 */
export const TEAM_SITUATIONS = ['TEAM_4', 'TEAM_3', 'TEAM_2', 'TEAM_1', 'SOLO', 'NONE'] as const;

export function teamSituations(cohort: Person[]): Share[] {
	const inCohort = new Set(cohort.map((person) => person.user.id));
	const situation = ({ team, profile }: Person): string => {
		if (team) {
			const members = [team.leader, ...(team.team_members ?? [])];
			return `TEAM_${members.filter((id) => inCohort.has(id)).length}`;
		}
		return profile?.participation === ProfilesParticipationOptions.SOLO ? 'SOLO' : 'NONE';
	};
	return TEAM_SITUATIONS.map((key) => ({
		key,
		n: cohort.filter((person) => situation(person) === key).length
	}));
}

/** What has to be ordered and prepared for the people who are coming. */
export function logistics(cohort: Person[]) {
	const noted = (read: (person: Person) => string | undefined) =>
		cohort.filter((person) => read(person)?.trim()).length;
	return {
		shirts: Object.values(ProfilesShirtSizeOptions).map((size) => ({
			key: size as string,
			n: cohort.filter((person) => person.profile?.shirt_size === size).length
		})),
		diets: Object.values(ProfilesDietOptions)
			.map((diet) => ({
				key: diet as string,
				n: cohort.filter((person) => person.profile?.diet?.includes(diet)).length
			}))
			.filter((row) => row.n)
			.sort((a, b) => b.n - a.n),
		dietNotes: noted((person) => person.profile?.dietary_notes),
		accessNotes: noted((person) => person.profile?.accessibility_notes)
	};
}

/* ---- the stats sheet, which can leave the committee ---- */

/** Below this, a row could point at a person. */
export const SMALLEST_PUBLISHED_GROUP = 5;

/** The row small groups are folded into. */
export const OTHERS = 'OTHERS';

/**
 * Drops empty rows and folds every row smaller than the smallest group we
 * publish into one remainder. If that remainder is still small, the sheet says
 * "fewer than 5" for it rather than the number.
 */
export function foldSmall(rows: Share[], smallest = SMALLEST_PUBLISHED_GROUP): Share[] {
	const kept = rows.filter((row) => row.n >= smallest);
	const others = rows.reduce((sum, row) => (row.n < smallest ? sum + row.n : sum), 0);
	return others ? [...kept, { key: OTHERS, n: others }] : kept;
}

const present = (rows: Share[]): Share[] => rows.filter((row) => row.n > 0);

/**
 * The figures on the printed sheet. Only totals, every one of them folded, so
 * the file can go to a sponsor: no names, no notes, nothing about diet or
 * accessibility, and no way to single anybody out.
 */
export function statsSheet(cohort: Person[]) {
	const places = universities(cohort, Infinity).top;
	const first = firstTimers(cohort).find((row) => row.key === ProfilesFirstHackathonOptions.YES);
	return {
		total: cohort.length,
		places: places.length,
		teams: new Set(cohort.flatMap((person) => (person.team ? [person.team.id] : []))).size,
		firstTimers: first?.n ?? 0,
		universities: foldSmall(places),
		fields: foldSmall(fields(cohort)),
		levels: foldSmall(levels(cohort)),
		// In order, so a row keeps its name: the sheet hides its number if it is small.
		bachelorYears: present(yearsAt(cohort, ProfilesStudyLevelOptions.GRAU, 1)),
		masterYears: present([
			...yearsAt(cohort, ProfilesStudyLevelOptions.MASTER, 1),
			{ key: OTHERS, n: otherLevels(cohort) }
		]),
		genders: foldSmall(genders(cohort))
	};
}

/** Whole days from today to the first day of the event; negative once it has begun. */
export function daysToEvent(now = new Date()): number {
	return Math.round((eventStart().getTime() - dayOf(now).getTime()) / 86_400_000);
}
