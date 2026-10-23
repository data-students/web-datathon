/**
 * Reading an application's answers back as words, for staff.
 *
 * The form stores option keys (`PREFER_NOT_TO_SAY`, `UPC`), ISO dates and
 * booleans. Staff read the same words the applicant was shown, from the same
 * dictionary the form renders from, so neither the record on screen nor the
 * spreadsheet owns a second copy of that mapping.
 */

import type { Dictionary } from '$lib/i18n/index.svelte';
import type { FormField } from '$lib/config/registration';
import { parseDate } from '$lib/config/review';

type Form = Dictionary['portal']['form'];

/**
 * A question's label. Consents name the two policies with `{privacy}` and
 * `{terms}`; staff read the policy names rather than the raw tokens.
 */
export const questionLabel = (form: Form, name: string): string =>
	(form.fields[name as keyof Form['fields']]?.label ?? name)
		.replace('{privacy}', form.policy.privacy)
		.replace('{terms}', form.policy.terms);

/** One option key as the form words it, or the key itself if it has no word. */
export const optionLabel = (form: Form, name: string, value: unknown): string => {
	const map = (form.options as Record<string, Record<string, string> | undefined>)[name];
	return map?.[String(value)] ?? String(value);
};

/** Whether a value counts as an answer at all. */
export const answered = (value: unknown): boolean =>
	value !== undefined &&
	value !== null &&
	value !== '' &&
	!(Array.isArray(value) && value.length === 0);

const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' });
const regions = new Intl.DisplayNames(['en'], { type: 'region' });

/** An ISO 3166 code as the country's name, or the code if it is not one. */
export const countryName = (code: string): string => {
	try {
		return regions.of(code) ?? code;
	} catch {
		return code;
	}
};

/**
 * An answer as words. An unticked consent reads as nothing rather than "No":
 * most consents are only asked when they apply, so an unticked one was usually
 * never asked.
 */
export function readAnswer(form: Form, field: FormField, value: unknown, yes = 'Yes'): string {
	if (field.kind === 'checkbox') return value ? yes : '';
	if (!answered(value)) return '';
	if (Array.isArray(value)) return value.map((v) => optionLabel(form, field.name, v)).join(', ');
	if (field.kind === 'date' && typeof value === 'string')
		return dateFormat.format(parseDate(value));
	if (field.kind === 'country') return countryName(String(value));
	if (field.options) return optionLabel(form, field.name, value);
	return String(value);
}
