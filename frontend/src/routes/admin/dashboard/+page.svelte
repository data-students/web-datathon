<script lang="ts">
	/**
	 * Where the event stands, read in one screen.
	 *
	 * The review screen is where applications are *worked*; this one answers
	 * how it is going. So nothing here repeats a list the review screen already
	 * shows. It reads the same records and says four things about them:
	 *
	 * - **Applications** — every account as one bar split by status, and how
	 *   fast forms are coming in. That is the funnel and its pace, which no
	 *   table can show.
	 * - **Your part** — what is waiting on *you*, how far you have got, and the
	 *   one fact a reviewer cannot see from their own queue: applications that
	 *   nobody on the staff has voted on yet.
	 * - **Who is applying** — where they study, at what level and year.
	 * - **Teams** — the only place teams are managed, and who still needs one.
	 *
	 * Figures are derived in `$lib/overview.ts`; this file is layout.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { pb } from '$lib/utils/pocketbase';
	import type { TeamsResponse } from '$lib/utils/pocketbase-types';
	import { admin } from '$lib/content/admin';
	import { previewOf, teammatesOf, type Person } from '$lib/config/review';
	import { MAX_TEAM_SIZE } from '$lib/config/teams';
	import { loadPeople } from '$lib/review';
	import {
		daysToEvent,
		fields,
		funnel,
		levels,
		reviewerProgress,
		submissionsByDay,
		teamless,
		universities,
		years
	} from '$lib/overview';
	import AdminShell from '$lib/components/admin/AdminShell.svelte';
	import StatusMark from '$lib/components/admin/StatusMark.svelte';
	import ShowMore from '$lib/components/admin/ShowMore.svelte';
	import FunnelBar from '$lib/components/admin/overview/FunnelBar.svelte';
	import PaceChart from '$lib/components/admin/overview/PaceChart.svelte';
	import BarList from '$lib/components/admin/overview/BarList.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';
	import ReminderCard from '$lib/components/admin/ReminderCard.svelte';

	/** How far back the pace chart looks. Three weeks shows a rhythm, not noise. */
	const PACE_DAYS = 21;
	const TOP_UNIVERSITIES = 6;

	const o = admin.overview;

	let people = $state<Person[]>([]);
	let teams = $state<TeamsResponse[]>([]);
	let loading = $state(true);
	let error = $state('');
	let busyTeamId = $state('');
	let teamsOpen = $state(false);

	async function load() {
		loading = true;
		error = '';
		try {
			({ people, teams } = await loadPeople());
		} catch (e) {
			error = e instanceof Error ? e.message : admin.register.failed;
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		load();
	});

	const shares = $derived(funnel(people));
	const submittedCount = $derived(people.filter((person) => person.user.submitted_at).length);
	const pace = $derived(submissionsByDay(people, PACE_DAYS));
	const paceTotal = $derived(pace.reduce((sum, day) => sum + day.n, 0));
	const me = $derived(reviewerProgress(people));
	const places = $derived(universities(people, TOP_UNIVERSITIES));
	const fieldRows = $derived(fields(people));
	const levelRows = $derived(levels(people));
	const yearRows = $derived(years(people));
	const yearMax = $derived(Math.max(1, ...yearRows.map((row) => row.n)));
	const loose = $derived(teamless(people, teams));
	const countdown = o.countdown(daysToEvent());

	const dayFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

	const levelName = (key: string) =>
		locale.t.portal.form.options.study_level[
			key as keyof typeof locale.t.portal.form.options.study_level
		] ?? key;

	const byId = $derived(new Map(people.map((person) => [person.user.id, person])));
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

	const card = 'rounded-lg border border-border-subtle bg-surface-raised';
	const sectionTitle = 'text-[1.125rem] font-medium';
</script>

<AdminShell title={o.title}>
	{#snippet actions()}
		<p class="hidden text-[0.875rem] text-ink-muted sm:block">{countdown}</p>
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
		<!-- The shape of what is coming, so nothing jumps when it lands. -->
		<div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]" aria-busy="true">
			<span class="sr-only">{admin.register.loading}</span>
			<div class="{card} p-6">
				<div class="h-5 w-40 animate-pulse rounded bg-border-subtle"></div>
				<div class="mt-6 h-5 w-full animate-pulse rounded bg-border-subtle"></div>
				<div class="mt-10 h-28 w-full animate-pulse rounded bg-border-subtle"></div>
			</div>
			<div class="{card} p-6">
				<div class="h-5 w-24 animate-pulse rounded bg-border-subtle"></div>
				<div class="mt-6 h-10 w-16 animate-pulse rounded bg-border-subtle"></div>
				<div class="mt-6 h-2 w-full animate-pulse rounded bg-border-subtle"></div>
			</div>
		</div>
	{:else}
		<div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
			<!-- 1. Applications: the funnel and its pace -->
			<section class="{card} p-5 sm:p-6" aria-labelledby="overview-applications">
				<div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
					<h2 id="overview-applications" class={sectionTitle}>{o.applications}</h2>
					<p class="text-[0.875rem] text-ink-muted tabular-nums">
						{o.submittedOf
							.replace('{submitted}', String(submittedCount))
							.replace('{total}', String(people.length))}
					</p>
				</div>

				<div class="mt-5">
					<FunnelBar {shares} />
				</div>

				<div class="mt-8 border-t border-border-subtle pt-6">
					<div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
						<h3 class="text-[0.9375rem] font-medium">{o.pace}</h3>
						<p class="text-[0.8125rem] text-ink-muted tabular-nums">
							{paceTotal
								? o.paceSummary
										.replace('{n}', String(paceTotal))
										.replace('{days}', String(PACE_DAYS))
								: o.paceNone.replace('{days}', String(PACE_DAYS))}
						</p>
					</div>
					<div class="mt-10">
						<PaceChart days={pace} />
					</div>
				</div>
			</section>

			<!-- 2. Your part, and the mail that goes to everyone with a place -->
			<div class="flex flex-col gap-4">
				<section class="{card} p-5 sm:p-6" aria-labelledby="overview-yours">
					<h2 id="overview-yours" class={sectionTitle}>{o.yours}</h2>

					{#if me.waiting}
						<p class="mt-5 text-[0.9375rem] leading-snug">
							<span
								class="block text-[3rem] leading-none font-medium tracking-[-0.03em] text-teal-700"
							>
								{me.waiting}
							</span>
							<span class="mt-2 block">{o.waitingAfter(me.waiting)}</span>
						</p>
					{:else}
						<p class="mt-5 flex items-start gap-2.5 text-[0.9375rem] leading-snug">
							<span
								class="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-teal-700/10 text-teal-700"
							>
								<Icon name="check" size="0.9rem" />
							</span>
							<span>
								<span class="block font-medium">{o.upToDate}</span>
								<span class="mt-1 block text-[0.875rem] text-ink-muted">{o.upToDateBody}</span>
							</span>
						</p>
					{/if}

					<!-- Progress only once there is some: an empty bar under "23 waiting"
				     says the same thing twice. -->
					{#if me.voted}
						<div class="mt-6">
							<p class="text-[0.8125rem] text-ink-muted tabular-nums">
								{o.progress
									.replace('{voted}', String(me.voted))
									.replace('{unsent}', String(me.unsent))}
							</p>
							<div
								class="mt-2 h-2 overflow-hidden rounded-full bg-teal-700/12"
								role="progressbar"
								aria-valuenow={me.voted}
								aria-valuemin="0"
								aria-valuemax={me.unsent}
								aria-label={o.progress
									.replace('{voted}', String(me.voted))
									.replace('{unsent}', String(me.unsent))}
							>
								<div
									class="h-full rounded-full bg-teal-700 transition-[width] duration-500 ease-out-expo"
									style="width: {(me.voted / me.unsent) * 100}%"
								></div>
							</div>
						</div>
					{/if}

					{#if (me.oldest && me.waiting) || (me.untouched && me.untouched !== me.waiting) || me.ready}
						<ul
							class="mt-6 flex flex-col divide-y divide-border-subtle border-t border-border-subtle text-[0.875rem]"
						>
							{#if me.oldest && me.waiting}
								<li class="py-2.5">{o.oldest.replace('{day}', dayFormat.format(me.oldest))}</li>
							{/if}
							{#if me.untouched && me.untouched !== me.waiting}
								<!-- The one thing a reviewer's own queue cannot tell them. -->
								<li class="py-2.5">{o.untouched(me.untouched)}</li>
							{/if}
							{#if me.ready}
								<li class="py-2.5">
									<a
										href="/admin/review?view=pool"
										class="inline-flex items-center gap-1.5 text-teal-700 hover:underline"
									>
										{o.ready(me.ready)}
										<Icon name="arrow-right" size="0.85rem" />
									</a>
								</li>
							{/if}
						</ul>
					{/if}

					{#if me.waiting}
						<a
							href="/admin/review"
							class="mt-6 flex items-center justify-center gap-2 rounded-md border border-ink bg-ink px-4 py-2.5 text-[0.9375rem] text-white transition-colors duration-150 hover:bg-graphite"
						>
							{o.review}
							<Icon name="arrow-right" size="0.95rem" />
						</a>
					{/if}
				</section>
				<ReminderCard />
			</div>
		</div>

		<!-- 3. Who is applying -->
		<section class="mt-10" aria-labelledby="overview-who">
			<div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
				<h2 id="overview-who" class={sectionTitle}>{o.who}</h2>
				<p class="text-[0.875rem] text-ink-muted">{o.whoBody}</p>
			</div>

			{#if submittedCount}
				<div
					class="{card} mt-4 grid gap-8 p-5 sm:p-6 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:gap-10"
				>
					<div>
						<h3 class="text-[0.9375rem] font-medium">{o.universities}</h3>
						<div class="mt-4">
							<BarList rows={places.top} />
						</div>
						{#if places.rest}
							<p class="mt-3 text-[0.8125rem] text-ink-muted">{o.others(places.rest)}</p>
						{/if}

						<!-- The server's reading of the degree each applicant typed. -->
						<h3 class="mt-8 text-[0.9375rem] font-medium">{o.studying}</h3>
						<div class="mt-4">
							<BarList
								rows={fieldRows}
								label={(key) => admin.fields[key as keyof typeof admin.fields] ?? key}
							/>
						</div>
					</div>

					<div class="flex flex-col gap-8">
						<div>
							<h3 class="text-[0.9375rem] font-medium">{o.levels}</h3>
							<div class="mt-4">
								<BarList rows={levelRows.filter((row) => row.n)} label={levelName} />
							</div>
						</div>
						<div>
							<h3 class="text-[0.9375rem] font-medium">{o.years}</h3>
							<!-- Six ordered values: columns keep the order readable left to right. -->
							<ol class="mt-4 grid grid-cols-6 gap-[2px]">
								{#each yearRows as row (row.key)}
									<li
										class="flex flex-col items-center"
										aria-label="{o.yearLabel(row.key)}: {row.n}"
									>
										<span
											class="flex h-16 w-full items-end justify-center border-b border-border-subtle"
										>
											{#if row.n}
												<span
													class="block w-full max-w-[1.5rem] rounded-t-[4px] bg-teal-700"
													style="height: {(row.n / yearMax) * 100}%"
												></span>
											{/if}
										</span>
										<span class="mt-1.5 text-[0.75rem] text-ink-muted tabular-nums">{row.key}</span>
										<span class="text-[0.8125rem] font-medium tabular-nums">{row.n}</span>
									</li>
								{/each}
							</ol>
						</div>
					</div>
				</div>
			{:else}
				<p
					class="mt-4 rounded-lg border border-dashed border-border-subtle px-5 py-8 text-center text-[0.9375rem] text-ink-muted"
				>
					{o.nobodyYet}
				</p>
			{/if}
		</section>

		<!-- 4. Teams -->
		<section class="mt-10" aria-labelledby="overview-teams">
			<div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
				<h2 id="overview-teams" class={sectionTitle}>
					{o.teams}
					<span class="ml-1 font-normal text-ink-muted tabular-nums">{teams.length}</span>
				</h2>
				{#if loose.needTeam || loose.solo}
					<p class="text-[0.875rem] text-ink-muted">
						{#if loose.needTeam}{o.needTeam(loose.needTeam)}{/if}
						{#if loose.needTeam && loose.solo}<span aria-hidden="true"> · </span>{/if}
						{#if loose.solo}{o.solo(loose.solo)}{/if}
					</p>
				{/if}
			</div>

			{#if teams.length}
				<div class="{card} mt-4 overflow-x-auto">
					<table class="w-full text-left text-[0.875rem]">
						<thead
							class="border-b border-border-subtle text-[0.75rem] tracking-[0.04em] text-ink-muted uppercase"
						>
							<tr>
								<th class="px-4 py-2.5 font-medium">{o.columns.name}</th>
								<th class="px-4 py-2.5 font-medium">{o.columns.members}</th>
								<th class="hidden px-4 py-2.5 font-medium md:table-cell">{o.columns.code}</th>
								<th class="px-4 py-2.5"
									><span class="sr-only">{admin.register.teams.delete}</span></th
								>
							</tr>
						</thead>
						<tbody>
							{#each previewOf(teams, teamsOpen) as team (team.id)}
								{@const members = teammatesOf(team, byId)}
								<tr class="border-b border-border-subtle align-top last:border-0">
									<td class="px-4 py-3">
										<span class="block font-medium">{team.name || admin.applicant.noName}</span>
										<span class="mt-0.5 block text-[0.8125rem] text-ink-muted tabular-nums">
											{o.seats(members.length, MAX_TEAM_SIZE)}
										</span>
									</td>
									<!-- Each member with where their application stands, leader first:
									     teams form before verification, so this is where a half-accepted
									     group shows up. -->
									<td class="px-4 py-3">
										<ul class="flex flex-col gap-1.5">
											{#each members as member (member.user.id)}
												<li class="flex items-center gap-2">
													<StatusMark status={member.user.status} />
													<span class="min-w-0 truncate">{nameOf(member.user.id)}</span>
													{#if member.user.id === team.leader}
														<span class="text-[0.75rem] text-ink-muted">{o.leader}</span>
													{/if}
												</li>
											{/each}
										</ul>
									</td>
									<td class="hidden px-4 py-3 md:table-cell">
										<span class="font-mono tracking-[0.08em]">{team.code}</span>
									</td>
									<td class="px-4 py-3 text-right">
										<button
											type="button"
											disabled={busyTeamId === team.id}
											onclick={() => removeTeam(team)}
											class="rounded-md border border-border-subtle px-2.5 py-1 text-[0.8125rem] text-danger transition-colors duration-150 hover:border-danger/40 hover:bg-danger/5 disabled:opacity-50"
										>
											{admin.register.teams.delete}
										</button>
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
					<ShowMore
						total={teams.length}
						bind:expanded={teamsOpen}
						class="border-t border-border-subtle"
					/>
				</div>
			{:else}
				<div
					class="mt-4 rounded-lg border border-dashed border-border-subtle px-5 py-8 text-center"
				>
					<p class="text-[0.9375rem] font-medium">{admin.register.teams.empty}</p>
					<p class="mt-1 text-[0.875rem] text-ink-muted">{admin.register.teams.emptyBody}</p>
				</div>
			{/if}
		</section>
	{/if}
</AdminShell>
