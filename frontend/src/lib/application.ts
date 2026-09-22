/**
 * Loading, saving and submitting the registration form.
 *
 * Kept out of the page components so that rebuilding the UI does not mean
 * rewriting the plumbing.
 */

import { pb } from '$lib/utils/pocketbase';
import {
	isFieldActive,
	isFieldRequired,
	registrationFields,
	type FormField,
	type FormValues
} from '$lib/config/registration';
import { UsersStatusOptions, type ProfilesResponse } from '$lib/utils/pocketbase-types';

/** The profile record for a user, or null when there is not one yet. */
export async function loadProfile(userId: string): Promise<ProfilesResponse | null> {
	const matches = await pb.collection('profiles').getFullList<ProfilesResponse>({
		filter: pb.filter('uid = {:uid}', { uid: userId })
	});
	return matches[0] ?? null;
}

/**
 * A slot for every field's pending upload. Keys are always present: `bind:` to
 * an undefined value is a runtime error when the receiving prop has a fallback.
 */
export function emptyFileMap(): Record<string, File | null> {
	return Object.fromEntries(registrationFields.map((field) => [field.name, null]));
}

/**
 * Privacy acceptance is a tick box to the applicant but a timestamp in the
 * database, so it is the one field whose form value and stored value differ.
 * The conversion lives here and nowhere else; the server decides the actual
 * instant it records (see stampConsent in extensions/application.go).
 */
const PRIVACY_FIELD = 'privacy_accepted_at';

/** Prefilled from the account on a blank form; see `toFormValues`. */
const ACADEMIC_EMAIL_FIELD = 'email_academic';

/**
 * Turns a stored profile into the shape the form binds to.
 *
 * `account` is the signed-in user, and exists for one reason: an applicant has
 * just typed an address to sign in with, and the next screen asks them for an
 * address again. Offering the one we already have saves the retyping, and it
 * is only ever *offered* — a stored answer always wins, so nothing anybody
 * has saved can be overwritten by this.
 */
export function toFormValues(
	profile: ProfilesResponse | null,
	account?: { email?: string } | null
): FormValues {
	const values: FormValues = {};
	for (const field of registrationFields) {
		if (field.kind === 'notice') continue;

		const stored = profile?.[field.name as keyof ProfilesResponse];

		if (field.name === PRIVACY_FIELD) {
			values[field.name] = !!stored;
		} else if (field.kind === 'multiselect') {
			values[field.name] = (stored as string[]) ?? [];
		} else {
			values[field.name] = stored ?? '';
		}
	}

	if (!values[ACADEMIC_EMAIL_FIELD] && account?.email) {
		values[ACADEMIC_EMAIL_FIELD] = account.email;
	}

	return values;
}

/**
 * Writes the form back to PocketBase. Files are sent as multipart, which also
 * covers the plain fields, so there is only one code path either way.
 */
export async function saveProfile(
	userId: string,
	profileId: string | null,
	values: FormValues,
	files: Record<string, File | null>
): Promise<ProfilesResponse> {
	const body = new FormData();

	for (const field of registrationFields) {
		// Uploads travel in their own loop below; a notice has no answer and no
		// column behind it.
		if (field.kind === 'file' || field.kind === 'notice') continue;

		const value = values[field.name];

		if (field.kind === 'multiselect') {
			// An empty multi-select needs an explicit empty value, or PocketBase
			// leaves the previous selection in place.
			const selected = (value as string[]) ?? [];
			if (selected.length === 0) body.append(field.name, '');
			else selected.forEach((entry) => body.append(field.name, entry));
			continue;
		}

		if (field.name === PRIVACY_FIELD) {
			// Any instant will do: the server replaces it with its own clock, and
			// refuses to move it once it has been recorded.
			body.append(field.name, value ? new Date().toISOString() : '');
			continue;
		}

		body.append(
			field.name,
			value === true ? 'true' : value === false ? 'false' : String(value ?? '')
		);
	}

	for (const [name, file] of Object.entries(files)) {
		if (file) body.append(name, file);
	}

	if (profileId) {
		return pb.collection('profiles').update<ProfilesResponse>(profileId, body);
	}

	body.append('uid', userId);
	return pb.collection('profiles').create<ProfilesResponse>(body);
}

/**
 * Hands the application to the reviewers.
 *
 * Its own endpoint rather than a PATCH on `users.status`: the hook in
 * `extensions/hooks.go` refuses *every* status change a participant makes, so
 * that a field the collection rule cannot protect has exactly one door. The
 * server re-checks completeness behind it, so this can only ever move DRAFT to
 * PENDING.
 */
export async function submitApplication(): Promise<void> {
	await pb.send('/api/applications/submit', { method: 'POST' });
}

/**
 * Which visible fields are still blank. Mirrors the backend check purely so the
 * form can point at the gaps before a round trip — the server decides.
 */
export function missingFields(values: FormValues): FormField[] {
	return registrationFields.filter((field) => {
		if (!isFieldRequired(field, values) || !isFieldActive(field, values)) return false;
		const value = values[field.name];
		if (Array.isArray(value)) return value.length === 0;
		if (typeof value === 'boolean') return !value;
		return !value;
	});
}
