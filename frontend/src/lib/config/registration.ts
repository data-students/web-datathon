/**
 * Single source of truth for the registration form's *shape*.
 *
 * The pages render whatever is listed here, so adding or reordering a question
 * is a change to this file alone — including when the design is rebuilt. The
 * option lists come from the generated `pocketbase-types.ts` enums rather than
 * being retyped, so they cannot drift from the schema.
 *
 * Words are not here. A field's label, its help text and the reading of each of
 * its options live in `$lib/i18n` under `portal.form`, keyed by the field's
 * `name` — this form is participant-facing, and participant-facing copy is
 * Catalan and English, never one hardcoded language. `Dictionary` is typed off
 * the Catalan file, so a field added here without copy fails the build.
 *
 * The rules below (`required`, `when`) exist for the form's own UX. The
 * authoritative copy lives in the backend, in `extensions/application.go`;
 * nothing here is the only thing standing between a bad value and the database.
 */

import {
	ProfilesDietOptions,
	ProfilesFirstHackathonOptions,
	ProfilesGenderOptions,
	ProfilesHeardAboutOptions,
	ProfilesShirtSizeOptions,
	ProfilesStudyLevelOptions,
	ProfilesStudyYearOptions,
	ProfilesUniversityOptions
} from '$lib/utils/pocketbase-types';

/** Mirrors `studyLevelRecentGraduate` in extensions/application.go. */
export const RECENT_GRADUATE = ProfilesStudyLevelOptions.RECENT_GRADUATE;

/**
 * The levels that are not read at a university. Mirrors `schoolLevels` in
 * extensions/application.go, which is the one that decides.
 *
 * They are asked for their school by name instead of picking from a list of
 * Catalan universities: an institut is not on that list, so the only honest
 * answer there was "Una altra" followed by typing it anyway.
 */
const SCHOOL_LEVELS: readonly string[] = [
	ProfilesStudyLevelOptions.BATXILLERAT,
	ProfilesStudyLevelOptions.FP_CFGS
];

/**
 * The minimum age, mirrored from `minimumAge` in extensions/application.go for
 * the year picker alone — the server is what refuses an under-age applicant.
 */
export const MINIMUM_AGE = 16;

/** The value that pairs a select with its free-text "please specify" field. */
export const OPTION_OTHER = 'OTHER';

export type FieldKind =
	| 'text'
	| 'textarea'
	| 'select'
	| 'multiselect'
	| 'date'
	| 'email'
	| 'url'
	| 'file'
	| 'checkbox'
	/** A searched list too long to scroll. Only `country` needs one. */
	| 'country'
	/** Something the applicant is told, not asked. Carries no answer. */
	| 'notice';

/** The answers so far, keyed by field name. */
export type FormValues = Record<string, unknown>;

export interface FormField {
	/** Also the copy key: `t.portal.form.fields[name]`. */
	name: string;
	kind: FieldKind;
	/**
	 * A function for the few answers that stop being compulsory once another
	 * one changes — a sixth-former has no university email to give. Read it
	 * through `isFieldRequired`, never directly.
	 */
	required?: boolean | ((values: FormValues) => boolean);
	options?: readonly string[];
	maxLength?: number;
	accept?: string;
	/** Set when the field has help text under it in `t.portal.form.fields`. */
	help?: boolean;
	/**
	 * How a `select` is drawn. The comps put the short, closed lists on radios
	 * you can read at a glance and the long ones behind a dropdown; this is that
	 * distinction, not a styling flag.
	 */
	display?: 'radio';
	/** Shown only when this returns true; when hidden it is never required. */
	when?: (values: FormValues) => boolean;
}

export interface FormSection {
	/** Copy key: `t.portal.form.sections[id]`. Also the wizard step's anchor. */
	id: string;
	fields: readonly FormField[];
}

const stillStudying = (values: FormValues) =>
	!!values.study_level && values.study_level !== RECENT_GRADUATE;

/** Studying, but not at a university. */
const atSchool = (values: FormValues) => SCHOOL_LEVELS.includes(values.study_level as string);

const options = (enumObject: Record<string, string>) => Object.values(enumObject);

export const registrationForm: readonly FormSection[] = [
	{
		id: 'personal',
		fields: [
			{ name: 'name', kind: 'text', required: true, maxLength: 150 },
			{ name: 'birthdate', kind: 'date', required: true },
			{
				name: 'gender',
				kind: 'select',
				display: 'radio',
				required: true,
				options: options(ProfilesGenderOptions)
			},
			{
				// The schema stores an ISO 3166-1 alpha-2 code and enforces
				// `^[A-Z]{2}$`. Asked as a text box, that rule was unmeetable by
				// anyone who did not already know their country's code; asked as a
				// picker, it holds by construction.
				name: 'country',
				kind: 'country',
				required: true
			},
			{ name: 'city', kind: 'text', required: true, maxLength: 100 }
		]
	},
	{
		id: 'academic',
		fields: [
			{
				name: 'study_level',
				kind: 'select',
				required: true,
				options: options(ProfilesStudyLevelOptions)
			},
			{
				// Still offered to a sixth-former — plenty of schools give one —
				// but not demanded of them, because plenty of schools do not.
				name: 'email_academic',
				kind: 'email',
				required: (values) => !atSchool(values),
				when: stillStudying
			},
			{
				name: 'university',
				kind: 'select',
				required: true,
				options: options(ProfilesUniversityOptions),
				when: (values) => !atSchool(values)
			},
			{
				// Doubles as "which school?": the question is the name of a place
				// the list does not hold, and that is the same question either way.
				name: 'university_other',
				kind: 'text',
				required: true,
				maxLength: 150,
				when: (values) => atSchool(values) || values.university === OPTION_OTHER
			},
			{
				name: 'degree_raw',
				kind: 'text',
				required: true,
				maxLength: 200
			},
			{
				name: 'study_year',
				kind: 'select',
				required: true,
				options: options(ProfilesStudyYearOptions),
				when: stillStudying
			}
		]
	},
	{
		id: 'experience',
		fields: [
			{
				name: 'first_hackathon',
				kind: 'select',
				display: 'radio',
				required: true,
				options: options(ProfilesFirstHackathonOptions)
			},
			{
				name: 'skill_level',
				kind: 'textarea',
				required: true,
				maxLength: 500
			},
			{
				name: 'motivation',
				kind: 'textarea',
				required: true,
				maxLength: 1000,
				help: true
			},
			{ name: 'cv', kind: 'file', accept: '.pdf', help: true },
			{ name: 'linkedIn', kind: 'url' },
			{ name: 'github', kind: 'url' },
			{
				name: 'projects',
				kind: 'textarea',
				maxLength: 1000,
				help: true
			}
		]
	},
	{
		id: 'logistics',
		fields: [
			{
				name: 'shirt_size',
				kind: 'select',
				display: 'radio',
				required: true,
				options: options(ProfilesShirtSizeOptions)
			},
			{
				name: 'diet',
				kind: 'multiselect',
				options: options(ProfilesDietOptions)
			},
			{
				name: 'dietary_notes',
				kind: 'textarea',
				maxLength: 500
			},
			{
				name: 'accessibility_notes',
				kind: 'textarea',
				maxLength: 500
			},
			{
				name: 'heard_about',
				kind: 'select',
				required: true,
				options: options(ProfilesHeardAboutOptions)
			},
			{
				name: 'heard_about_other',
				kind: 'text',
				required: true,
				maxLength: 150,
				when: (values) => values.heard_about === OPTION_OTHER
			},
			{ name: 'comments', kind: 'textarea', maxLength: 1000 }
		]
	},
	{
		id: 'consents',
		fields: [
			{
				// Stored as a timestamp plus the policy version, both stamped by the
				// server — see stampConsent in extensions/application.go.
				name: 'privacy_accepted_at',
				kind: 'checkbox',
				required: true
			},
			{
				name: 'consent_catering',
				kind: 'checkbox',
				required: true,
				when: (values) =>
					!!(values.dietary_notes || values.accessibility_notes) ||
					((values.diet as string[]) ?? []).length > 0
			},
			{
				// Not a question. Two photographers and a video crew cannot check a
				// list of who ticked a box, so asking for permission would promise
				// a discretion nobody could keep. What we can do is say plainly
				// what will happen and give an address to object to — which the
				// copy does, for before the event as well as after.
				name: 'image_notice',
				kind: 'notice'
			},
			{
				name: 'consent_cv_sponsors',
				kind: 'checkbox',
				required: true,
				when: (values) => !!values.cv
			}
		]
	}
];

/**
 * The registration wizard, step by step.
 *
 * Every step but one is a section of the form. The team step is not: friends
 * apply together, so forming a team is part of applying, but a team is not an
 * answer on the profile — it is the same team panel the team screen shows, and
 * nothing on it is required to send the application. Consents are not a step
 * of their own; they close the last one.
 */
export const TEAM_STEP = 'team';

export interface WizardStep {
	/** Copy key: `t.portal.form.sections[id]`. */
	id: string;
	/** The form section it asks, or null for the team step. */
	section: FormSection | null;
}

const WIZARD_ORDER = ['personal', 'academic', 'experience', TEAM_STEP, 'logistics'] as const;

export const wizardSteps: readonly WizardStep[] = WIZARD_ORDER.map((id) => ({
	id,
	section: registrationForm.find((section) => section.id === id) ?? null
}));

/** Every field in the form, flattened — handy for loading and saving. */
export const registrationFields: readonly FormField[] = registrationForm.flatMap(
	(section) => section.fields
);

/** True when a conditional field currently applies. */
export function isFieldActive(field: FormField, values: FormValues): boolean {
	return field.when ? field.when(values) : true;
}

/** True when this answer is compulsory given the rest of the form. */
export function isFieldRequired(field: FormField, values: FormValues): boolean {
	return typeof field.required === 'function' ? field.required(values) : !!field.required;
}
