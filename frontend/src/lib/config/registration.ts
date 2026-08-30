/**
 * Single source of truth for the registration form.
 *
 * The pages render whatever is listed here, so adding or reordering a question
 * is a change to this file alone — including when the design is rebuilt. The
 * option lists come from the generated `pocketbase-types.ts` enums rather than
 * being retyped, so they cannot drift from the schema.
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
	| 'checkbox';

/** The answers so far, keyed by field name. */
export type FormValues = Record<string, unknown>;

export interface FormField {
	name: string;
	label: string;
	kind: FieldKind;
	required?: boolean;
	options?: readonly string[];
	maxLength?: number;
	accept?: string;
	help?: string;
	/** Shown only when this returns true; when hidden it is never required. */
	when?: (values: FormValues) => boolean;
}

export interface FormSection {
	title: string;
	fields: readonly FormField[];
}

const stillStudying = (values: FormValues) =>
	!!values.study_level && values.study_level !== RECENT_GRADUATE;

const options = (enumObject: Record<string, string>) => Object.values(enumObject);

export const registrationForm: readonly FormSection[] = [
	{
		title: 'Personal details',
		fields: [
			{ name: 'name', label: 'Full name', kind: 'text', required: true, maxLength: 150 },
			{
				name: 'birthdate',
				label: 'Date of birth',
				kind: 'date',
				required: true,
				help: 'You must be 18 or over on the day of the event.'
			},
			{
				name: 'gender',
				label: 'Gender you identify with',
				kind: 'select',
				required: true,
				options: options(ProfilesGenderOptions)
			},
			{
				name: 'country',
				label: 'Country',
				kind: 'text',
				required: true,
				maxLength: 2,
				help: 'Two-letter country code, e.g. ES.'
			},
			{ name: 'city', label: 'City', kind: 'text', required: true, maxLength: 100 }
		]
	},
	{
		title: 'Academic background',
		fields: [
			{
				name: 'study_level',
				label: 'Level of study you are doing RIGHT NOW',
				kind: 'select',
				required: true,
				options: options(ProfilesStudyLevelOptions)
			},
			{
				name: 'email_academic',
				label: 'University email',
				kind: 'email',
				required: true,
				when: stillStudying
			},
			{
				name: 'university',
				label: 'University',
				kind: 'select',
				required: true,
				options: options(ProfilesUniversityOptions)
			},
			{
				name: 'university_other',
				label: 'Which university?',
				kind: 'text',
				required: true,
				maxLength: 150,
				when: (values) => values.university === OPTION_OTHER
			},
			{
				name: 'degree_raw',
				label: 'Name of your degree',
				kind: 'text',
				required: true,
				maxLength: 200
			},
			{
				name: 'study_year',
				label: 'Current year',
				kind: 'select',
				required: true,
				options: options(ProfilesStudyYearOptions),
				when: stillStudying
			}
		]
	},
	{
		title: 'Experience and profile',
		fields: [
			{
				name: 'first_hackathon',
				label: 'Is this your first datathon or hackathon?',
				kind: 'select',
				required: true,
				options: options(ProfilesFirstHackathonOptions)
			},
			{
				name: 'skill_level',
				label: 'Your programming / data science level',
				kind: 'textarea',
				required: true,
				maxLength: 500
			},
			{
				name: 'motivation',
				label: 'Why should you have a place?',
				kind: 'textarea',
				required: true,
				maxLength: 1000
			},
			{ name: 'cv', label: 'CV', kind: 'file', accept: '.pdf', help: 'PDF only.' },
			{ name: 'linkedIn', label: 'LinkedIn', kind: 'url' },
			{ name: 'github', label: 'GitHub', kind: 'url' },
			{
				name: 'projects',
				label: 'Data science / AI projects',
				kind: 'textarea',
				maxLength: 1000,
				help: 'A GitHub link is ideal.'
			}
		]
	},
	{
		title: 'Logistics',
		fields: [
			{
				name: 'shirt_size',
				label: 'T-shirt size',
				kind: 'select',
				required: true,
				options: options(ProfilesShirtSizeOptions)
			},
			{
				name: 'diet',
				label: 'Dietary restrictions',
				kind: 'multiselect',
				options: options(ProfilesDietOptions)
			},
			{
				name: 'dietary_notes',
				label: 'Anything else about your diet',
				kind: 'textarea',
				maxLength: 500
			},
			{
				name: 'accessibility_notes',
				label: 'Accessibility needs',
				kind: 'textarea',
				maxLength: 500
			},
			{
				name: 'heard_about',
				label: 'How did you hear about the Datathon?',
				kind: 'select',
				required: true,
				options: options(ProfilesHeardAboutOptions)
			},
			{
				name: 'heard_about_other',
				label: 'Where did you hear about it?',
				kind: 'text',
				required: true,
				maxLength: 150,
				when: (values) => values.heard_about === OPTION_OTHER
			},
			{ name: 'comments', label: 'Comments', kind: 'textarea', maxLength: 1000 }
		]
	},
	{
		title: 'Consents',
		fields: [
			{
				// Stored as a timestamp plus the policy version, both stamped by the
				// server — see stampConsent in extensions/application.go.
				name: 'privacy_accepted_at',
				label: 'I accept the privacy policy and the terms',
				kind: 'checkbox',
				required: true
			},
			{
				name: 'consent_catering',
				label: 'I allow my dietary and accessibility needs to be shared with the caterer',
				kind: 'checkbox',
				required: true,
				when: (values) =>
					!!(values.dietary_notes || values.accessibility_notes) ||
					((values.diet as string[]) ?? []).length > 0
			},
			{
				name: 'consent_image',
				label: 'I allow my image to be used (event photos and video)',
				kind: 'checkbox'
			},
			{
				name: 'consent_cv_sponsors',
				label: 'I allow my CV to be shared with the sponsors',
				kind: 'checkbox',
				required: true,
				when: (values) => !!values.cv
			}
		]
	}
];

/** Every field in the form, flattened — handy for loading and saving. */
export const registrationFields: readonly FormField[] = registrationForm.flatMap(
	(section) => section.fields
);

/** True when a conditional field currently applies. */
export function isFieldActive(field: FormField, values: FormValues): boolean {
	return field.when ? field.when(values) : true;
}
