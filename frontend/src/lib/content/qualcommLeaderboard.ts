/**
 * Results of the Qualcomm challenge's private test (20 problems), hardcoded.
 *
 * Graded against the organisers' answer key: an answer counts only when the
 * letter is right and the run did not time out or error. `outcomes` holds one
 * letter per problem in `QUALCOMM_PROBLEMS` order: c = correct, w = wrong
 * letter, t = timeout or error. Answer letters are left out on purpose, so the
 * key cannot be rebuilt from this page.
 */

export type Outcome = 'c' | 'w' | 't';

export interface QualcommTeam {
	rank: number;
	team: string;
	correct: number;
	notOk: number;
	meanSeconds: number;
	maxSeconds: number;
	breakdown: {
		eng: number;
		cat: number;
		textOnly: number;
		figure: number;
		levels03: number;
		levels47: number;
	};
	outcomes: string;
}

export const QUALCOMM_TOTAL = 20;

/** Answering at random: each letter is the right one on 4 of the 20 problems. */
export const QUALCOMM_RANDOM = 0.2;

export const QUALCOMM_PROBLEMS: {
	id: string;
	level: number;
	language: 'eng' | 'cat';
	figure: boolean;
}[] = [
	{
		id: 'lvl-0_2026_5',
		level: 0,
		language: 'eng',
		figure: false
	},
	{
		id: 'lvl-0_2026_6',
		level: 0,
		language: 'cat',
		figure: false
	},
	{
		id: 'lvl-0_2026_14',
		level: 0,
		language: 'eng',
		figure: false
	},
	{
		id: 'lvl-1_2026_3',
		level: 1,
		language: 'cat',
		figure: false
	},
	{
		id: 'lvl-1_2026_10',
		level: 1,
		language: 'eng',
		figure: true
	},
	{
		id: 'lvl-2_2026_8',
		level: 2,
		language: 'cat',
		figure: true
	},
	{
		id: 'lvl-2_2026_9',
		level: 2,
		language: 'eng',
		figure: false
	},
	{
		id: 'lvl-2_2026_10',
		level: 2,
		language: 'cat',
		figure: false
	},
	{
		id: 'lvl-3_2026_3',
		level: 3,
		language: 'eng',
		figure: false
	},
	{
		id: 'lvl-3_2026_4',
		level: 3,
		language: 'cat',
		figure: false
	},
	{
		id: 'lvl-3_2026_9',
		level: 3,
		language: 'eng',
		figure: false
	},
	{
		id: 'lvl-4_2026_3',
		level: 4,
		language: 'cat',
		figure: false
	},
	{
		id: 'lvl-4_2026_12',
		level: 4,
		language: 'eng',
		figure: true
	},
	{
		id: 'lvl-5_2026_2',
		level: 5,
		language: 'cat',
		figure: false
	},
	{
		id: 'lvl-5_2026_7',
		level: 5,
		language: 'eng',
		figure: false
	},
	{
		id: 'lvl-6_2026_2',
		level: 6,
		language: 'cat',
		figure: false
	},
	{
		id: 'lvl-6_2026_6',
		level: 6,
		language: 'eng',
		figure: false
	},
	{
		id: 'lvl-6_2026_9',
		level: 6,
		language: 'cat',
		figure: true
	},
	{
		id: 'lvl-7_2026_2',
		level: 7,
		language: 'eng',
		figure: false
	},
	{
		id: 'lvl-7_2026_7',
		level: 7,
		language: 'cat',
		figure: false
	}
];

export const QUALCOMM_TEAMS: QualcommTeam[] = [
	{
		rank: 1,
		team: 'impostors',
		correct: 14,
		notOk: 0,
		meanSeconds: 38.7,
		maxSeconds: 52.0,
		breakdown: {
			eng: 6,
			cat: 8,
			textOnly: 13,
			figure: 1,
			levels03: 7,
			levels47: 7
		},
		outcomes: 'wwccwwccccccwcccccwc'
	},
	{
		rank: 2,
		team: 'Santolina',
		correct: 12,
		notOk: 4,
		meanSeconds: 41.2,
		maxSeconds: 57.1,
		breakdown: {
			eng: 8,
			cat: 4,
			textOnly: 11,
			figure: 1,
			levels03: 7,
			levels47: 5
		},
		outcomes: 'wwctcwcccccwtcccctct'
	},
	{
		rank: 3,
		team: 'brainrot',
		correct: 10,
		notOk: 0,
		meanSeconds: 0.9,
		maxSeconds: 1.5,
		breakdown: {
			eng: 6,
			cat: 4,
			textOnly: 8,
			figure: 2,
			levels03: 4,
			levels47: 6
		},
		outcomes: 'wwwwcwcccwwwwccwcccc'
	},
	{
		rank: 4,
		team: 'tics_friends',
		correct: 9,
		notOk: 0,
		meanSeconds: 34.1,
		maxSeconds: 41.7,
		breakdown: {
			eng: 5,
			cat: 4,
			textOnly: 8,
			figure: 1,
			levels03: 6,
			levels47: 3
		},
		outcomes: 'wwwccwccccwwwcwwcwcw'
	},
	{
		rank: 5,
		team: 'berta-rovira',
		correct: 8,
		notOk: 0,
		meanSeconds: 24.4,
		maxSeconds: 56.0,
		breakdown: {
			eng: 4,
			cat: 4,
			textOnly: 8,
			figure: 0,
			levels03: 4,
			levels47: 4
		},
		outcomes: 'wccwwwwccwwwwcwccwcw'
	},
	{
		rank: 6,
		team: 'panic.exe',
		correct: 7,
		notOk: 0,
		meanSeconds: 19.3,
		maxSeconds: 48.4,
		breakdown: {
			eng: 3,
			cat: 4,
			textOnly: 6,
			figure: 1,
			levels03: 4,
			levels47: 3
		},
		outcomes: 'cwwwwcccwwwwwcwccwww'
	},
	{
		rank: 6,
		team: 'Joan Lozano team',
		correct: 7,
		notOk: 4,
		meanSeconds: 37.6,
		maxSeconds: 53.1,
		breakdown: {
			eng: 2,
			cat: 5,
			textOnly: 6,
			figure: 1,
			levels03: 4,
			levels47: 3
		},
		outcomes: 'twwwwcccwcwwtctccwwt'
	},
	{
		rank: 8,
		team: 'Marc',
		correct: 6,
		notOk: 1,
		meanSeconds: 7.8,
		maxSeconds: 9.8,
		breakdown: {
			eng: 5,
			cat: 1,
			textOnly: 5,
			figure: 1,
			levels03: 5,
			levels47: 1
		},
		outcomes: 'cccwwwwwcwcwcwwwwwwt'
	},
	{
		rank: 8,
		team: 'towermolins',
		correct: 6,
		notOk: 0,
		meanSeconds: 35.2,
		maxSeconds: 53.7,
		breakdown: {
			eng: 3,
			cat: 3,
			textOnly: 6,
			figure: 0,
			levels03: 4,
			levels47: 2
		},
		outcomes: 'cwwcwwccwwwwwwwccwww'
	},
	{
		rank: 10,
		team: 'vectors_r3',
		correct: 3,
		notOk: 0,
		meanSeconds: 8.6,
		maxSeconds: 10.6,
		breakdown: {
			eng: 2,
			cat: 1,
			textOnly: 3,
			figure: 0,
			levels03: 3,
			levels47: 0
		},
		outcomes: 'ccwwwwwwwwcwwwwwwwww'
	},
	{
		rank: 10,
		team: 'kolmogorov',
		correct: 3,
		notOk: 0,
		meanSeconds: 10.6,
		maxSeconds: 15.2,
		breakdown: {
			eng: 2,
			cat: 1,
			textOnly: 2,
			figure: 1,
			levels03: 3,
			levels47: 0
		},
		outcomes: 'cwwwwccwwwwwwwwwwwww'
	},
	{
		rank: 12,
		team: 'frenisleep',
		correct: 0,
		notOk: 0,
		meanSeconds: 16.5,
		maxSeconds: 24.4,
		breakdown: {
			eng: 0,
			cat: 0,
			textOnly: 0,
			figure: 0,
			levels03: 0,
			levels47: 0
		},
		outcomes: 'wwwwwwwwwwwwwwwwwwww'
	}
];
