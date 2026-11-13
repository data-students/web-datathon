<script lang="ts">
	/**
	 * Everyone who ever signed up: searchable, filterable, sortable.
	 *
	 * It answers the lookups that interrupt reviewing ("did we already turn them
	 * down?", "how many from the UPC?"). Pressing a row hands the person to the
	 * screen, which opens them beside the list; the list is left exactly as it
	 * was. It shows no record of its own, so there is one reader of an
	 * application, not two.
	 *
	 * The status counts are the filter: pressing one narrows the table, so the
	 * number and the control are the same object. The degree is shown as typed,
	 * with the field the server read off it underneath, because the reading is
	 * an estimate and staff should be able to see what it was made from.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { admin } from '$lib/content/admin';
	import {
		AMBIGUOUS,
		nameOf,
		parseDate,
		standingOf,
		submittedOn,
		type Person
	} from '$lib/config/review';
	import {
		ProfilesDegreeFieldOptions,
		ProfilesGenderOptions,
		ProfilesParticipationOptions,
		ProfilesStudyLevelOptions,
		UsersStatusOptions
	} from '$lib/utils/pocketbase-types';
	import { exportApplications } from '$lib/export';
	import Icon from '$lib/components/landing/Icon.svelte';
	import StatusPill from './StatusPill.svelte';
	import VoteTally from './VoteTally.svelte';

	let {
		people,
		currentId = null,
		onopen
	}: {
		people: Person[];
		/** The person open beside the list, marked on their row. */
		currentId?: string | null;
		onopen: (userId: string) => void;
	} = $props();

	/** Every standing a person can be in, in the order an application moves. */
	const STANDINGS = [
		UsersStatusOptions.PENDING,
		UsersStatusOptions.ACCEPTED,
		AMBIGUOUS,
		UsersStatusOptions.DECLINED,
		UsersStatusOptions.VERIFIED,
		UsersStatusOptions.REJECTED,
		UsersStatusOptions.WAITLIST,
		UsersStatusOptions.WITHDRAWN,
		UsersStatusOptions.DRAFT
	];

	type SortKey =
		| 'name'
		| 'university'
		| 'degree'
		| 'year'
		| 'team'
		| 'status'
		| 'votes'
		| 'submitted'
		| 'attendance';
	type TeamFilter = '' | 'TEAM' | 'SOLO' | 'NONE';
	type AttendanceFilter = '' | 'IN' | 'OUT';

	let standing = $state('');
	let search = $state('');
	let field = $state('');
	let university = $state('');
	let team = $state<TeamFilter>('');
	let level = $state('');
	let gender = $state('');
	let attendance = $state<AttendanceFilter>('');
	let sortKey = $state<SortKey>('submitted');
	let descending = $state(true);

	const universities = locale.t.portal.form.options.university as Record<string, string>;

	/** Where somebody studies: a listed university, or the place they typed. */
	const placeOf = (person: Person): string => {
		const picked = person.profile?.university;
		if (picked && picked !== 'OTHER') return picked;
		return person.profile?.university_other?.trim() ?? '';
	};

	const situation = (person: Person): TeamFilter =>
		person.team
			? 'TEAM'
			: person.profile?.participation === ProfilesParticipationOptions.SOLO
				? 'SOLO'
				: 'NONE';

	const checkedIn = (person: Person): AttendanceFilter => (person.attendedAt ? 'IN' : 'OUT');

	/** What each column sorts on. An empty string is "no answer" and sinks. */
	const sortValue: Record<SortKey, (person: Person) => string | number> = {
		name: (person) => nameOf(person).toLowerCase(),
		university: (person) => placeOf(person).toLowerCase(),
		degree: (person) => (person.profile?.degree_raw ?? '').toLowerCase(),
		year: (person) => person.profile?.study_year ?? '',
		team: (person) => (person.team?.name ?? '').toLowerCase(),
		status: (person) => STANDINGS.indexOf(standingOf(person)),
		votes: (person) => person.votes.for - person.votes.against,
		submitted: (person) => person.user.submitted_at,
		attendance: (person) => person.attendedAt ?? ''
	};

	function sortBy(key: SortKey) {
		if (sortKey === key) descending = !descending;
		else {
			sortKey = key;
			// Dates and vote balances read largest first; words from A.
			descending = key === 'submitted' || key === 'votes' || key === 'attendance';
		}
	}

	const counts = $derived(
		new Map(STANDINGS.map((s) => [s, people.filter((person) => standingOf(person) === s).length]))
	);

	const places = $derived(
		[...new Set(people.map(placeOf).filter(Boolean))].sort((a, b) =>
			(universities[a] ?? a).localeCompare(universities[b] ?? b)
		)
	);

	const shown = $derived.by(() => {
		const needle = search.trim().toLowerCase();
		const rows = people.filter(
			(person) =>
				(!standing || standingOf(person) === standing) &&
				(!field || person.profile?.degree_field === field) &&
				(!university || placeOf(person) === university) &&
				(!team || situation(person) === team) &&
				(!attendance || checkedIn(person) === attendance) &&
				(!level || person.profile?.study_level === level) &&
				(!gender || person.profile?.gender === gender) &&
				(!needle ||
					`${nameOf(person)} ${person.user.email} ${person.profile?.degree_raw ?? ''} ${person.team?.name ?? ''}`
						.toLowerCase()
						.includes(needle))
		);
		const value = sortValue[sortKey];
		return rows.sort((a, b) => {
			const [left, right] = [value(a), value(b)];
			if (left === '' || right === '') return (left === '' ? 1 : 0) - (right === '' ? 1 : 0);
			const order = left < right ? -1 : left > right ? 1 : 0;
			return descending ? -order : order;
		});
	});

	/** The ids on screen, in order: what moving to the next person walks through. */
	export const order = (): string[] => shown.map((person) => person.user.id);

	const filtered = $derived(
		!!(standing || search || field || university || team || attendance || level || gender)
	);

	let body = $state<HTMLElement | null>(null);

	// Moving through people from the record keeps their row in view.
	$effect(() => {
		if (currentId)
			body?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
	});

	let exportError = $state('');

	function save() {
		exportError = '';
		try {
			exportApplications(people, locale.t.portal.form);
		} catch {
			exportError = admin.exporting.failed;
		}
	}

	function clear() {
		standing = search = field = university = level = gender = '';
		team = '';
		attendance = '';
	}

	const ariaSort = (key: SortKey) =>
		sortKey === key ? (descending ? 'descending' : 'ascending') : undefined;

	const chip =
		'rounded-full border border-border-subtle bg-surface-raised px-3 py-1 text-[0.8125rem] text-ink-muted transition-colors duration-150 hover:border-ink/25 hover:text-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white';
	const select =
		'max-w-full rounded-md border border-border-subtle bg-surface-raised py-1.5 pr-8 pl-2.5 text-[0.84375rem]';
	const th = 'h-10 px-3.5 font-medium whitespace-nowrap';
	const cell = 'px-3.5 py-2.5';
</script>

{#snippet sortable(key: SortKey, label: string)}
	<button
		type="button"
		onclick={() => sortBy(key)}
		aria-label={admin.register.sortBy.replace('{column}', label)}
		class="inline-flex items-center gap-1 tracking-[0.05em] uppercase transition-colors duration-150 hover:text-ink {sortKey ===
		key
			? 'text-ink'
			: ''}"
	>
		{label}
		<Icon
			name="chevron-down"
			size="0.75rem"
			class="transition-transform duration-150 {sortKey === key
				? descending
					? ''
					: 'rotate-180'
				: 'opacity-0'}"
		/>
	</button>
{/snippet}

<div class="flex flex-col gap-3.5">
	<div class="flex flex-wrap gap-1" role="group" aria-label={admin.register.columns.status}>
		<button
			type="button"
			class={chip}
			aria-pressed={standing === ''}
			onclick={() => (standing = '')}
		>
			{admin.register.all}<span class="ml-1.5 tabular-nums opacity-70">{people.length}</span>
		</button>
		{#each STANDINGS as s (s)}
			<button
				type="button"
				class={chip}
				aria-pressed={standing === s}
				onclick={() => (standing = standing === s ? '' : s)}
			>
				{admin.register.standings[s as keyof typeof admin.register.standings]}<span
					class="ml-1.5 tabular-nums opacity-70">{counts.get(s)}</span
				>
			</button>
		{/each}
	</div>

	<div class="flex flex-wrap items-center gap-2.5">
		<label class="relative min-w-0 flex-[1_1_16rem] sm:max-w-[22rem]">
			<span class="sr-only">{admin.register.searchLabel}</span>
			<Icon
				name="search"
				size="0.95rem"
				class="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-ink-muted"
			/>
			<input
				type="search"
				bind:value={search}
				placeholder={admin.register.search}
				class="w-full rounded-md border border-border-subtle bg-surface-raised py-1.5 pr-2.5 pl-8 text-[0.875rem] placeholder:text-ink-muted"
			/>
		</label>
		<label>
			<span class="sr-only">{admin.register.fieldLabel}</span>
			<select bind:value={field} class={select}>
				<option value="">{admin.register.anyField}</option>
				{#each Object.values(ProfilesDegreeFieldOptions) as option (option)}
					<option value={option}>{admin.fields[option]}</option>
				{/each}
			</select>
		</label>
		<label>
			<span class="sr-only">{admin.register.levelLabel}</span>
			<select bind:value={level} class={select}>
				<option value="">{admin.register.anyLevel}</option>
				{#each Object.values(ProfilesStudyLevelOptions) as option (option)}
					<option value={option}>{locale.t.portal.form.options.study_level[option]}</option>
				{/each}
			</select>
		</label>
		<label>
			<span class="sr-only">{admin.register.genderLabel}</span>
			<select bind:value={gender} class={select}>
				<option value="">{admin.register.anyGender}</option>
				{#each Object.values(ProfilesGenderOptions) as option (option)}
					<option value={option}>{locale.t.portal.form.options.gender[option]}</option>
				{/each}
			</select>
		</label>
		<label>
			<span class="sr-only">{admin.register.universityLabel}</span>
			<select bind:value={university} class={select}>
				<option value="">{admin.register.anyUniversity}</option>
				{#each places as place (place)}
					<option value={place}>{universities[place] ?? place}</option>
				{/each}
			</select>
		</label>
		<label>
			<span class="sr-only">{admin.register.teamLabel}</span>
			<select bind:value={team} class={select}>
				<option value="">{admin.register.anyTeam}</option>
				<option value="TEAM">{admin.register.inTeam}</option>
				<option value="SOLO">{admin.register.solo}</option>
				<option value="NONE">{admin.register.undecided}</option>
			</select>
		</label>
		<label>
			<span class="sr-only">{admin.register.attendanceLabel}</span>
			<select bind:value={attendance} class={select}>
				<option value="">{admin.register.anyAttendance}</option>
				<option value="IN">{admin.register.checkedIn}</option>
				<option value="OUT">{admin.register.notCheckedIn}</option>
			</select>
		</label>
		<p class="ml-auto text-[0.8125rem] text-ink-muted tabular-nums">
			{admin.register.counts(shown.length, people.length)}
		</p>
		<!-- Everybody, whatever the filters say: the spreadsheet is for working
		     the data elsewhere, where filtering is the spreadsheet's job. -->
		<button
			type="button"
			onclick={save}
			disabled={!people.length}
			title={admin.exporting.hint}
			class="inline-flex items-center gap-2 rounded-md border border-border-subtle bg-surface-raised px-3 py-1.5 text-[0.84375rem] transition-colors duration-150 hover:border-ink/25 hover:bg-surface disabled:opacity-50"
		>
			<Icon name="download" size="0.95rem" />
			{admin.exporting.button}
		</button>
	</div>
	{#if exportError}
		<p class="text-[0.8125rem] text-danger" role="alert">{exportError}</p>
	{/if}

	<div class="overflow-x-auto rounded-[10px] border border-border-subtle bg-surface-raised">
		<table class="w-full text-left text-[0.875rem]">
			<thead class="border-b border-border-subtle text-[0.75rem] text-ink-muted">
				<tr>
					<th class={th} aria-sort={ariaSort('name')}>
						{@render sortable('name', admin.register.columns.name)}
					</th>
					<th class="{th} hidden md:table-cell" aria-sort={ariaSort('university')}>
						{@render sortable('university', admin.register.columns.university)}
					</th>
					<th class="{th} hidden lg:table-cell" aria-sort={ariaSort('degree')}>
						{@render sortable('degree', admin.register.columns.degree)}
					</th>
					<th class="{th} hidden lg:table-cell" aria-sort={ariaSort('year')}>
						{@render sortable('year', admin.register.columns.year)}
					</th>
					<th class="{th} hidden md:table-cell" aria-sort={ariaSort('team')}>
						{@render sortable('team', admin.register.columns.team)}
					</th>
					<th class={th} aria-sort={ariaSort('status')}>
						{@render sortable('status', admin.register.columns.status)}
					</th>
					<th class={th} aria-sort={ariaSort('votes')}>
						{@render sortable('votes', admin.register.columns.votes)}
					</th>
					<th class="{th} hidden xl:table-cell" aria-sort={ariaSort('submitted')}>
						{@render sortable('submitted', admin.register.columns.submitted)}
					</th>
					<th class="{th} hidden sm:table-cell" aria-sort={ariaSort('attendance')}>
						{@render sortable('attendance', admin.register.columns.attendance)}
					</th>
				</tr>
			</thead>
			<tbody bind:this={body}>
				{#each shown as person (person.user.id)}
					{@const profile = person.profile}
					<tr
						aria-current={currentId === person.user.id ? 'true' : undefined}
						class="cursor-pointer scroll-mt-16 border-b border-paper-sunk transition-colors duration-150 last:border-0 hover:bg-surface aria-[current]:bg-teal-700/[0.08]"
						onclick={() => onopen(person.user.id)}
					>
						<td class={cell}>
							<!-- The name is the row's real control, for keyboard and screen reader;
							     the row-wide click is a convenience for the mouse. -->
							<button
								type="button"
								onclick={(event) => {
									event.stopPropagation();
									onopen(person.user.id);
								}}
								class="text-left font-medium hover:underline hover:underline-offset-[3px]"
							>
								{profile?.name || admin.applicant.noName}
							</button>
							<span class="block text-[0.78125rem] text-ink-muted">{person.user.email}</span>
						</td>
						<td class="{cell} hidden md:table-cell">
							{placeOf(person) || admin.applicant.fallbackMissing}
						</td>
						<td class="{cell} hidden max-w-[18rem] lg:table-cell">
							{profile?.degree_raw || admin.applicant.fallbackMissing}
							{#if profile?.degree_field}
								<span
									class="mt-0.5 block w-fit rounded-full bg-teal-700/[0.08] px-2 py-px text-[0.71875rem] text-teal-700"
									title={admin.record.fieldHint}
								>
									{admin.fields[profile.degree_field]}
								</span>
							{/if}
						</td>
						<td class="{cell} hidden text-ink-muted tabular-nums lg:table-cell">
							{profile?.study_year || admin.applicant.fallbackMissing}
						</td>
						<td class="{cell} hidden md:table-cell">
							{#if person.team}
								{person.team.name}
							{:else}
								<span class="text-ink-muted">
									{situation(person) === 'SOLO'
										? admin.register.solo
										: admin.applicant.fallbackMissing}
								</span>
							{/if}
						</td>
						<td class={cell}><StatusPill status={standingOf(person)} size="sm" /></td>
						<td class="{cell} whitespace-nowrap"><VoteTally votes={person.votes} /></td>
						<td class="{cell} hidden whitespace-nowrap text-ink-muted tabular-nums xl:table-cell">
							{submittedOn(person.user) || admin.applicant.fallbackMissing}
						</td>
						<td class="{cell} hidden sm:table-cell">
							{#if person.attendedAt}
								<span
									class="inline-flex items-center gap-1.5 text-teal-700"
									title={parseDate(person.attendedAt).toLocaleString('en-GB')}
								>
									<Icon name="check" size="0.9rem" />
									{admin.register.checkedIn}
								</span>
							{:else}
								<span class="text-ink-muted">{admin.applicant.fallbackMissing}</span>
							{/if}
						</td>
					</tr>
				{:else}
					<tr>
						<td colspan="9" class="px-4 py-12 text-center">
							<p class="text-[0.9375rem] text-ink-muted">{admin.register.empty}</p>
							{#if filtered}
								<button
									type="button"
									onclick={clear}
									class="mt-3 rounded-md border border-border-subtle px-3 py-1.5 text-[0.875rem] transition-colors duration-150 hover:border-ink/25 hover:bg-surface"
								>
									{admin.register.clear}
								</button>
							{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>
