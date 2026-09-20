<script lang="ts">
	/**
	 * Where the event stands, at a glance, and the teams.
	 *
	 * This screen answers "how are we doing" — how many have submitted, how many
	 * are still waiting on us, how many teams exist. It does not answer "who is
	 * Mar Puig": the register moved to the review screen, because looking
	 * somebody up is something you do *while* deciding, and sending staff to
	 * another tab for it lost their place in the queue.
	 *
	 * So every number here is a way in rather than a readout. Pressing the count
	 * of applications waiting opens the queue; pressing one person opens the
	 * queue at them. A dashboard whose figures cannot be acted on is a poster.
	 */
	import { pb } from '$lib/utils/pocketbase';
	import {
		UsersStatusOptions,
		type ProfilesResponse,
		type TeamsResponse,
		type UsersResponse
	} from '$lib/utils/pocketbase-types';
	import { admin } from '$lib/content/admin';
	import { isParked, isUndecided, type Person } from '$lib/config/review';
	import AdminShell from '$lib/components/admin/AdminShell.svelte';
	import StatusPill from '$lib/components/admin/StatusPill.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	let people = $state<Person[]>([]);
	let teams = $state<TeamsResponse[]>([]);
	let loading = $state(true);
	let error = $state('');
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

	const waiting = $derived(people.filter((person) => isUndecided(person.user.status)));
	const parked = $derived(people.filter((person) => isParked(person.user.status)));

	/**
	 * The figures worth a headline, in the order the event moves through them.
	 * `to` is what pressing one does; a tile with nothing behind it stays a
	 * number and does not pretend otherwise.
	 */
	const tiles = $derived([
		{
			label: admin.overview.waiting,
			n: waiting.length,
			to: waiting.length ? '/admin/review' : '',
			accent: waiting.length > 0
		},
		{ label: admin.overview.pool, n: parked.length, to: parked.length ? '/admin/review' : '' },
		{
			label: admin.overview.verified,
			n: people.filter((p) => p.user.status === UsersStatusOptions.VERIFIED).length,
			to: ''
		},
		{
			label: admin.overview.drafts,
			n: people.filter((p) => p.user.status === UsersStatusOptions.DRAFT).length,
			to: ''
		},
		{ label: admin.overview.teams, n: teams.length, to: '' }
	]);

	const nameOf = (userId: string) => {
		const person = byId.get(userId);
		return person?.profile?.name || person?.user.email || userId;
	};

	async function removeTeam(team: TeamsResponse) {
		if (!confirm(admin.register.teams.confirmDelete.replace('{name}', team.name || '-'))) return;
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
</script>

<AdminShell title={admin.overview.title}>
	{#snippet actions()}
		<button
			type="button"
			onclick={load}
			disabled={loading}
			class="rounded-md border border-border-subtle px-3 py-1.5 text-[0.875rem] transition-colors duration-150 hover:border-ink/25 hover:bg-surface disabled:opacity-50"
		>
			{admin.queue.refresh}
		</button>
	{/snippet}

	{#if error}
		<p
			class="mb-5 flex flex-wrap items-center gap-3 rounded-md border border-danger/30 bg-danger/5 px-4 py-3 text-[0.875rem] text-danger"
			role="alert"
		>
			<Icon name="alert" size="1.1rem" />
			{error}
			<button type="button" onclick={load} class="underline underline-offset-2">
				{admin.queue.retry}
			</button>
		</p>
	{/if}

	{#if loading}
		<div class="grid gap-3 sm:grid-cols-3 xl:grid-cols-5" aria-busy="true">
			<span class="sr-only">{admin.register.loading}</span>
			{#each Array(5), i (i)}
				<div class="rounded-lg border border-border-subtle bg-surface-raised p-5">
					<div class="h-8 w-14 animate-pulse rounded bg-border-subtle"></div>
					<div class="mt-3 h-3 w-24 animate-pulse rounded bg-border-subtle"></div>
				</div>
			{/each}
		</div>
	{:else}
		<div class="grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
			{#each tiles as tile (tile.label)}
				<svelte:element
					this={tile.to ? 'a' : 'div'}
					href={tile.to || undefined}
					class="block rounded-lg border bg-surface-raised p-5 transition-colors duration-150 {tile.to
						? 'cursor-pointer hover:border-ink/25 hover:bg-surface'
						: ''} {tile.accent ? 'border-teal-700/40' : 'border-border-subtle'}"
				>
					<p
						class="text-[2rem] leading-none font-medium tabular-nums {tile.accent
							? 'text-teal-700'
							: 'text-ink'}"
					>
						{tile.n}
					</p>
					<p class="mt-2 flex items-center gap-1.5 text-[0.875rem] text-ink-muted">
						{tile.label}
						{#if tile.to}
							<Icon name="arrow-right" size="0.85rem" />
						{/if}
					</p>
				</svelte:element>
			{/each}
		</div>

		<!-- The waiting list, as a way in. Pressing a name opens the queue on that
		     application rather than on whoever happens to be first. -->
		<section class="mt-10">
			<h2 class="text-[1.125rem] font-medium">{admin.overview.next}</h2>
			{#if waiting.length}
				<ul class="mt-4 rounded-lg border border-border-subtle bg-surface-raised">
					{#each waiting.slice(0, 8) as person (person.user.id)}
						<li class="border-b border-border-subtle last:border-0">
							<a
								href="/admin/review?id={person.user.id}"
								class="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 transition-colors duration-150 hover:bg-surface"
							>
								<span class="min-w-0 flex-1 truncate text-[0.9375rem] font-medium">
									{person.profile?.name || admin.applicant.noName}
								</span>
								<span class="hidden text-[0.875rem] text-ink-muted sm:block">
									{person.user.email}
								</span>
								<StatusPill status={person.user.status} size="sm" />
								<Icon name="arrow-right" size="0.9rem" class="text-ink-muted" />
							</a>
						</li>
					{/each}
				</ul>
				{#if waiting.length > 8}
					<a
						href="/admin/review"
						class="mt-3 inline-flex items-center gap-1.5 text-[0.875rem] text-teal-700 hover:underline"
					>
						{admin.overview.seeAll.replace('{n}', String(waiting.length))}
						<Icon name="arrow-right" size="0.85rem" />
					</a>
				{/if}
			{:else}
				<div
					class="mt-4 rounded-lg border border-dashed border-border-subtle px-5 py-8 text-center"
				>
					<p class="text-[0.9375rem] font-medium">{admin.queue.empty}</p>
					<p class="mt-1 text-[0.875rem] text-ink-muted">{admin.queue.emptyBody}</p>
				</div>
			{/if}
		</section>

		<section class="mt-10">
			<h2 class="mb-4 text-[1.125rem] font-medium">{admin.register.tabs.teams}</h2>
			{#if teams.length}
				<ul class="grid gap-3 sm:grid-cols-2">
					{#each teams as team (team.id)}
						<li class="rounded-lg border border-border-subtle bg-surface-raised p-5">
							<div class="flex items-start justify-between gap-4">
								<div class="min-w-0">
									<h3 class="text-[1.0625rem] font-medium">
										{team.name || admin.applicant.noName}
									</h3>
									<p class="mt-0.5 text-[0.8125rem] text-ink-muted">
										{admin.register.teams.code}
										<span class="font-mono tracking-[0.08em] text-ink">{team.code}</span>
									</p>
								</div>
								<button
									type="button"
									disabled={busyTeamId === team.id}
									onclick={() => removeTeam(team)}
									class="shrink-0 rounded-md border border-border-subtle px-2.5 py-1 text-[0.8125rem] text-danger transition-colors duration-150 hover:border-danger/40 hover:bg-danger/5 disabled:opacity-50"
								>
									{admin.register.teams.delete}
								</button>
							</div>
							<dl class="mt-4 grid gap-2 text-[0.875rem]">
								<div class="flex gap-2">
									<dt class="text-ink-muted">{admin.register.teams.leader}</dt>
									<dd class="min-w-0 truncate">{nameOf(team.leader)}</dd>
								</div>
								<div class="flex gap-2">
									<dt class="shrink-0 text-ink-muted">{admin.register.teams.members}</dt>
									<dd class="min-w-0">
										{team.team_members?.length
											? team.team_members.map(nameOf).join(', ')
											: admin.register.teams.none}
									</dd>
								</div>
							</dl>
						</li>
					{/each}
				</ul>
			{:else}
				<div
					class="rounded-lg border border-dashed border-border-subtle px-5 py-8 text-center text-[0.9375rem] text-ink-muted"
				>
					{admin.register.teams.empty}
				</div>
			{/if}
		</section>
	{/if}
</AdminShell>
