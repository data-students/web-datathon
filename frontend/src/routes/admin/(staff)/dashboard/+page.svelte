<script lang="ts">
	/**
	 * Where the event stands, read in one screen.
	 *
	 * The review screen is where applications are *worked* and the people screen
	 * where they are looked up; this one answers how it is going. So nothing here
	 * repeats a list those screens show. It reads the same records and says:
	 *
	 * - **Applications** — every account as one bar split by status, and how
	 *   fast forms are coming in. That is the funnel and its pace, which no
	 *   table can show.
	 * - **Your part** — what is waiting on *you*, how far you have got, and the
	 *   one fact a reviewer cannot see from their own queue: applications that
	 *   nobody on the staff has voted on yet.
	 * - **Who** — where they study, at what level and year, who they are. One
	 *   control switches all of it between those with a place and all applicants.
	 * - **Teams and orders** — how far from settled the teams are, and what has to
	 *   be ordered for the people who are coming.
	 *
	 * Figures are derived in `$lib/overview.ts`; this file is layout.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { optionLabel } from '$lib/answers';
	import { admin } from '$lib/content/admin';
	import type { Person } from '$lib/config/review';
	import { loadPeople } from '$lib/review';
	import {
		channels,
		cohorts,
		daysToEvent,
		fields,
		firstTimers,
		funnel,
		genders,
		levels,
		logistics,
		otherLevels,
		reviewerProgress,
		submissionsByDay,
		teamSituations,
		UNANSWERED,
		universities,
		yearsAt,
		type CohortKey
	} from '$lib/overview';
	import {
		ProfilesFirstHackathonOptions,
		ProfilesStudyLevelOptions
	} from '$lib/utils/pocketbase-types';
	import AdminShell from '$lib/components/admin/AdminShell.svelte';
	import ShareBar from '$lib/components/admin/overview/ShareBar.svelte';
	import PaceChart from '$lib/components/admin/overview/PaceChart.svelte';
	import BarList from '$lib/components/admin/overview/BarList.svelte';
	import Columns from '$lib/components/admin/overview/Columns.svelte';
	import { fill, firstTimerFill, genderFill, teamFill } from '$lib/components/admin/overview/tones';
	import Icon from '$lib/components/landing/Icon.svelte';
	import AnnouncementCard from '$lib/components/admin/AnnouncementCard.svelte';

	/** How far back the pace chart looks. Three weeks shows a rhythm, not noise. */
	const PACE_DAYS = 21;
	const TOP_UNIVERSITIES = 6;
	/** Columns the year charts always draw: a bachelor's has four, a master's two. */
	const BACHELOR_YEARS = 4;
	const MASTER_YEARS = 2;
	const COHORTS: CohortKey[] = ['confirmed', 'applied'];

	const o = admin.overview;

	let people = $state<Person[]>([]);
	let loaded = $state(false);
	let refreshing = $state(false);
	let error = $state('');
	/** The reader's choice. Until they make one, whoever is most useful to read. */
	let chosen = $state<CohortKey | null>(null);

	async function load() {
		refreshing = true;
		error = '';
		try {
			({ people } = await loadPeople());
			loaded = true;
		} catch (e) {
			error = e instanceof Error ? e.message : admin.register.failed;
		} finally {
			refreshing = false;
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
	const countdown = o.countdown(daysToEvent());

	const groups = $derived(cohorts(people));
	const cohortKey = $derived<CohortKey>(
		chosen ?? (groups.confirmed.length ? 'confirmed' : 'applied')
	);
	const cohort = $derived(groups[cohortKey]);

	const places = $derived(universities(cohort, TOP_UNIVERSITIES));
	const placedCount = $derived(places.top.reduce((sum, row) => sum + row.n, 0) + places.rest);
	const fieldRows = $derived(fields(cohort));
	const levelRows = $derived(levels(cohort));
	const bachelors = $derived(yearsAt(cohort, ProfilesStudyLevelOptions.GRAU, BACHELOR_YEARS));
	const masters = $derived([
		...yearsAt(cohort, ProfilesStudyLevelOptions.MASTER, MASTER_YEARS),
		{ key: o.otherLevels, n: otherLevels(cohort) }
	]);
	const yearMax = $derived(Math.max(1, ...[...bachelors, ...masters].map((row) => row.n)));
	const genderRows = $derived(genders(cohort));
	const firstRows = $derived(firstTimers(cohort));
	const channelRows = $derived(channels(cohort));

	const situations = $derived(teamSituations(groups.confirmed));
	const orders = $derived(logistics(groups.confirmed));

	const dayFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

	const form = $derived(locale.t.portal.form);
	const optionOf = (question: string) => (key: string) =>
		key === UNANSWERED ? o.unanswered : optionLabel(form, question, key);
	const yearName = (key: string) => (key === o.otherLevels ? key : o.yearLabel(key));
	const firstLabel = (key: string) =>
		key === ProfilesFirstHackathonOptions.YES
			? o.firstLabel.YES
			: key === ProfilesFirstHackathonOptions.NO
				? o.firstLabel.NO
				: o.unanswered;
	const statusLabel = (key: string) => admin.status[key as keyof typeof admin.status] ?? key;

	const card = 'rounded-lg border border-border-subtle bg-surface-raised';
	const sectionTitle = 'text-[1.125rem] font-medium';
	const chartTitle = 'text-[0.9375rem] font-medium';
</script>

<AdminShell title={o.title}>
	{#snippet actions()}
		<p class="hidden text-[0.875rem] text-ink-muted sm:block">{countdown}</p>
		<a
			href="/admin/report"
			class="inline-flex items-center gap-2 rounded-md border border-border-subtle px-3 py-1.5 text-[0.875rem] transition-colors duration-150 hover:border-ink/25 hover:bg-surface"
		>
			<Icon name="download" size="0.95rem" />
			{o.statsPdf}
		</a>
		<button
			type="button"
			onclick={load}
			disabled={refreshing}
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

	{#if !loaded && !error}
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
			<div class="{card} h-96 p-6 lg:col-span-2">
				<div class="h-5 w-40 animate-pulse rounded bg-border-subtle"></div>
				<div class="mt-6 h-64 w-full animate-pulse rounded bg-border-subtle"></div>
			</div>
		</div>
	{:else if loaded}
		<!-- A refresh holds the figures on screen, slightly dimmed, until the new
		     ones arrive: nothing jumps and nothing the reader chose is lost. -->
		<div class="transition-opacity duration-150 {refreshing ? 'opacity-60' : ''}">
			<div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<!-- 1. Applications: the funnel and its pace -->
				<section class="{card} flex flex-col p-5 sm:p-6" aria-labelledby="overview-applications">
					<div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
						<h2 id="overview-applications" class={sectionTitle}>{o.applications}</h2>
						<p class="text-[0.875rem] text-ink-muted tabular-nums">
							{o.submittedOf
								.replace('{submitted}', String(submittedCount))
								.replace('{total}', String(people.length))}
						</p>
					</div>

					<div class="mt-5">
						<ShareBar rows={shares} fills={fill} label={statusLabel} description={o.funnelLabel} />
					</div>

					<div class="mt-auto pt-8">
						<div class="border-t border-border-subtle pt-6">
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
					</div>
				</section>

				<!-- 2. Your part -->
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
			</div>

			<!-- The messages that are switched on. Each draws itself or nothing, and
				     the row takes whatever width that leaves. -->
			<div class="mt-4 grid grid-cols-[repeat(auto-fit,minmax(18rem,1fr))] gap-4 empty:hidden">
				<AnnouncementCard kind="draft" />
				<AnnouncementCard kind="reminder" />
				<AnnouncementCard kind="thanks" />
			</div>

			<!-- 3. Who: one control above everything it scopes -->
			<section class="mt-10" aria-labelledby="overview-who">
				<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
					<h2 id="overview-who" class={sectionTitle}>{o.who[cohortKey]}</h2>
					<div
						class="inline-flex rounded-md border border-border-subtle bg-surface-raised p-0.5"
						role="group"
						aria-label={o.cohortLabel}
					>
						{#each COHORTS as key (key)}
							<button
								type="button"
								aria-pressed={cohortKey === key}
								onclick={() => (chosen = key)}
								class="rounded-[5px] px-3 py-1 text-[0.8125rem] text-ink-muted transition-colors duration-150 hover:text-ink aria-pressed:bg-ink aria-pressed:text-white"
							>
								{o.cohort[key]}
								<span class="ml-1 tabular-nums opacity-70">{groups[key].length}</span>
							</button>
						{/each}
					</div>
				</div>

				{#if cohort.length}
					<div class="{card} mt-4 divide-y divide-border-subtle">
						<div
							class="grid gap-8 p-5 sm:p-6 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:gap-10"
						>
							<div>
								<h3 class={chartTitle}>{o.universities}</h3>
								<div class="mt-4">
									<BarList rows={places.top} total={placedCount} />
								</div>
								{#if places.rest}
									<p class="mt-3 text-[0.8125rem] text-ink-muted">{o.others(places.rest)}</p>
								{/if}

								<!-- The server's reading of the degree each applicant typed. -->
								<h3 class="mt-8 {chartTitle}">{o.studying}</h3>
								<div class="mt-4">
									<BarList
										rows={fieldRows}
										label={(key) => admin.fields[key as keyof typeof admin.fields] ?? key}
									/>
								</div>
							</div>

							<div class="flex flex-col gap-8">
								<div>
									<h3 class={chartTitle}>{o.levels}</h3>
									<div class="mt-4">
										<BarList
											rows={levelRows.filter((row) => row.n)}
											label={optionOf('study_level')}
										/>
									</div>
								</div>
								<!-- Side by side on one scale and one baseline: a column in one compares
							     directly with a column in the other. Each gets width by how many columns it
							     draws, so they are the same width in both, and the plots take the height
							     left in the panel. -->
								<div
									class="grid flex-1 gap-x-6"
									style="grid-template-columns: {bachelors.length}fr {masters.length}fr"
								>
									<div class="flex min-w-0 flex-col">
										<h3 class={chartTitle}>{o.bachelorYears}</h3>
										<div class="mt-4 flex flex-1 flex-col">
											<Columns rows={bachelors} max={yearMax} name={o.yearLabel} />
										</div>
									</div>
									<div class="flex min-w-0 flex-col">
										<h3 class={chartTitle}>{o.masterYears}</h3>
										<div class="mt-4 flex flex-1 flex-col">
											<Columns rows={masters} max={yearMax} name={yearName} />
										</div>
									</div>
								</div>
							</div>
						</div>

						<div class="grid gap-8 p-5 sm:p-6 md:grid-cols-2 md:gap-10">
							<div class="flex flex-col justify-between gap-8">
								<div>
									<h3 class={chartTitle}>{o.gender}</h3>
									<div class="mt-4">
										<ShareBar
											rows={genderRows}
											fills={genderFill}
											label={optionOf('gender')}
											description={o.gender}
										/>
									</div>
								</div>
								<div>
									<h3 class={chartTitle}>{o.first}</h3>
									<div class="mt-4">
										<ShareBar
											rows={firstRows}
											fills={firstTimerFill}
											label={firstLabel}
											description={o.first}
										/>
									</div>
								</div>
							</div>
							<div class="flex flex-col">
								<h3 class={chartTitle}>{o.heard}</h3>
								<div class="mt-4 flex flex-1 flex-col">
									<BarList rows={channelRows} label={optionOf('heard_about')} />
								</div>
							</div>
						</div>
					</div>
				{:else}
					<p
						class="mt-4 rounded-lg border border-dashed border-border-subtle px-5 py-8 text-center text-[0.9375rem] text-ink-muted"
					>
						{o.nobody[cohortKey]}
					</p>
				{/if}
			</section>

			<!-- 4. Teams and orders: always those with a place -->
			{#if groups.confirmed.length}
				<div class="mt-10 grid gap-4 lg:grid-cols-2">
					<section class="{card} p-5 sm:p-6" aria-labelledby="overview-teams">
						<div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
							<h2 id="overview-teams" class={sectionTitle}>{o.teams}</h2>
							<a
								href="/admin/people?tab=teams"
								class="inline-flex items-center gap-1.5 text-[0.875rem] text-teal-700 hover:underline"
							>
								{o.openTeams}
								<Icon name="arrow-right" size="0.85rem" />
							</a>
						</div>
						<div class="mt-5">
							<ShareBar
								rows={situations}
								fills={teamFill}
								label={(key) => o.situation[key as keyof typeof o.situation]}
								description={o.teams}
								list
							/>
						</div>
					</section>

					<section class="{card} flex flex-col p-5 sm:p-6" aria-labelledby="overview-orders">
						<h2 id="overview-orders" class={sectionTitle}>{o.logistics}</h2>
						<div class="mt-5 grid flex-1 gap-8 sm:grid-cols-2">
							<div class="flex flex-col">
								<h3 class={chartTitle}>{o.shirts}</h3>
								<div class="mt-4 flex flex-1 flex-col">
									<Columns rows={orders.shirts} />
								</div>
							</div>
							<div>
								<h3 class={chartTitle}>{o.diets}</h3>
								<div class="mt-4">
									{#if orders.diets.length}
										<BarList
											rows={orders.diets}
											label={optionOf('diet')}
											total={groups.confirmed.length}
										/>
									{:else}
										<p class="text-[0.8125rem] text-ink-muted">{o.noDiets}</p>
									{/if}
								</div>
							</div>
						</div>
						{#if orders.dietNotes || orders.accessNotes}
							<p class="mt-5 text-[0.8125rem] text-ink-muted">
								{#if orders.dietNotes}{o.dietNotes(orders.dietNotes)}{/if}
								{#if orders.dietNotes && orders.accessNotes}<span aria-hidden="true"> · </span>{/if}
								{#if orders.accessNotes}{o.accessNotes(orders.accessNotes)}{/if}
							</p>
						{/if}
					</section>
				</div>
			{/if}
		</div>
	{/if}
</AdminShell>
