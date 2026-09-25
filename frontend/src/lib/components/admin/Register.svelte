<script lang="ts">
	/**
	 * Everyone who ever signed up, filterable.
	 *
	 * Lifted out of the dashboard so the review screen can carry it without a
	 * second copy: staff deciding an application constantly need to look
	 * somebody up — "did we already turn her down?", "how many from the UPC?" —
	 * and sending them to another tab to find out loses their place in the queue.
	 *
	 * The counts are the filter. A row of numbers that only reports would be
	 * decoration on a working screen; pressing one narrows the table, so the
	 * count and the control are the same object.
	 *
	 * `onReview` is optional. Where it is given, a row still waiting on this
	 * reviewer's vote offers a way straight into the queue at that person.
	 *
	 * Sorted by submission, newest first, because "who has just come in" is the
	 * question staff open it with. Name, study place and year sort the same way,
	 * by pressing their heading. Anyone without the answer — no submission yet,
	 * no year given — sinks to the bottom whichever way the column is turned.
	 */
	import { UsersStatusOptions } from '$lib/utils/pocketbase-types';
	import { admin } from '$lib/content/admin';
	import { awaitsMyVote, previewOf, submittedOn, type Person } from '$lib/config/review';
	import Applicant from './Applicant.svelte';
	import StatusPill from './StatusPill.svelte';
	import VoteTally from './VoteTally.svelte';
	import ShowMore from './ShowMore.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	let {
		people,
		loading = false,
		onReview
	}: {
		people: Person[];
		loading?: boolean;
		/** Given a user id, open the queue at that application. */
		onReview?: (userId: string) => void;
	} = $props();

	let status = $state<string>('');
	let search = $state('');
	let selectedId = $state('');
	let expanded = $state(false);

	type SortKey = 'name' | 'submitted' | 'university' | 'year';
	let sortKey = $state<SortKey>('submitted');
	let descending = $state(true);

	function sortBy(key: SortKey) {
		if (sortKey === key) descending = !descending;
		else {
			sortKey = key;
			// A date is read newest first, a name from A.
			descending = key === 'submitted';
		}
	}

	/**
	 * Where somebody studies, from whichever of the two fields holds it. A
	 * sixth-former or an FP student is not asked to pick a university at all, so
	 * `university` is empty and the name they typed is the only answer there is.
	 */
	const studyPlace = (profile: Person['profile']): string => {
		const picked = profile?.university;
		if (picked && picked !== 'OTHER') return picked;
		return profile?.university_other ?? '';
	};

	/** What each column sorts on. An empty string is "no answer". */
	const sortValue: Record<SortKey, (person: Person) => string> = {
		name: (person) => (person.profile?.name || person.user.email).toLowerCase(),
		submitted: (person) => person.user.submitted_at,
		university: (person) => studyPlace(person.profile).toLowerCase(),
		year: (person) => person.profile?.study_year ?? ''
	};

	function compare(a: Person, b: Person): number {
		const [left, right] = [sortValue[sortKey](a), sortValue[sortKey](b)];
		if (!left || !right) return (left ? 0 : 1) - (right ? 0 : 1);
		const order = left.localeCompare(right);
		return descending ? -order : order;
	}

	const byId = $derived(new Map(people.map((person) => [person.user.id, person])));
	const selected = $derived(selectedId ? (byId.get(selectedId) ?? null) : null);

	const counts = $derived(
		Object.values(UsersStatusOptions).map((value) => ({
			value: value as string,
			n: people.filter((person) => person.user.status === value).length
		}))
	);

	const shown = $derived(
		people
			.filter(({ user, profile }) => {
				if (status && user.status !== status) return false;
				if (search) {
					const needle = search.toLowerCase();
					if (!`${profile?.name ?? ''} ${user.email}`.toLowerCase().includes(needle)) return false;
				}
				return true;
			})
			.sort(compare)
	);

	const ariaSort = (key: SortKey) =>
		sortKey === key ? (descending ? 'descending' : 'ascending') : undefined;

	const filtered = $derived(!!(status || search));

	function clear() {
		status = '';
		search = '';
	}

	const cell = 'px-4 py-2.5 text-[0.875rem]';
</script>

{#snippet sortable(key: SortKey, label: string)}
	<button
		type="button"
		onclick={() => sortBy(key)}
		aria-label={admin.register.sortBy.replace('{column}', label)}
		class="-mx-1 inline-flex items-center gap-1 rounded px-1 tracking-[0.04em] uppercase transition-colors duration-150 hover:text-ink {sortKey ===
		key
			? 'text-ink'
			: ''}"
	>
		{label}
		<Icon
			name="chevron-down"
			size="0.8rem"
			class="transition-transform duration-150 {sortKey === key
				? descending
					? ''
					: 'rotate-180'
				: 'opacity-0'}"
		/>
	</button>
{/snippet}

{#if loading}
	<div class="rounded-lg border border-border-subtle bg-surface-raised" aria-busy="true">
		<span class="sr-only">{admin.register.loading}</span>
		{#each Array(8), i (i)}
			<div class="flex items-center gap-4 border-b border-border-subtle px-4 py-3 last:border-0">
				<div class="h-4 w-40 animate-pulse rounded bg-border-subtle"></div>
				<div class="h-4 w-56 animate-pulse rounded bg-border-subtle"></div>
				<div class="ml-auto h-5 w-20 animate-pulse rounded-full bg-border-subtle"></div>
			</div>
		{/each}
	</div>
{:else}
	<!-- Counts as filters: pressing a number is how you narrow the table. -->
	<div class="flex flex-wrap gap-2">
		<button
			type="button"
			onclick={() => (status = '')}
			aria-current={status === '' ? 'true' : undefined}
			class="rounded-md border border-border-subtle px-3 py-2 text-[0.875rem] transition-colors duration-150 hover:border-ink/25 aria-[current]:border-ink aria-[current]:bg-ink aria-[current]:text-white"
		>
			{admin.register.all}
			<span class="ml-1 tabular-nums opacity-70">{people.length}</span>
		</button>
		{#each counts as count (count.value)}
			<button
				type="button"
				onclick={() => (status = status === count.value ? '' : count.value)}
				aria-current={status === count.value ? 'true' : undefined}
				class="rounded-md border border-border-subtle px-3 py-2 text-[0.875rem] transition-colors duration-150 hover:border-ink/25 aria-[current]:border-ink aria-[current]:bg-ink aria-[current]:text-white"
			>
				{admin.status[count.value as keyof typeof admin.status]}
				<span class="ml-1 tabular-nums opacity-70">{count.n}</span>
			</button>
		{/each}
	</div>

	<div class="mt-4 flex flex-wrap items-center gap-3">
		<label class="relative">
			<span class="sr-only">{admin.register.searchLabel}</span>
			<Icon
				name="search"
				size="1rem"
				class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-muted"
			/>
			<input
				type="search"
				placeholder={admin.register.search}
				bind:value={search}
				class="w-64 max-w-full rounded-md border border-border-subtle bg-surface-raised py-2 pr-3 pl-9 text-[0.875rem] placeholder:text-ink-muted"
			/>
		</label>

		<p class="ml-auto text-[0.875rem] text-ink-muted tabular-nums">
			{admin.register.counts
				.replace('{shown}', String(shown.length))
				.replace('{total}', String(people.length))}
		</p>
	</div>

	<!-- The detail only takes a column when there is a detail: an empty pane
	     beside a half-width table is a worse table and an empty box. -->
	<div class="mt-4 grid items-start gap-6 {selected ? 'xl:grid-cols-[minmax(0,1fr)_26rem]' : ''}">
		<!-- The table hides on narrow screens once somebody is selected: a phone
		     has room for the list or the record, and switching beats squeezing. -->
		<div class={selected ? 'hidden xl:block' : ''}>
			<div class="overflow-x-auto rounded-lg border border-border-subtle bg-surface-raised">
				<table class="w-full text-left">
					<thead
						class="border-b border-border-subtle text-[0.75rem] tracking-[0.04em] text-ink-muted uppercase"
					>
						<tr>
							<th class="px-4 py-2.5 font-medium" aria-sort={ariaSort('name')}>
								{@render sortable('name', admin.register.columns.name)}
							</th>
							<!-- The address is the widest column and the least useful at a
							     glance, so a phone drops it and keeps name and status. -->
							<th class="hidden px-4 py-2.5 font-medium sm:table-cell">
								{admin.register.columns.email}
							</th>
							<th
								class="hidden px-4 py-2.5 font-medium md:table-cell"
								aria-sort={ariaSort('submitted')}
							>
								{@render sortable('submitted', admin.register.columns.submitted)}
							</th>
							<th class="px-4 py-2.5 font-medium">{admin.register.columns.status}</th>
							<th class="px-4 py-2.5 font-medium">{admin.register.columns.votes}</th>
							<th
								class="hidden px-4 py-2.5 font-medium lg:table-cell"
								aria-sort={ariaSort('university')}
							>
								{@render sortable('university', admin.register.columns.university)}
							</th>
							<th class="hidden px-4 py-2.5 font-medium lg:table-cell" aria-sort={ariaSort('year')}>
								{@render sortable('year', admin.register.columns.year)}
							</th>
							<th class="hidden px-4 py-2.5 font-medium lg:table-cell">
								{admin.register.columns.team}
							</th>
							<th class="hidden px-4 py-2.5 font-medium xl:table-cell">
								{admin.register.columns.degree}
							</th>
							{#if onReview}
								<th class="px-4 py-2.5 font-medium"
									><span class="sr-only">{admin.queue.title}</span></th
								>
							{/if}
						</tr>
					</thead>
					<tbody>
						{#each previewOf(shown, expanded) as person (person.user.id)}
							<tr
								class="cursor-pointer border-b border-border-subtle transition-colors duration-150 last:border-0 hover:bg-surface aria-[selected]:bg-teal-700/[0.07]"
								aria-selected={selectedId === person.user.id ? 'true' : undefined}
								onclick={() => (selectedId = selectedId === person.user.id ? '' : person.user.id)}
							>
								<td class="{cell} font-medium">
									{person.profile?.name || admin.applicant.noName}
								</td>
								<td class="{cell} hidden text-ink-muted sm:table-cell">{person.user.email}</td>
								<td
									class="{cell} hidden whitespace-nowrap text-ink-muted tabular-nums md:table-cell"
								>
									{submittedOn(person.user) || admin.applicant.fallbackMissing}
								</td>
								<td class={cell}><StatusPill status={person.user.status} size="sm" /></td>
								<td class={cell}><VoteTally votes={person.votes} /></td>
								<td class="{cell} hidden lg:table-cell">
									{studyPlace(person.profile) || admin.applicant.fallbackMissing}
								</td>
								<td class="{cell} hidden text-ink-muted tabular-nums lg:table-cell">
									{person.profile?.study_year || admin.applicant.fallbackMissing}
								</td>
								<td class="{cell} hidden lg:table-cell">
									{person.team?.name || admin.applicant.fallbackMissing}
								</td>
								<td class="{cell} hidden xl:table-cell">
									{person.profile?.degree_raw || admin.applicant.fallbackMissing}
								</td>
								{#if onReview}
									<td class="{cell} text-right">
										{#if awaitsMyVote(person)}
											<button
												type="button"
												onclick={(event) => {
													event.stopPropagation();
													onReview?.(person.user.id);
												}}
												class="rounded-md border border-border-subtle px-2.5 py-1 text-[0.8125rem] whitespace-nowrap transition-colors duration-150 hover:border-ink/25 hover:bg-surface"
											>
												{admin.register.review}
											</button>
										{/if}
									</td>
								{/if}
							</tr>
						{:else}
							<tr>
								<td colspan={onReview ? 10 : 9} class="px-4 py-12 text-center">
									<p class="text-[0.9375rem] font-medium">{admin.register.empty}</p>
									<p class="mt-1 text-[0.875rem] text-ink-muted">{admin.register.emptyBody}</p>
									{#if filtered}
										<button
											type="button"
											onclick={clear}
											class="mt-4 rounded-md border border-border-subtle px-3 py-1.5 text-[0.875rem] transition-colors duration-150 hover:border-ink/25 hover:bg-surface"
										>
											{admin.register.clear}
										</button>
									{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
				<ShowMore total={shown.length} bind:expanded class="border-t border-border-subtle" />
			</div>
		</div>

		{#if selected}
			<aside class="xl:sticky xl:top-20">
				<button
					type="button"
					onclick={() => (selectedId = '')}
					class="mb-3 flex items-center gap-1.5 text-[0.875rem] text-ink-muted transition-colors duration-150 hover:text-ink"
				>
					<Icon name="close" size="0.9rem" />
					{admin.register.close}
				</button>
				<Applicant user={selected.user} profile={selected.profile} />
			</aside>
		{/if}
	</div>
{/if}
