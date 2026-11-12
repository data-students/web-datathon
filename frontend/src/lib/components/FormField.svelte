<script lang="ts">
	/**
	 * One question, in whichever control its answer needs.
	 *
	 * Shape comes from `$lib/config/registration.ts`, words from `$lib/i18n`
	 * keyed by the field's name. The component never contains a label, an option
	 * reading or a hint of its own — that is what keeps the form bilingual.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { pb } from '$lib/utils/pocketbase';
	import { openFile } from '$lib/files';
	import { countryList } from '$lib/config/countries';
	import { MINIMUM_AGE, type FormField } from '$lib/config/registration';
	import type { ProfilesResponse } from '$lib/utils/pocketbase-types';
	import { labelParts } from '$lib/labels';
	import { EMAILS } from '$lib/config/site';
	import Icon from '$lib/components/landing/Icon.svelte';
	import Combobox from '$lib/components/portal/Combobox.svelte';

	let {
		field,
		value = $bindable(),
		file = $bindable(null),
		invalid = false,
		required = field.required === true,
		profile = null,
		locked = false
	}: {
		field: FormField;
		value: unknown;
		file?: File | null;
		/** Marked by the page when a submit found this answer missing. */
		invalid?: boolean;
		/**
		 * Whether this answer is compulsory *given the rest of the form* — a few
		 * fields stop being so once another answer changes (see `isFieldRequired`).
		 * Decided by the page, which is what holds the other answers.
		 */
		required?: boolean;
		/** Needed to show a file that is already stored rather than only a new one. */
		profile?: ProfilesResponse | null;
		/**
		 * A consent the sent application carries: shown ticked and greyed, and
		 * not to be unticked here (see `consentLocked`).
		 */
		locked?: boolean;
	} = $props();

	const t = $derived(locale.t.portal.form);
	const copy = $derived(t.fields[field.name as keyof typeof t.fields]);
	const label = $derived(copy?.label ?? field.name);
	const help = $derived(field.help && copy && 'help' in copy ? copy.help : '');

	const id = $derived(`field-${field.name}`);
	const helpId = $derived(help ? `${id}-help` : '');
	const errorId = $derived(`${id}-error`);
	// The error is named before the hint: what is wrong matters more than the
	// advice that was already on screen when it went wrong.
	const describedBy = $derived(
		[invalid ? errorId : '', helpId].filter(Boolean).join(' ') || undefined
	);

	/**
	 * `required` is a fact about the answer, and until now it was carried only by
	 * an `aria-hidden` asterisk — visible to everyone except the people who most
	 * need to be told which of twenty-eight questions they cannot skip.
	 */
	const requiredFlag = $derived(required ? true : undefined);

	const labelSegments = $derived(labelParts(label, t.policy));

	/** Named in the reader's own language, and re-sorted when they switch it. */
	const countries = $derived(
		countryList(locale.current).map(({ code, name, search }) => ({
			value: code,
			label: name,
			search
		}))
	);

	/** The reading of a stored option value, falling back to the value itself. */
	const optionMap = $derived(
		(t.options as Record<string, Record<string, string> | undefined>)[field.name]
	);
	const read = (option: string) => optionMap?.[option] ?? option;

	/**
	 * The comp asks for a birthdate as day / month / year, and it is right to.
	 * A native date input renders in the *browser's* locale, so a Catalan page on
	 * an en-US Chrome asks for 03/14/2002 — and the one date on this form decides
	 * whether somebody is old enough to enter. Three explicit parts are
	 * unambiguous in every locale.
	 *
	 * The three parts are the component's own state, not a reading of `value`.
	 * Read off `value` they could not survive being chosen: `value` is only
	 * written once all three are set, so the first two choices wrote `''` over
	 * `''` — no change, no repaint — and the selects went on showing answers the
	 * form no longer held. The field looked complete, `birthdate` stayed empty,
	 * and since it is required nobody could send their registration at all.
	 */
	let dateParts = $state({ year: '', month: '', day: '' });

	/**
	 * The date `dateParts` was last seeded from, or last wrote. It is what tells
	 * the profile arriving from the server apart from this component's own
	 * writes, so a load reseeds the selects and a choice does not undo itself.
	 */
	let seeded = '';

	$effect(() => {
		const iso = typeof value === 'string' ? value.slice(0, 10) : '';
		if (iso === seeded) return;
		seeded = iso;
		const [year = '', month = '', day = ''] = iso.split('-');
		dateParts = { year, month, day };
	});

	const thisYear = new Date().getFullYear();
	// Starts at the newest year that can still satisfy the age rule: offering
	// 2009–2011 only invited an answer the server was always going to refuse.
	const years = Array.from({ length: 66 }, (_, i) => String(thisYear - MINIMUM_AGE - i));
	const months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
	// Length follows the chosen month and year, so 31 February is never offered
	// and a stored 31st is dropped rather than silently kept when the month
	// changes under it.
	const days = $derived.by(() => {
		const { year, month } = dateParts;
		const count = year && month ? new Date(Number(year), Number(month), 0).getDate() : 31;
		return Array.from({ length: count }, (_, i) => String(i + 1).padStart(2, '0'));
	});

	/**
	 * Written back only once all three are chosen: a half-built date would be
	 * stored as a real one, and `missingFields` would stop reporting it. The
	 * parts keep every choice either way, so a half-built date stays on screen.
	 */
	function setDatePart(part: 'year' | 'month' | 'day', next: string) {
		const parts = { ...dateParts, [part]: next };

		if (parts.year && parts.month && parts.day) {
			const lastDay = new Date(Number(parts.year), Number(parts.month), 0).getDate();
			if (Number(parts.day) > lastDay) parts.day = '';
		}

		dateParts = parts;
		seeded =
			parts.year && parts.month && parts.day ? `${parts.year}-${parts.month}-${parts.day}` : '';
		value = seeded;
	}

	/** A file already on the record, so the field is not blank on a re-edit. */
	const storedName = $derived(
		(profile?.[field.name as keyof ProfilesResponse] as string | undefined) || ''
	);
	const storedUrl = $derived(profile && storedName ? pb.files.getURL(profile, storedName) : '');
	const isImage = $derived(field.accept?.includes('image') ?? false);

	/**
	 * For a file question, `value` carries whether there *is* a file — the stored
	 * name, the name of one just picked, or empty once it is taken off. The bytes
	 * travel in `file`; this is what the form's own rules read.
	 *
	 * They have to read something. `consent_cv_sponsors` appears `when` there is
	 * a CV, and a CV chosen but not yet saved lives only in `file`, so the tick
	 * box stayed hidden, the applicant submitted, and the server refused them for
	 * a consent the form had never offered. Re-seeding does not happen on a save
	 * either, so the dead end was permanent.
	 */
	const hasFile = $derived(!!file || !!(value && storedName));

	function pickFile(chosen: File | null) {
		file = chosen;
		value = chosen ? chosen.name : storedName;
	}

	/** Takes the answer off: a pending pick, or a file already on the record. */
	function clearFile() {
		file = null;
		// Empty tells saveProfile to clear the stored file, and tells every rule
		// that this question is unanswered again.
		value = '';
	}

	function toggleOption(option: string, checked: boolean) {
		const current = (value as string[]) ?? [];
		value = checked ? [...current, option] : current.filter((entry) => entry !== option);
	}
</script>

<div class="flex flex-col gap-2">
	{#if field.kind === 'notice'}
		<!-- Told, not asked. It sits in the consents section because that is where
		     somebody reads what they are agreeing to, but it takes no answer and
		     has no column behind it. -->
		<p class="rounded-tile bg-paper-sunk p-5 text-[0.9375rem] leading-snug text-graphite">
			{#each labelSegments as segment, i (i)}{#if segment.href}<a
						href={segment.href}
						class="text-teal-700 underline">{segment.text}</a
					>{:else}{segment.text}{/if}{/each}
		</p>
	{:else if field.kind === 'checkbox'}
		<label
			class="flex items-start gap-3 text-[0.9375rem] leading-snug {locked
				? 'cursor-not-allowed text-slate'
				: 'text-graphite'}"
		>
			<input
				{id}
				type="checkbox"
				bind:checked={value as boolean}
				disabled={locked}
				aria-invalid={invalid ? 'true' : undefined}
				aria-required={requiredFlag}
				aria-describedby={locked ? `${id}-locked` : describedBy}
				class="check mt-0.5 disabled:cursor-not-allowed disabled:opacity-60"
			/>
			<span>
				{#each labelSegments as segment, i (i)}{#if segment.href}<a
							href={segment.href}
							target="_blank"
							rel="noreferrer"
							class="text-teal-700 underline">{segment.text}</a
						>{:else}{segment.text}{/if}{/each}{#if required}<span
						class="text-teal-700"
						aria-hidden="true"
					>
						*</span
					>{/if}
			</span>
		</label>
		{#if locked}
			<p id="{id}-locked" class="mt-2 pl-8 text-[0.8125rem] leading-snug text-slate">
				{t.consentLocked(EMAILS.registrations)}
			</p>
		{/if}
	{:else if field.kind === 'select' && field.display === 'radio'}
		<!-- The group carries the state, because no single radio is the one that is
		     wrong — the unanswered question is. -->
		<fieldset
			role="radiogroup"
			aria-invalid={invalid ? 'true' : undefined}
			aria-required={requiredFlag}
			aria-describedby={describedBy}
		>
			<legend class="text-[0.9375rem] text-graphite">
				{label}{#if required}<span class="text-teal-700" aria-hidden="true"> *</span>{/if}
			</legend>
			<div class="mt-3 flex flex-wrap gap-x-6 gap-y-2">
				{#each field.options ?? [] as option, index (option)}
					<label class="check-row text-[0.9375rem] text-slate">
						<!-- The first radio carries the field id so the group can be reached
						     from the missing-answers list, the same as every other control. -->
						<input
							id={index === 0 ? id : undefined}
							type="radio"
							name={field.name}
							value={option}
							checked={value === option}
							onchange={() => (value = option)}
							class="check"
						/>
						{read(option)}
					</label>
				{/each}
			</div>
		</fieldset>
	{:else if field.kind === 'multiselect'}
		<fieldset aria-describedby={describedBy}>
			<legend class="text-[0.9375rem] text-graphite">{label}</legend>
			<div class="mt-3 flex flex-wrap gap-x-6 gap-y-2">
				{#each field.options ?? [] as option (option)}
					<label class="check-row text-[0.9375rem] text-slate">
						<input
							type="checkbox"
							checked={((value as string[]) ?? []).includes(option)}
							onchange={(event) => toggleOption(option, event.currentTarget.checked)}
							class="check"
						/>
						{read(option)}
					</label>
				{/each}
			</div>
		</fieldset>
	{:else}
		<label for={id} class="text-[0.9375rem] text-graphite">
			{label}{#if required}<span class="text-teal-700" aria-hidden="true"> *</span>{/if}
		</label>

		{#if field.kind === 'select'}
			<div class="relative max-w-md">
				<select
					{id}
					bind:value
					aria-invalid={invalid ? 'true' : undefined}
					aria-required={requiredFlag}
					aria-describedby={describedBy}
					class="input w-full appearance-none pr-10"
				>
					<option value="">{t.none}</option>
					{#each field.options ?? [] as option (option)}
						<option value={option}>{read(option)}</option>
					{/each}
				</select>
				<span
					class="pointer-events-none absolute inset-y-0 right-4 grid place-items-center text-slate"
					aria-hidden="true"
				>
					<Icon name="chevron-down" size="1rem" />
				</span>
			</div>
		{:else if field.kind === 'country'}
			<Combobox
				{id}
				bind:value={value as string | undefined}
				options={countries}
				placeholder={t.searchCountry}
				empty={t.noMatches}
				{invalid}
				{required}
				{describedBy}
			/>
		{:else if field.kind === 'textarea'}
			<!-- Wider than a single-line answer, because these are paragraphs, but
			     still to a measure. Uncapped it ran the full card at ~99 characters
			     a line, which is past the point where a line is comfortable to read
			     back, and it sat beside 45-character fields with nothing explaining
			     the jump. -->
			<textarea
				{id}
				bind:value={value as string}
				maxlength={field.maxLength}
				aria-invalid={invalid ? 'true' : undefined}
				aria-required={requiredFlag}
				aria-describedby={describedBy}
				class="input w-full max-w-2xl"
			></textarea>
		{:else if field.kind === 'file'}
			<div class="flex flex-wrap items-center gap-3">
				{#if isImage && (file || (value && storedUrl))}
					<img
						src={file ? URL.createObjectURL(file) : storedUrl}
						alt=""
						class="size-16 rounded-full object-cover"
						width="64"
						height="64"
					/>
				{/if}

				<label
					class="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-teal-700 px-4 text-[0.8125rem] font-medium text-white transition-colors hover:bg-teal-600"
				>
					<Icon name="upload" size="0.95rem" />
					{t.file.upload}
					<input
						{id}
						type="file"
						accept={field.accept}
						aria-describedby={describedBy}
						onchange={(event) => pickFile(event.currentTarget.files?.[0] ?? null)}
						class="sr-only"
					/>
				</label>

				{#if file}
					<span class="inline-flex items-center gap-2 text-[0.875rem] text-slate">
						<Icon name="file" size="0.95rem" />
						{file.name}
					</span>
				{:else if value && storedName && profile}
					<!-- The CV is a protected file: the token it needs is fetched at the
					     click, so this cannot be a plain link (see $lib/files). -->
					<button
						type="button"
						onclick={() => openFile(profile, storedName)}
						class="inline-flex items-center gap-2 text-[0.875rem] text-teal-700 hover:underline"
					>
						<Icon name="file" size="0.95rem" />
						{storedName}
					</button>
				{/if}

				<!-- Offered for a file already on the record as much as for one just
				     picked. Without it an upload was final: a CV attached by mistake
				     could not be taken off, and the consent it drags in with it could
				     not be withdrawn either. -->
				{#if hasFile}
					<button
						type="button"
						onclick={clearFile}
						class="text-[0.8125rem] text-teal-700 hover:underline"
					>
						{t.file.remove}
					</button>
				{/if}
			</div>
		{:else if field.kind === 'date'}
			<!-- PocketBase stores "2002-03-14 00:00:00.000Z"; only the date half
				     travels, and it is assembled from the three parts below. -->
			<div class="flex flex-wrap gap-3">
				{#each [{ key: 'day', list: days, label: t.date.day, id }, { key: 'month', list: months, label: t.date.month, id: `${id}-month` }, { key: 'year', list: years, label: t.date.year, id: `${id}-year` }] as part (part.key)}
					<span class="flex flex-col gap-1.5">
						<label for={part.id} class="kicker text-slate">{part.label}</label>
						<select
							id={part.id}
							value={dateParts[part.key as 'day' | 'month' | 'year']}
							onchange={(event) =>
								setDatePart(part.key as 'day' | 'month' | 'year', event.currentTarget.value)}
							aria-invalid={invalid ? 'true' : undefined}
							aria-required={requiredFlag}
							aria-describedby={describedBy}
							class="input w-[5.5rem] appearance-none text-center tabular-nums"
						>
							<option value="">--</option>
							{#each part.list as option (option)}
								<option value={option}>{option}</option>
							{/each}
						</select>
					</span>
				{/each}
			</div>
		{:else}
			<input
				{id}
				type={field.kind === 'email' ? 'email' : field.kind === 'url' ? 'url' : 'text'}
				bind:value={value as string}
				maxlength={field.maxLength}
				aria-invalid={invalid ? 'true' : undefined}
				aria-required={requiredFlag}
				aria-describedby={describedBy}
				class="input w-full max-w-md"
			/>
		{/if}
	{/if}

	{#if invalid}
		<p id={errorId} class="field-error">{t.requiredError}</p>
	{/if}

	{#if help}
		<p id="{id}-help" class="text-[0.875rem] text-slate">{help}</p>
	{/if}
</div>
