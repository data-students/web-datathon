<script lang="ts">
	/**
	 * One application, read by staff: the record in the middle of the review
	 * screen.
	 *
	 * It is laid out for deciding, not in the order the form asked. What a
	 * reviewer weighs sits in the first screen: who they are, what and where
	 * they study, whether they have done this before, their CV and links, and
	 * the three things they wrote. Everything else the form asked (shirt size,
	 * diet, consents) is folded underneath and comes from `registrationFields`,
	 * so a question added to the form shows up here without touching this file.
	 *
	 * Words come from the same dictionary the form renders from: a reviewer
	 * reads "Prefer not to say", not `PREFER_NOT_TO_SAY`.
	 *
	 * It has no decisions on it. The header is sticky and takes two snippets the
	 * screen fills: `above` for a notice about where the record was opened from,
	 * and `context` for who the applicant came with. `after` follows what the
	 * applicant wrote, for what staff wrote about it.
	 */
	import type { Snippet } from 'svelte';
	import { locale } from '$lib/i18n/index.svelte';
	import { registrationFields } from '$lib/config/registration';
	import { admin } from '$lib/content/admin';
	import { parseDate, standingOf, submittedOn, type Person } from '$lib/config/review';
	import { answered, countryName, optionLabel, questionLabel, readAnswer } from '$lib/answers';
	import { ProfilesParticipationOptions } from '$lib/utils/pocketbase-types';
	import Icon from '$lib/components/landing/Icon.svelte';
	import StatusPill from './StatusPill.svelte';
	import VoteTally from './VoteTally.svelte';

	let {
		person,
		oncv,
		above,
		context,
		after
	}: {
		person: Person;
		/** Opens the CV beside the record. Only offered when there is one. */
		oncv: () => void;
		above?: Snippet;
		context?: Snippet;
		/** Under the applicant's own words, before the folded remainder. */
		after?: Snippet;
	} = $props();

	const r = admin.record;
	const form = $derived(locale.t.portal.form);
	const profile = $derived(person.profile);
	const answers = $derived((profile ?? {}) as unknown as Record<string, unknown>);

	/** The questions the first screen answers on its own, in its own layout. */
	const SHOWN = new Set([
		'name',
		'birthdate',
		'country',
		'city',
		'study_level',
		'study_year',
		'university',
		'university_other',
		'degree_raw',
		'first_hackathon',
		'motivation',
		'skill_level',
		'projects',
		'cv',
		'linkedIn',
		'github'
	]);

	const TEXTS = ['motivation', 'skill_level', 'projects'] as const;

	const labelFor = (name: string) => questionLabel(form, name);
	const option = (name: string, value: unknown) => optionLabel(form, name, value);
	const read = (field: (typeof registrationFields)[number], value: unknown) =>
		readAnswer(form, field, value) || admin.applicant.fallbackMissing;

	/** Everything the form asked that the first screen does not show. */
	const rest = $derived(
		registrationFields
			.filter((field) => field.kind !== 'file' && field.kind !== 'notice' && !SHOWN.has(field.name))
			.map((field) => ({ field, value: answers[field.name] }))
			.filter(({ field, value }) => field.kind === 'checkbox' || answered(value))
	);

	/** Notes staff may need to act on, counted on the fold so it is opened. */
	const notes = $derived(
		['dietary_notes', 'accessibility_notes', 'comments'].filter((name) => answered(answers[name]))
			.length
	);

	const age = $derived.by(() => {
		if (!profile?.birthdate) return null;
		const born = parseDate(profile.birthdate);
		const now = new Date();
		let years = now.getFullYear() - born.getFullYear();
		if (
			now.getMonth() < born.getMonth() ||
			(now.getMonth() === born.getMonth() && now.getDate() < born.getDate())
		)
			years--;
		return years;
	});

	const country = $derived(profile?.country ? countryName(profile.country) : '');

	/** A university picked from the list, or the place they typed instead. */
	const place = $derived(
		profile?.university && profile.university !== 'OTHER'
			? option('university', profile.university)
			: profile?.university_other || ''
	);

	/** "Bachelor's degree · Year 3", or just the level for a graduate. */
	const level = $derived(
		[
			profile?.study_level
				? option('study_level', profile.study_level)
				: admin.applicant.fallbackMissing,
			profile?.study_year ? r.year(profile.study_year) : ''
		]
			.filter(Boolean)
			.join(' · ')
	);

	const joining = $derived(
		person.team
			? admin.register.inTeam
			: profile?.participation === ProfilesParticipationOptions.SOLO
				? admin.register.solo
				: admin.register.undecided
	);

	const links = $derived(
		[
			{ href: profile?.github, label: 'GitHub' },
			{ href: profile?.linkedIn, label: 'LinkedIn' }
		].filter((link): link is { href: string; label: string } => !!link.href)
	);

	const submitted = $derived(submittedOn(person.user));
	const fact = 'text-[0.75rem] text-ink-muted';
	const value = 'mt-0.5 text-[0.9375rem] leading-[1.35] break-words';
	const heading = 'mb-2.5 text-[0.75rem] font-medium tracking-[0.06em] text-ink-muted uppercase';
</script>

<header
	class="z-10 border-b lg:sticky lg:top-0 border-border-subtle bg-surface/95 backdrop-blur-[6px]"
>
	<div class="flex max-w-[62rem] flex-col gap-3 px-[clamp(1.25rem,3.4vw,3.25rem)] pt-5 pb-3">
		{@render above?.()}
		<div class="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
			<div class="min-w-0">
				<h2 class="text-[1.625rem] leading-[1.15] font-medium tracking-[-0.025em] text-balance">
					{profile?.name || admin.applicant.noName}
				</h2>
				<p
					class="mt-1.5 flex flex-wrap gap-x-3.5 gap-y-0.5 text-[0.84375rem] text-ink-muted tabular-nums"
				>
					{#if age !== null}<span>{r.age(age)}</span>{/if}
					{#if profile?.city || country}
						<span>{[profile?.city, country].filter(Boolean).join(', ')}</span>
					{/if}
					<a
						class="underline decoration-border-subtle underline-offset-[3px] hover:decoration-current"
						href="mailto:{person.user.email}">{person.user.email}</a
					>
					<span>{submitted ? r.sent(submitted) : admin.applicant.notSubmitted}</span>
				</p>
			</div>
			<div class="flex items-center gap-3.5">
				<VoteTally votes={person.votes} />
				<StatusPill status={standingOf(person)} />
			</div>
		</div>
		{@render context?.()}
	</div>
</header>

<div class="flex max-w-[62rem] flex-col gap-6 px-[clamp(1.25rem,3.4vw,3.25rem)] pt-6 pb-12">
	{#if profile}
		<div class="grid gap-x-10 gap-y-6 sm:grid-cols-2">
			<section>
				<h3 class={heading}>{r.studies}</h3>
				<dl class="grid grid-cols-2 gap-x-5 gap-y-3.5">
					<div>
						<dt class={fact}>{r.level}</dt>
						<dd class={value}>{level}</dd>
					</div>
					<div>
						<dt class={fact}>{r.where}</dt>
						<dd class={value}>{place || admin.applicant.fallbackMissing}</dd>
					</div>
					<div class="col-span-2">
						<dt class={fact}>{r.degree}</dt>
						<dd class={value}>
							{profile.degree_raw || admin.applicant.fallbackMissing}
							{#if profile.degree_field}
								<span
									class="mt-1 block w-fit rounded-full bg-teal-700/[0.08] px-2 py-px text-[0.71875rem] text-teal-700"
									title={r.fieldHint}
								>
									{admin.fields[profile.degree_field]}
								</span>
							{/if}
						</dd>
					</div>
				</dl>
			</section>

			<section>
				<h3 class={heading}>{r.experience}</h3>
				<dl class="grid grid-cols-2 gap-x-5 gap-y-3.5">
					<div>
						<dt class={fact}>{r.firstHackathon}</dt>
						<dd class={value}>
							{profile.first_hackathon
								? option('first_hackathon', profile.first_hackathon)
								: admin.applicant.fallbackMissing}
						</dd>
					</div>
					<div>
						<dt class={fact}>{r.joining}</dt>
						<dd class={value}>{joining}</dd>
					</div>
					<div class="col-span-2">
						<dt class={fact}>{r.links}</dt>
						<dd class="mt-1.5 flex flex-wrap gap-2">
							{#if profile.cv}
								<button
									type="button"
									onclick={oncv}
									class="inline-flex items-center gap-1.5 rounded-md border border-ink bg-ink px-2.5 py-1.5 text-[0.8125rem] text-white transition-colors duration-150 hover:bg-graphite"
								>
									<Icon name="file" size="0.9rem" />
									{r.readCv}
									<kbd
										class="rounded border border-current px-1 font-mono text-[0.625rem] opacity-70"
										>C</kbd
									>
								</button>
							{/if}
							{#each links as link (link.label)}
								<a
									href={link.href}
									target="_blank"
									rel="noopener noreferrer"
									class="inline-flex items-center gap-1.5 rounded-md border border-border-subtle bg-surface-raised px-2.5 py-1.5 text-[0.8125rem] transition-colors duration-150 hover:border-ink/25 hover:bg-surface"
								>
									{link.label}
									<Icon name="arrow-up-right" size="0.85rem" />
								</a>
							{/each}
							{#if !profile.cv && !links.length}
								<span class="py-1.5 text-[0.8125rem] text-ink-muted">{r.noLinks}</span>
							{/if}
						</dd>
					</div>
				</dl>
			</section>
		</div>

		<div class="flex flex-col gap-6">
			{#each TEXTS as name, index (name)}
				{@const text = answers[name] as string | undefined}
				<section class="max-w-[68ch]">
					<h3 class="mb-1.5 flex justify-between gap-3 text-[0.8125rem] font-medium text-ink-muted">
						{labelFor(name)}
						{#if text}
							<span class="font-mono text-[0.6875rem] font-normal tabular-nums opacity-75">
								{r.chars(text.length)}
							</span>
						{/if}
					</h3>
					{#if text}
						<p
							class="leading-[1.6] break-words whitespace-pre-line {index === 0
								? 'text-[1.0625rem]'
								: 'text-[0.96875rem]'}"
						>
							{text}
						</p>
					{:else}
						<p class="text-[0.875rem] text-ink-muted">{r.unanswered}</p>
					{/if}
				</section>
			{/each}
		</div>

		{@render after?.()}

		<details class="group border-t border-border-subtle pt-3">
			<summary
				class="flex cursor-pointer list-none items-center gap-1.5 text-[0.8125rem] text-ink-muted hover:text-ink [&::-webkit-details-marker]:hidden"
			>
				<Icon
					name="chevron-right"
					size="0.9rem"
					class="transition-transform duration-200 ease-out-expo group-open:rotate-90"
				/>
				{r.rest}
				{#if notes}<span class="text-signal-ink">· {r.notes(notes)}</span>{/if}
			</summary>
			<dl class="mt-4 grid gap-x-8 gap-y-3.5 sm:grid-cols-2 lg:grid-cols-3">
				{#each rest as { field, value: answer } (field.name)}
					<div class={field.kind === 'textarea' ? 'sm:col-span-2 lg:col-span-3' : ''}>
						<!-- Sentence case: several of these labels are whole sentences. -->
						<dt class="text-[0.75rem] leading-[1.35] text-ink-muted">{labelFor(field.name)}</dt>
						<dd class="mt-0.5 text-[0.875rem] leading-[1.45] break-words whitespace-pre-line">
							{read(field, answer)}
						</dd>
					</div>
				{/each}
			</dl>
		</details>
	{:else}
		<p class="text-[0.9375rem] text-ink-muted">{admin.applicant.noProfile}</p>
	{/if}
</div>
