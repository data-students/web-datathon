<script lang="ts">
	/**
	 * One application, read by staff.
	 *
	 * The queue and the register both need the whole record, so there is one of
	 * these rather than two that drift. It renders from `registrationFields` in
	 * the order the applicant answered them, and takes its labels and option
	 * readings from the same dictionary the form itself renders from — a reviewer
	 * should see "Prefer not to say", not `PREFER_NOT_TO_SAY`, and neither this
	 * file nor the form should own a second copy of that mapping.
	 *
	 * It has no decisions on it. What staff may do with an application depends on
	 * where they are looking at it from, so the buttons belong to the screen.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { registrationFields } from '$lib/config/registration';
	import { admin } from '$lib/content/admin';
	import { submittedOn } from '$lib/config/review';
	import { openFile } from '$lib/files';
	import type { ProfilesResponse, UsersResponse } from '$lib/utils/pocketbase-types';
	import Icon from '$lib/components/landing/Icon.svelte';
	import StatusPill from './StatusPill.svelte';

	let {
		user,
		profile
	}: {
		user: UsersResponse;
		profile: ProfilesResponse | null;
	} = $props();

	const form = $derived(locale.t.portal.form);

	/**
	 * The form fills `{privacy}` and `{terms}` with links to the two documents.
	 * Staff read the same sentence without the links, so the same words go in
	 * rather than the raw tokens leaking into the record.
	 */
	const labelFor = (name: string) =>
		(form.fields[name as keyof typeof form.fields]?.label ?? name)
			.replace('{privacy}', form.policy.privacy)
			.replace('{terms}', form.policy.terms);

	const readOption = (fieldName: string, value: string) => {
		const map = (form.options as Record<string, Record<string, string> | undefined>)[fieldName];
		return map?.[value] ?? value;
	};

	const read = (field: (typeof registrationFields)[number], value: unknown): string => {
		// An unticked box is not a refusal: most consents are only asked when they
		// apply (catering with a dietary need, sponsors with a CV), and every one
		// that is asked is required. "No" read as a refusal that never happened.
		if (field.kind === 'checkbox') return value ? 'Yes' : admin.applicant.fallbackMissing;
		if (Array.isArray(value))
			return value.length
				? value.map((v) => readOption(field.name, String(v))).join(', ')
				: admin.applicant.fallbackMissing;
		if (field.options && typeof value === 'string') return readOption(field.name, value);
		return String(value ?? admin.applicant.fallbackMissing);
	};

	/** Answered fields only: an empty optional question is noise in a queue. */
	const answers = $derived(
		profile
			? registrationFields
					.filter((field) => field.kind !== 'file')
					.map((field) => ({
						field,
						value: (profile as unknown as Record<string, unknown>)[field.name]
					}))
					.filter(
						({ field, value }) =>
							field.kind === 'checkbox' ||
							(value !== undefined &&
								value !== null &&
								value !== '' &&
								!(Array.isArray(value) && value.length === 0))
					)
			: []
	);

	const submitted = $derived(submittedOn(user));
</script>

<article class="rounded-lg border border-border-subtle bg-surface-raised">
	<header class="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 p-5 sm:p-6">
		<div class="min-w-0">
			<h2 class="text-[1.25rem] leading-tight font-medium tracking-[-0.01em]">
				{profile?.name || admin.applicant.noName}
			</h2>
			<p class="mt-1 truncate text-[0.875rem] text-ink-muted">
				<a
					class="underline decoration-border-subtle underline-offset-2 hover:decoration-current"
					href="mailto:{user.email}"
				>
					{user.email}
				</a>
				<span aria-hidden="true"> · </span>
				<span class="tabular-nums">
					{submitted ? `${admin.applicant.submitted} ${submitted}` : admin.applicant.notSubmitted}
				</span>
			</p>
		</div>
		<StatusPill status={user.status} />
	</header>

	{#if profile}
		<dl class="grid gap-x-8 gap-y-4 border-t border-border-subtle p-5 sm:grid-cols-2 sm:p-6">
			{#each answers as { field, value } (field.name)}
				<div class={field.kind === 'textarea' ? 'sm:col-span-2' : ''}>
					<!-- Sentence case, not caps: several of these labels are whole
					     sentences, and a sentence in small caps is a wall. -->
					<dt class="text-[0.8125rem] leading-[1.35] text-ink-muted">{labelFor(field.name)}</dt>
					<dd class="mt-1 text-[0.9375rem] leading-[1.5] break-words whitespace-pre-line">
						{read(field, value)}
					</dd>
				</div>
			{/each}
		</dl>

		{#if profile.cv}
			<div class="border-t border-border-subtle p-5 sm:p-6">
				<!-- A button, not a link: the CV is a protected file, and the token it
				     needs is fetched at the click (see $lib/files). -->
				<button
					type="button"
					onclick={() => openFile(profile, profile.cv)}
					class="inline-flex items-center gap-2 rounded-md border border-border-subtle px-3 py-2 text-[0.875rem] transition-colors duration-150 hover:border-ink/25 hover:bg-surface"
				>
					<Icon name="file" size="1rem" />
					{admin.applicant.openCV}
					<Icon name="arrow-up-right" size="0.875rem" />
				</button>
			</div>
		{/if}
	{:else}
		<p class="border-t border-border-subtle p-5 text-[0.9375rem] text-ink-muted sm:p-6">
			{admin.register.noProfile}
		</p>
	{/if}
</article>
