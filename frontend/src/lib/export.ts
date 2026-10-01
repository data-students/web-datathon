/**
 * Everybody, as a spreadsheet: one row per account with every answer the form
 * holds, and one row per team.
 *
 * It is built from the people the review screen already loaded, so it shows
 * exactly what staff see and costs no request. Columns follow the form
 * (`registrationFields`), so a question added to the form lands in the export
 * without touching this file, and answers read as the words the applicant was
 * shown rather than as stored keys.
 *
 * What it leaves out, on purpose: who cast which vote (staff votes are counted
 * and their notes listed, never attributed), and the CV itself, which is a protected file whose links
 * expire within minutes. The export says whether there is one.
 */

import { admin } from '$lib/content/admin';
import { registrationFields } from '$lib/config/registration';
import {
	nameOf,
	parseDate,
	standingOf,
	teamDiscord,
	teammatesOf,
	Vote,
	type Person
} from '$lib/config/review';
import { MAX_TEAM_SIZE } from '$lib/config/teams';
import { ProfilesParticipationOptions, type TeamsResponse } from '$lib/utils/pocketbase-types';
import { questionLabel, readAnswer } from '$lib/answers';
import type { Dictionary } from '$lib/i18n/index.svelte';
import { download, workbook, type Cell, type Sheet } from '$lib/xlsx';

type Form = Dictionary['portal']['form'];

const x = admin.exporting;
const c = x.columns;

/** A PocketBase datetime as `2026-09-20 18:02`, in the reader's own time. */
const stamp = (value: string | undefined): string => {
	if (!value) return '';
	const date = parseDate(value);
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/** The reasons given on one side of the vote, one per line. */
const notesOn = (person: Person, side: Vote): string =>
	person.votes.notes
		.filter((note) => note.vote === side)
		.map((note) => note.text)
		.join('\n');

/** The form's questions, minus what is only ever told, never asked. */
const questions = registrationFields.filter((field) => field.kind !== 'notice');

function applicants(people: Person[], byId: Map<string, Person>, form: Form): Sheet {
	const header = [
		admin.register.columns.name,
		c.email,
		c.standing,
		c.status,
		c.submitted,
		c.created,
		c.for,
		c.against,
		c.mine,
		c.notesFor,
		c.notesAgainst,
		c.team,
		c.teamCode,
		c.teamRole,
		c.teamSize,
		c.discord,
		c.joining,
		...questions.flatMap((field) => {
			if (field.name === 'name') return [];
			if (field.kind === 'file') return [c.cv];
			const label = questionLabel(form, field.name);
			// The server's reading of the degree goes beside what was typed.
			return field.name === 'degree_raw' ? [label, c.field] : [label];
		}),
		c.privacyVersion,
		c.id
	];

	const rows = people.map((person): Cell[] => {
		const profile = (person.profile ?? {}) as unknown as Record<string, unknown>;
		const team = person.team;
		const standing = standingOf(person);
		return [
			person.profile?.name || '',
			person.user.email,
			admin.status[standing as keyof typeof admin.status] ?? standing,
			person.user.status,
			stamp(person.user.submitted_at),
			stamp(person.user.created),
			person.votes.for,
			person.votes.against,
			person.votes.mine ? admin.queue.votes[person.votes.mine] : '',
			notesOn(person, Vote.FOR),
			notesOn(person, Vote.AGAINST),
			team?.name ?? '',
			team?.code ?? '',
			team ? (team.leader === person.user.id ? x.roles.leader : x.roles.member) : '',
			team ? teammatesOf(team, byId).length : '',
			admin.team.describe(teamDiscord(person, byId)),
			team
				? admin.register.inTeam
				: person.profile?.participation === ProfilesParticipationOptions.SOLO
					? admin.register.solo
					: admin.register.undecided,
			...questions.flatMap((field): Cell[] => {
				if (field.name === 'name') return [];
				if (field.kind === 'file') return [profile[field.name] ? x.yes : ''];
				const read = readAnswer(form, field, profile[field.name], x.yes);
				if (field.name !== 'degree_raw') return [read];
				const estimated = person.profile?.degree_field;
				return [read, estimated ? admin.fields[estimated] : ''];
			}),
			person.profile?.privacy_version ?? '',
			person.user.id
		];
	});

	return { name: x.sheets.people, header, rows };
}

function teams(people: Person[], byId: Map<string, Person>): Sheet {
	const all = new Map<string, TeamsResponse>();
	for (const person of people) if (person.team) all.set(person.team.id, person.team);

	const rows = [...all.values()]
		.sort((a, b) => a.name.localeCompare(b.name))
		.map((team): Cell[] => {
			const members = teammatesOf(team, byId);
			const counts = new Map<string, number>();
			for (const member of members) {
				const word =
					admin.register.standings[standingOf(member) as keyof typeof admin.register.standings];
				counts.set(word, (counts.get(word) ?? 0) + 1);
			}
			const leader = byId.get(team.leader);
			return [
				team.name,
				team.code,
				`${members.length}/${MAX_TEAM_SIZE}`,
				leader ? nameOf(leader) : '',
				members.map(nameOf).join(', '),
				[...counts].map(([word, n]) => `${n} ${word.toLowerCase()}`).join(', '),
				members.every((member) => !teamDiscord(member, byId).length) ? x.yes : x.no
			];
		});

	return {
		name: x.sheets.teams,
		header: [c.team, c.teamCode, c.teamSize, c.leader, c.members, c.standings, c.agreed],
		rows
	};
}

/** Builds the workbook and hands it to the browser as today's file. */
export function exportApplications(people: Person[], form: Form): void {
	const byId = new Map(people.map((person) => [person.user.id, person]));
	const sorted = [...people].sort((a, b) =>
		(a.user.submitted_at || '9').localeCompare(b.user.submitted_at || '9')
	);
	const day = stamp(new Date().toISOString().replace('T', ' ')).slice(0, 10);
	download(workbook([applicants(sorted, byId, form), teams(people, byId)]), x.filename(day));
}
