<script lang="ts">
	/**
	 * The register: everyone, and every team.
	 *
	 * The queue is for deciding; this is for looking somebody up — "did Mar ever
	 * submit?", "how many are still waiting?", "who is in that team?". The two
	 * screens share the applicant record rather than each rendering their own,
	 * and the decision buttons live only in the queue, so there is one place a
	 * status changes.
	 *
	 * The status counts are the filter. A row of numbers that only reports would
	 * be decoration on a working screen; pressing one narrows the table, so the
	 * count and the control are the same object.
	 */
	import { pb } from '$lib/utils/pocketbase';
	import {
		UsersStatusOptions,
		type ProfilesResponse,
		type TeamsResponse,
		type UsersResponse
	} from '$lib/utils/pocketbase-types';
	import { admin } from '$lib/content/admin';
	import AdminShell from '$lib/components/admin/AdminShell.svelte';
	import Applicant from '$lib/components/admin/Applicant.svelte';
	import StatusPill from '$lib/components/admin/StatusPill.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	interface Person {
		user: UsersResponse;
		profile: ProfilesResponse | null;
	}

	let tab = $state<'people' | 'teams'>('people');
	let people = $state<Person[]>([]);
	let teams = $state<TeamsResponse[]>([]);
	let loading = $state(true);
	let error = $state('');

	let status = $state<string>('');
	let university = $state('');
	let search = $state('');
	let selectedId = $state('');
	let busyTeamId = $state('');

	async function load() {
		loading = true;
		error = '';
		try {
			const [users, profiles, teamRecords] = await Promise.all([
				pb.collection('users').getFullList<UsersResponse>({ sort: 'created' }),
				pb.collection('profiles').getFullList<ProfilesResponse>(),
				pb.collection('teams').getFullList<TeamsResponse>({ sort: 'name' })
			]);

			const byUid = new Map(profiles.map((profile) => [profile.uid, profile]));
			people = users.map((user) => ({ user, profile: byUid.get(user.id) ?? null }));
			teams = teamRecords;
		} catch (e) {
			error = e instanceof Error ? e.message : admin.register.failed;
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		load();
	});

	const byId = $derived(new Map(people.map((person) => [person.user.id, person])));
	const selected = $derived(selectedId ? (byId.get(selectedId) ?? null) : null);

	const counts = $derived(
		Object.values(UsersStatusOptions).map((value) => ({
			value: value as string,
			n: people.filter((person) => person.user.status === value).length
		}))
	);

	const universities = $derived(
		Array.from(
			new Set(
				people
					.map((person) => person.profile?.university)
					.filter((value): value is NonNullable<typeof value> => !!value)
			)
		).sort()
	);

	const shown = $derived(
		people.filter(({ user, profile }) => {
			if (status && user.status !== status) return false;
			if (university && profile?.university !== university) return false;
			if (search) {
				const needle = search.toLowerCase();
				if (!`${profile?.name ?? ''} ${user.email}`.toLowerCase().includes(needle)) return false;
			}
			return true;
		})
	);

	const filtered = $derived(!!(status || university || search));

	function clear() {
		status = '';
		university = '';
		search = '';
	}

	const nameOf = (userId: string) => {
		const person = byId.get(userId);
		return person?.profile?.name || person?.user.email || userId;
	};

	async function removeTeam(team: TeamsResponse) {
		if (!confirm(admin.register.teams.confirmDelete.replace('{name}', team.name || '—'))) return;
		busyTeamId = team.id;
		error = '';
		try {
			await pb.collection('teams').delete(team.id);
			teams = teams.filter((candidate) => candidate.id !== team.id);
		} catch (e) {
			error = e instanceof Error ? e.message : admin.register.teams.deleteFailed;
		} finally {
			busyTeamId = '';
		}
	}

	const cell = 'px-4 py-2.5 text-[0.875rem]';
</script>

<AdminShell title={admin.register.title}>
	{#snippet actions()}
		<div class="flex gap-0.5 rounded-md bg-black/[0.04] p-0.5">
			{#each ['people', 'teams'] as const as value (value)}
				<button
					type="button"
					onclick={() => (tab = value)}
					aria-current={tab === value ? 'true' : undefined}
					class="rounded-[5px] px-3 py-1.5 text-[0.875rem] transition-colors duration-150 aria-[current]:bg-surface-raised aria-[current]:shadow-[0_1px_2px_rgba(4,10,11,0.08)] {tab ===
					value
						? 'text-ink'
						: 'text-ink-muted hover:text-ink'}"
				>
					{admin.register.tabs[value]}
				</button>
			{/each}
		</div>
	{/snippet}

	{#if error}
		<p
			class="mb-5 flex flex-wrap items-center gap-3 rounded-md border border-danger/30 bg-danger/5 px-4 py-3 text-[0.875rem] text-danger"
			role="alert"
		>
			<Icon name="alert" size="1.1rem" />
			{error}
		</p>
	{/if}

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
	{:else if tab === 'people'}
		<!-- Counts as filters: pressing a number is how you narrow the table. -->
		<div class="flex flex-wrap gap-2">
			<button
				type="button"
				onclick={() => (status = '')}
				aria-current={status === '' ? 'true' : undefined}
				class="rounded-md border border-border-subtle px-3 py-2 text-[0.875rem] transition-colors duration-150 hover:border-ink/25 aria-[current]:border-ink aria-[current]:bg-ink aria-[current]:text-white"
			>
				All <span class="ml-1 tabular-nums opacity-70">{people.length}</span>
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

			<label>
				<span class="sr-only">{admin.register.university}</span>
				<select
					bind:value={university}
					class="rounded-md border border-border-subtle bg-surface-raised px-3 py-2 text-[0.875rem]"
				>
					<option value="">{admin.register.allUniversities}</option>
					{#each universities as name (name)}
						<option value={name}>{name}</option>
					{/each}
				</select>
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
								<th class="px-4 py-2.5 font-medium">{admin.register.columns.name}</th>
								<!-- The address is the widest column and the least useful at a
							     glance, so a phone drops it and keeps name and status. -->
								<th class="hidden px-4 py-2.5 font-medium sm:table-cell">
									{admin.register.columns.email}
								</th>
								<th class="px-4 py-2.5 font-medium">{admin.register.columns.status}</th>
								<th class="hidden px-4 py-2.5 font-medium lg:table-cell">
									{admin.register.columns.university}
								</th>
								<th class="hidden px-4 py-2.5 font-medium lg:table-cell">
									{admin.register.columns.degree}
								</th>
							</tr>
						</thead>
						<tbody>
							{#each shown as person (person.user.id)}
								<tr
									class="cursor-pointer border-b border-border-subtle transition-colors duration-150 last:border-0 hover:bg-surface aria-[selected]:bg-teal-700/[0.07]"
									aria-selected={selectedId === person.user.id ? 'true' : undefined}
									onclick={() => (selectedId = selectedId === person.user.id ? '' : person.user.id)}
								>
									<td class="{cell} font-medium">
										{person.profile?.name || admin.applicant.noName}
									</td>
									<td class="{cell} hidden text-ink-muted sm:table-cell">{person.user.email}</td>
									<td class={cell}><StatusPill status={person.user.status} size="sm" /></td>
									<td class="{cell} hidden lg:table-cell">
										{person.profile?.university === 'OTHER'
											? person.profile?.university_other
											: person.profile?.university || admin.applicant.fallbackMissing}
									</td>
									<td class="{cell} hidden lg:table-cell">
										{person.profile?.degree_raw || admin.applicant.fallbackMissing}
									</td>
								</tr>
							{:else}
								<tr>
									<td colspan="5" class="px-4 py-12 text-center">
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
	{:else}
		<ul class="grid gap-3 sm:grid-cols-2">
			{#each teams as team (team.id)}
				<li class="rounded-lg border border-border-subtle bg-surface-raised p-5">
					<div class="flex items-start justify-between gap-4">
						<div class="min-w-0">
							<h2 class="text-[1.0625rem] font-medium">{team.name || admin.applicant.noName}</h2>
							<p class="mt-0.5 text-[0.8125rem] text-ink-muted">
								{admin.register.teams.code}
								<span class="font-mono tracking-[0.08em] text-ink">{team.code}</span>
							</p>
						</div>
						<button
							type="button"
							disabled={busyTeamId === team.id}
							onclick={() => removeTeam(team)}
							aria-label={admin.register.teams.delete}
							class="shrink-0 rounded-md border border-border-subtle p-2 text-ink-muted transition-colors duration-150 hover:border-danger/40 hover:bg-danger/5 hover:text-danger disabled:opacity-50"
						>
							<Icon name="trash" size="1rem" />
						</button>
					</div>

					<dl class="mt-4 grid gap-2 text-[0.875rem]">
						<div class="flex gap-2">
							<dt class="shrink-0 text-ink-muted">{admin.register.teams.leader}</dt>
							<dd class="min-w-0 break-words">
								{team.leader ? nameOf(team.leader) : admin.applicant.fallbackMissing}
							</dd>
						</div>
						<div class="flex gap-2">
							<dt class="shrink-0 text-ink-muted">
								{admin.register.teams.members}
								<span class="tabular-nums">({team.team_members?.length ?? 0})</span>
							</dt>
							<dd class="min-w-0 break-words">
								{team.team_members?.length
									? team.team_members.map(nameOf).join(', ')
									: admin.register.teams.none}
							</dd>
						</div>
					</dl>
				</li>
			{:else}
				<li
					class="sm:col-span-2 rounded-lg border border-border-subtle bg-surface-raised p-10 text-center"
				>
					<p class="text-[1.0625rem] font-medium">{admin.register.teams.empty}</p>
					<p class="mx-auto mt-1.5 max-w-[42ch] text-[0.9375rem] text-ink-muted">
						{admin.register.teams.emptyBody}
					</p>
				</li>
			{/each}
		</ul>
	{/if}
</AdminShell>
