<script lang="ts">
	/**
	 * Every team, and the only place staff manage them.
	 *
	 * Find one by its name, a member or its code. The counts are the filter, as in
	 * the register: pressing one narrows the table, so the number and the control
	 * are the same object. "Someone without a place" is the filter that matters
	 * close to the event: a turned-down or withdrawn member keeps their seat until
	 * the leader removes them, so a team can look full and not be.
	 */
	import { admin } from '$lib/content/admin';
	import { holdsNoPlace, nameOf, standingOf, teammatesOf, type Person } from '$lib/config/review';
	import { MAX_TEAM_SIZE } from '$lib/config/teams';
	import type { TeamsResponse } from '$lib/utils/pocketbase-types';
	import Icon from '$lib/components/landing/Icon.svelte';
	import StatusMark from './StatusMark.svelte';

	let {
		teams,
		byId,
		challengeName,
		sideChallengeByTeam,
		evaluationNameByTeam,
		repoUrlByTeam,
		registeredTeamIds,
		currentId = null,
		busyId = '',
		onopen,
		ondelete
	}: {
		teams: TeamsResponse[];
		byId: Map<string, Person>;
		/** Challenge id → name, for the column and its filter. */
		challengeName: Map<string, string>;
		/** Team id → side challenge ids, zero, one or two, only for a team that
		 * signed up to present (extensions/tickets_registration.go). */
		sideChallengeByTeam: Map<string, string[]>;
		/** Team id → the exact team/repo name to grade, for a team whose main
		 * challenge or side challenge needs it (UPC Sostenible or Tinybird). */
		evaluationNameByTeam: Map<string, string>;
		/** Team id → the team's public repo, once it has signed up to present. */
		repoUrlByTeam: Map<string, string>;
		/** Every team that asked for the ticket to present at all — "completed
		 * the form", whether or not every optional question on it is answered. */
		registeredTeamIds: Set<string>;
		/** The person open beside the list, marked where they appear. */
		currentId?: string | null;
		/** The team being deleted. */
		busyId?: string;
		onopen: (userId: string) => void;
		ondelete: (team: TeamsResponse) => void;
	} = $props();

	/** Mirrors tickets_rules.go's sideChallengeDefaults — display names only;
	 * staff can replace the actual catalogue from the presentations panel, but
	 * these two are what this event runs with. */
	const SIDE_CHALLENGE_NAMES: Record<string, string> = {
		tukey: 'FME Tukey',
		tinybird: 'Tinybird'
	};
	const sideChallengeName = (id: string) => SIDE_CHALLENGE_NAMES[id] ?? id;

	/** Mirrors tickets_challenge.go's fold/isUpcSostenibleChallenge/isTinybirdName. */
	const fold = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
	const isUpcSostenible = (team: TeamsResponse) =>
		fold(challengeName.get(team.challenge) ?? '').includes('upcsostenible');
	const isTinybirdName = (name: string) => fold(name).includes('tinybird');
	/** Whether this team's ticket would ask for the evaluation name: its main
	 * challenge, or one of its side challenges, is Tinybird — or its main
	 * challenge is UPC Sostenible. */
	const needsEvaluateAs = (team: TeamsResponse) =>
		isUpcSostenible(team) ||
		isTinybirdName(challengeName.get(team.challenge) ?? '') ||
		(sideChallengeByTeam.get(team.id) ?? []).some((id) => isTinybirdName(sideChallengeName(id)));

	type Filter = number | 'OPEN' | 'NO_PLACE' | 'REGISTERED' | 'NOT_REGISTERED' | null;
	type SortKey = 'name' | 'size';

	const t = admin.register.teams;
	const SIZES = Array.from({ length: MAX_TEAM_SIZE }, (_, index) => index + 1);
	/** Not a real challenge id: the filter value for "nobody has picked yet" — a
	 * team's own `challenge` field is already this same empty string until it
	 * picks one, so the row filter needs no special case for it. */
	const NO_CHALLENGE = '';
	/** Distinct from NO_CHALLENGE, since both are valid <option value>s. */
	const ANY_CHALLENGE = '*';
	/** Same idea, for the side-challenge filter: a team with none has an empty
	 * list, not a single empty id, so this needs its own sentinel. */
	const NO_SIDE_CHALLENGE = '';
	const ANY_SIDE_CHALLENGE = '*';

	let search = $state('');
	let filter = $state<Filter>(null);
	let challengeFilter = $state<string | null>(null);
	let sideChallengeFilter = $state<string | null>(null);
	let sortKey = $state<SortKey>('name');
	let descending = $state(false);

	const rows = $derived(
		teams.map((team) => {
			const members = teammatesOf(team, byId);
			return {
				team,
				members,
				hasNoPlace: members.some(holdsNoPlace),
				haystack: [team.name, team.code, ...members.flatMap((m) => [nameOf(m), m.user.email])]
					.join(' ')
					.toLowerCase()
			};
		})
	);

	type Row = (typeof rows)[number];

	/** The challenges actually picked by some team, in the order staff would scan the list. */
	const pickedChallenges = $derived(
		[...new Set(teams.map((team) => team.challenge).filter(Boolean))]
			.map((id) => ({ id, name: challengeName.get(id) ?? id }))
			.sort((a, b) => a.name.localeCompare(b.name))
	);

	/** The side challenges actually picked by some team. A team can have two,
	 * so this flattens every team's list first, unlike pickedChallenges. */
	const pickedSideChallenges = $derived(
		[...new Set([...sideChallengeByTeam.values()].flat())]
			.map((id) => ({ id, name: sideChallengeName(id) }))
			.sort((a, b) => a.name.localeCompare(b.name))
	);

	const matches = (row: Row, wanted: Filter): boolean =>
		wanted === null ||
		(typeof wanted === 'number' && row.members.length === wanted) ||
		(wanted === 'OPEN' && row.members.length < MAX_TEAM_SIZE) ||
		(wanted === 'NO_PLACE' && row.hasNoPlace) ||
		(wanted === 'REGISTERED' && registeredTeamIds.has(row.team.id)) ||
		(wanted === 'NOT_REGISTERED' && !registeredTeamIds.has(row.team.id));

	const count = (wanted: Filter) => rows.filter((row) => matches(row, wanted)).length;

	const shown = $derived.by(() => {
		const needle = search.trim().toLowerCase();
		const direction = descending ? -1 : 1;
		return rows
			.filter(
				(row) =>
					matches(row, filter) &&
					(challengeFilter === null || row.team.challenge === challengeFilter) &&
					(sideChallengeFilter === null ||
						(sideChallengeFilter === NO_SIDE_CHALLENGE
							? !(sideChallengeByTeam.get(row.team.id) ?? []).length
							: (sideChallengeByTeam.get(row.team.id) ?? []).includes(sideChallengeFilter))) &&
					(!needle || row.haystack.includes(needle))
			)
			.sort((a, b) =>
				sortKey === 'size'
					? direction * (a.members.length - b.members.length) ||
						a.team.name.localeCompare(b.team.name)
					: direction * a.team.name.localeCompare(b.team.name)
			);
	});

	/** The people on screen, in order: what moving to the next person walks through. */
	export const order = (): string[] =>
		shown.flatMap((row) => row.members.map((member) => member.user.id));

	function sortBy(key: SortKey) {
		if (sortKey === key) descending = !descending;
		else {
			sortKey = key;
			descending = key === 'size';
		}
	}

	const ariaSort = (key: SortKey) =>
		sortKey === key ? (descending ? 'descending' : 'ascending') : undefined;

	const chip =
		'rounded-full border border-border-subtle bg-surface-raised px-3 py-1 text-[0.8125rem] text-ink-muted transition-colors duration-150 hover:border-ink/25 hover:text-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white';
	const select =
		'max-w-full rounded-md border border-border-subtle bg-surface-raised py-1.5 pr-8 pl-2.5 text-[0.84375rem]';
	const th = 'h-10 px-3.5 font-medium whitespace-nowrap';
	const heading = 'tracking-[0.05em] uppercase';
</script>

{#snippet filterChip(wanted: Filter, label: string, hint?: string)}
	<button
		type="button"
		class={chip}
		title={hint}
		aria-pressed={filter === wanted}
		onclick={() => (filter = filter === wanted ? null : wanted)}
	>
		{label}<span class="ml-1.5 tabular-nums opacity-70">{count(wanted)}</span>
	</button>
{/snippet}

{#snippet sortable(key: SortKey, label: string)}
	<button
		type="button"
		onclick={() => sortBy(key)}
		aria-label={admin.register.sortBy.replace('{column}', label)}
		class="inline-flex items-center gap-1 {heading} transition-colors duration-150 hover:text-ink {sortKey ===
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

{#if teams.length}
	<div class="flex flex-col gap-3.5">
		<div class="flex flex-wrap gap-1" role="group" aria-label={t.filterLabel}>
			{@render filterChip(null, t.all)}
			{#each SIZES as size (size)}
				{@render filterChip(size, t.size(size))}
			{/each}
			{@render filterChip('OPEN', t.open)}
			{@render filterChip('NO_PLACE', t.noPlace, t.noPlaceHint)}
			{@render filterChip('REGISTERED', t.registered, t.registeredHint)}
			{@render filterChip('NOT_REGISTERED', t.notRegistered, t.registeredHint)}
		</div>

		<div class="flex flex-wrap items-center gap-2.5">
			<label class="relative min-w-0 flex-[1_1_16rem] sm:max-w-[22rem]">
				<span class="sr-only">{t.searchLabel}</span>
				<Icon
					name="search"
					size="0.95rem"
					class="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-ink-muted"
				/>
				<input
					type="search"
					bind:value={search}
					placeholder={t.search}
					class="w-full rounded-md border border-border-subtle bg-surface-raised py-1.5 pr-2.5 pl-8 text-[0.875rem] placeholder:text-ink-muted"
				/>
			</label>
			<label>
				<span class="sr-only">{t.columns.challenge}</span>
				<select
					value={challengeFilter ?? ANY_CHALLENGE}
					onchange={(event) => {
						const value = event.currentTarget.value;
						challengeFilter = value === ANY_CHALLENGE ? null : value;
					}}
					class={select}
				>
					<option value={ANY_CHALLENGE}>{t.anyChallenge}</option>
					<option value={NO_CHALLENGE}>{t.noChallenge}</option>
					{#each pickedChallenges as challenge (challenge.id)}
						<option value={challenge.id}>{challenge.name}</option>
					{/each}
				</select>
			</label>
			<label>
				<span class="sr-only">{t.columns.sideChallenge}</span>
				<select
					value={sideChallengeFilter ?? ANY_SIDE_CHALLENGE}
					onchange={(event) => {
						const value = event.currentTarget.value;
						sideChallengeFilter = value === ANY_SIDE_CHALLENGE ? null : value;
					}}
					class={select}
				>
					<option value={ANY_SIDE_CHALLENGE}>{t.anySideChallenge}</option>
					<option value={NO_SIDE_CHALLENGE}>{t.noSideChallenge}</option>
					{#each pickedSideChallenges as side (side.id)}
						<option value={side.id}>{side.name}</option>
					{/each}
				</select>
			</label>
			<p class="ml-auto text-[0.8125rem] text-ink-muted tabular-nums">
				{admin.register.counts(shown.length, teams.length)}
			</p>
		</div>

		<div class="overflow-x-auto rounded-[10px] border border-border-subtle bg-surface-raised">
			<table class="w-full text-left text-[0.875rem]">
				<thead class="border-b border-border-subtle text-[0.75rem] text-ink-muted">
					<tr>
						<th class={th} aria-sort={ariaSort('name')}>
							{@render sortable('name', t.columns.name)}
						</th>
						<th class={th} aria-sort={ariaSort('size')}>
							{@render sortable('size', t.columns.size)}
						</th>
						<th class="{th} {heading}">{t.columns.members}</th>
						<th class="{th} {heading} hidden md:table-cell">{t.columns.code}</th>
						<th class="{th} {heading} hidden lg:table-cell">{t.columns.challenge}</th>
						<th class="{th} {heading} hidden lg:table-cell">{t.columns.sideChallenge}</th>
						<th class="{th} {heading} hidden xl:table-cell">{t.columns.evaluateAs}</th>
						<th class="{th} {heading} hidden xl:table-cell">{t.columns.repoUrl}</th>
						<th class={th}><span class="sr-only">{t.delete}</span></th>
					</tr>
				</thead>
				<tbody>
					{#each shown as { team, members } (team.id)}
						<tr class="border-b border-paper-sunk align-top last:border-0">
							<td class="px-3.5 py-3 font-medium">{team.name || admin.applicant.noName}</td>
							<td class="px-3.5 py-3 whitespace-nowrap text-ink-muted tabular-nums">
								{t.size(members.length)}
							</td>
							<!-- Each member with where their application stands, leader first:
							     teams form before verification, so this is where a half-accepted
							     group shows up. -->
							<td class="px-3.5 py-2.5">
								<ul class="flex flex-col gap-1">
									{#each members as member (member.user.id)}
										<li>
											<button
												type="button"
												onclick={() => onopen(member.user.id)}
												aria-current={currentId === member.user.id ? 'true' : undefined}
												class="-mx-1.5 flex max-w-full items-center gap-2 rounded-md px-1.5 py-0.5 text-left transition-colors duration-150 hover:bg-surface aria-[current]:bg-teal-700/[0.08]"
											>
												<StatusMark status={standingOf(member)} />
												<span class="min-w-0 truncate">{nameOf(member)}</span>
												{#if member.user.id === team.leader}
													<span class="text-[0.75rem] text-ink-muted">{t.leader}</span>
												{/if}
											</button>
										</li>
									{/each}
								</ul>
							</td>
							<td class="hidden px-3.5 py-3 md:table-cell">
								<span class="font-mono tracking-[0.08em]">{team.code}</span>
							</td>
							<td class="hidden px-3.5 py-3 lg:table-cell">
								{#if team.challenge}
									{challengeName.get(team.challenge) ?? team.challenge}
								{:else}
									<span class="text-ink-muted">{t.noChallenge}</span>
								{/if}
							</td>
							<td class="hidden px-3.5 py-3 lg:table-cell">
								{#if sideChallengeByTeam.get(team.id)?.length}
									{sideChallengeByTeam
										.get(team.id)
										?.map(sideChallengeName)
										.join(', ')}
								{:else}
									<span class="text-ink-muted">{t.noSideChallenge}</span>
								{/if}
							</td>
							<td class="hidden px-3.5 py-3 xl:table-cell">
								{#if needsEvaluateAs(team)}
									{#if evaluationNameByTeam.get(team.id)}
										<span class="font-mono text-[0.8125rem]">
											{evaluationNameByTeam.get(team.id)}
										</span>
									{:else}
										<span class="text-ink-muted">{t.noEvaluateAs}</span>
									{/if}
								{/if}
							</td>
							<td class="hidden px-3.5 py-3 xl:table-cell">
								{#if repoUrlByTeam.get(team.id)}
									<a
										href={repoUrlByTeam.get(team.id)}
										target="_blank"
										rel="noopener noreferrer"
										class="underline"
									>
										{t.hasRepo}
									</a>
								{:else if registeredTeamIds.has(team.id)}
									<span class="text-ink-muted">{t.noRepo}</span>
								{/if}
							</td>
							<td class="px-3.5 py-2.5 text-right">
								<button
									type="button"
									disabled={busyId === team.id}
									onclick={() => ondelete(team)}
									class="rounded-md border border-border-subtle px-2.5 py-1 text-[0.8125rem] whitespace-nowrap text-danger transition-colors duration-150 hover:border-danger/40 hover:bg-danger/5 disabled:opacity-50"
								>
									{t.delete}
								</button>
							</td>
						</tr>
					{:else}
						<tr>
							<td colspan="9" class="px-4 py-12 text-center">
								<p class="text-[0.9375rem] text-ink-muted">{t.noMatch}</p>
								<button
									type="button"
									onclick={() => {
										search = '';
										filter = null;
										challengeFilter = null;
										sideChallengeFilter = null;
									}}
									class="mt-3 rounded-md border border-border-subtle px-3 py-1.5 text-[0.875rem] transition-colors duration-150 hover:border-ink/25 hover:bg-surface"
								>
									{admin.register.clear}
								</button>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</div>
{:else}
	<div class="rounded-lg border border-dashed border-border-subtle px-5 py-8 text-center">
		<p class="text-[0.9375rem] font-medium">{t.empty}</p>
		<p class="mt-1 text-[0.875rem] text-ink-muted">{t.emptyBody}</p>
	</div>
{/if}
