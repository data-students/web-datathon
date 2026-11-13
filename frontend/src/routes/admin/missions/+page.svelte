<script lang="ts">
	/**
	 * Running Data Missions on the day.
	 *
	 * Four jobs, top to bottom in the order they are needed: set a phone up to
	 * scan one mission (or the prize stand), see how many people are playing and
	 * at which level, move or pause a mission when the programme slips, and open
	 * the prize stand. Any staff account can do all of it — the organisers asked
	 * for one role, not a scanner/manager split.
	 *
	 * Times are typed and shown in Barcelona time whatever the laptop's zone.
	 */
	import { onMount, type Snippet } from 'svelte';
	import { admin } from '$lib/content/admin';
	import { en } from '$lib/i18n/en';
	import {
		MISSIONS,
		PRIZE,
		TIERS,
		standOpen,
		withSettings,
		type MissionId,
		type MissionSetting,
		type ScanMode
	} from '$lib/missions/missions';
	import { parseMadridDateTime, toMadridDateTimeInput } from '$lib/missions/time';
	import { missionsAdminSource, type MissionsOverview } from '$lib/missions/source';
	import { isAdmin } from '$lib/stores/auth';
	import AdminShell from '$lib/components/admin/AdminShell.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	const a = admin.missions;
	const names = en.portal.missions.items;
	const tierNames = en.portal.missions.tiers;

	let settings = $state<MissionSetting[]>([]);
	let overview = $state<MissionsOverview | null>(null);
	let loading = $state(true);
	let failed = $state(false);

	async function load() {
		loading = true;
		failed = false;
		try {
			// Overview is admin-only stats on the 735 participants
			// (backend/extensions/missions.go); a volunteer's session can set up
			// and run the scanner below with just `settings`, so it is not asked
			// for one, rather than loading it and having the 403 fail the page.
			[settings, overview] = await Promise.all([
				missionsAdminSource.settings(),
				$isAdmin ? missionsAdminSource.overview() : Promise.resolve(null)
			]);
		} catch {
			failed = true;
		} finally {
			loading = false;
		}
	}

	onMount(load);

	const missions = $derived(withSettings(settings));

	/* ---- Scan set-up ---- */
	let mode = $state<ScanMode>('visit');
	let target = $state<MissionId>('checkin');
	// The prize stand is one place for every level: no mission to pick.
	const scanHref = $derived(
		`/admin/missions/scan?mission=${encodeURIComponent(mode === 'prize' ? PRIZE : target)}&mode=${mode}`
	);

	/* ---- Schedule and prize stand ---- */
	type Row = MissionId | typeof PRIZE;
	let rowState = $state<Partial<Record<Row, 'saving' | 'saved' | 'invalid' | 'failed'>>>({});

	// The stand opens with the closing ceremony unless staff save a time of its own.
	const ceremonyAt = $derived(missions.find((m) => m.id === 'ceremonia')!.scheduledAt);
	const stand = $derived(settings.find((s) => s.mission === PRIZE));
	const standAt = $derived(stand?.scheduledAt ?? ceremonyAt);
	const standNow = $derived(standOpen(settings));

	async function save(event: SubmitEvent, id: Row) {
		event.preventDefault();
		const form = new FormData(event.currentTarget as HTMLFormElement);
		const at = parseMadridDateTime(String(form.get('scheduledAt') ?? ''));
		if (at === null) {
			rowState[id] = 'invalid';
			return;
		}
		const state = String(form.get('state'));
		const defaultAt = id === PRIZE ? ceremonyAt : MISSIONS.find((m) => m.id === id)?.scheduledAt;
		rowState[id] = 'saving';
		try {
			await missionsAdminSource.saveSetting({
				mission: id,
				// Left as the default, it stays the default: a later change to the
				// programme in code is not shadowed by a copy saved here.
				scheduledAt: defaultAt && Date.parse(defaultAt) === at ? null : new Date(at).toISOString(),
				activeOverride: state === 'auto' ? null : state === 'active'
			});
			settings = await missionsAdminSource.settings();
			rowState[id] = 'saved';
		} catch {
			rowState[id] = 'failed';
		}
	}

	const field =
		'rounded-md border border-border-subtle bg-surface-raised px-3 py-2 text-[0.9375rem] text-ink focus:border-ink/40';
</script>

{#snippet setting(id: Row, scheduledAt: string, activeOverride: boolean | null, label: Snippet)}
	{@const row = rowState[id]}
	<form
		onsubmit={(event) => save(event, id)}
		class="flex flex-col gap-3 lg:grid lg:grid-cols-[14rem_15rem_11rem_1fr] lg:items-end lg:gap-5"
	>
		<div class="min-w-0">{@render label()}</div>

		<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
			{a.schedule.time}
			<input
				type="datetime-local"
				name="scheduledAt"
				value={toMadridDateTimeInput(Date.parse(scheduledAt))}
				class="{field} w-full"
			/>
		</label>

		<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
			{a.schedule.state}
			<select
				name="state"
				value={activeOverride === null ? 'auto' : activeOverride ? 'active' : 'inactive'}
				class="{field} w-full"
			>
				<option value="auto">{a.schedule.auto}</option>
				<option value="active">{a.schedule.active}</option>
				<option value="inactive">{a.schedule.inactive}</option>
			</select>
		</label>

		<div class="flex items-center gap-3">
			<button
				type="submit"
				disabled={row === 'saving'}
				class="h-11 sm:h-10 rounded-md border border-border-subtle px-4 text-[0.875rem] transition-colors hover:border-ink/25 hover:bg-surface disabled:opacity-50"
			>
				{a.schedule.save}
			</button>
			<span class="text-[0.8125rem]" role="status">
				{#if row === 'saved'}
					<span class="text-success">{a.schedule.saved}</span>
				{:else if row === 'invalid'}
					<span class="text-danger">{a.schedule.invalidTime}</span>
				{:else if row === 'failed'}
					<span class="text-danger">{a.loadFailed}</span>
				{/if}
			</span>
		</div>
	</form>
{/snippet}

<AdminShell title={a.title}>
	{#snippet actions()}
		<button
			type="button"
			onclick={load}
			disabled={loading}
			class="rounded-md border border-border-subtle min-h-11 px-3 py-2.5 sm:min-h-0 sm:py-1.5 text-[0.875rem] transition-colors duration-150 hover:border-ink/25 hover:bg-surface disabled:opacity-50"
		>
			{admin.queue.refresh}
		</button>
	{/snippet}

	{#if failed}
		<p
			class="mb-5 flex flex-wrap items-center gap-3 rounded-md border border-danger/30 bg-danger/5 px-4 py-3 text-[0.875rem] text-danger"
			role="alert"
		>
			<Icon name="alert" size="1.1rem" />
			{a.loadFailed}
			<button type="button" onclick={load} class="underline underline-offset-2">{a.retry}</button>
		</p>
	{/if}

	<div class="flex flex-col gap-6">
		<!-- Scan set-up -->
		<section class="rounded-lg border border-border-subtle bg-surface-raised p-5 sm:p-6">
			<h2 class="text-[1.125rem] font-medium">{a.scan.title}</h2>
			<p class="mt-1 text-[0.9375rem] text-ink-muted">{a.scan.lead}</p>

			<div class="mt-5 flex flex-col gap-5 sm:flex-row sm:flex-wrap sm:items-end">
				<fieldset>
					<legend class="text-[0.875rem] text-ink-muted">{a.scan.mode}</legend>
					<div class="mt-2 flex flex-wrap gap-4">
						{#each ['visit', 'prize'] as const as option (option)}
							<label class="flex items-center gap-2 text-[0.9375rem]">
								<input type="radio" name="mode" value={option} bind:group={mode} class="size-4" />
								{option === 'visit' ? a.scan.visit : a.scan.prize}
							</label>
						{/each}
					</div>
				</fieldset>

				{#if mode === 'visit'}
					<label class="flex flex-col gap-2 text-[0.875rem] text-ink-muted">
						{a.scan.mission}
						<select bind:value={target} class={field}>
							{#each MISSIONS as mission (mission.id)}
								<option value={mission.id}>{mission.code} · {names[mission.id].name}</option>
							{/each}
						</select>
					</label>
				{/if}

				<a
					href={scanHref}
					class="inline-flex h-11 sm:h-10 items-center justify-center gap-2 rounded-md bg-night px-4 text-[0.9375rem] font-medium text-white transition-colors hover:bg-night-raised"
				>
					<Icon name="camera" size="1.1rem" />
					{a.scan.open}
				</a>
			</div>
		</section>

		<!-- Overview -->
		{#if overview}
			<div class="grid gap-3 sm:grid-cols-2">
				<div class="rounded-lg border border-border-subtle bg-surface-raised p-5">
					<p class="text-[2rem] leading-none font-medium tabular-nums">{overview.players}</p>
					<p class="mt-2 text-[0.875rem] text-ink-muted">{a.overview.players(overview.players)}</p>
				</div>
				<div class="rounded-lg border border-border-subtle bg-surface-raised p-5">
					<table class="w-full text-left text-[0.875rem] tabular-nums">
						<thead class="text-ink-muted">
							<tr>
								<th class="pb-2 font-normal">{a.overview.level}</th>
								<th class="pb-2 text-right font-normal">{a.overview.reached}</th>
								<th class="pb-2 text-right font-normal">{a.overview.given}</th>
							</tr>
						</thead>
						<tbody>
							{#each [...TIERS].reverse() as [min, tier] (tier)}
								<tr class="border-t border-border-subtle">
									<td class="py-1.5"
										>{tierNames[tier]} <span class="text-ink-muted">· {min}</span></td
									>
									<td class="py-1.5 text-right">{overview.reached[tier]}</td>
									<td class="py-1.5 text-right">{overview.given[tier]}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</div>
		{/if}

		<!-- Schedule -->
		<section class="rounded-lg border border-border-subtle bg-surface-raised p-5 sm:p-6">
			<h2 class="text-[1.125rem] font-medium">{a.schedule.title}</h2>
			<p class="mt-1 text-[0.9375rem] text-ink-muted">{a.schedule.lead}</p>

			<ul class="mt-5 flex flex-col divide-y divide-border-subtle">
				{#each missions as mission (mission.id)}
					{@const counts = overview?.perMission[mission.id]}
					<li class="py-4">
						{#snippet label()}
							<p class="font-medium">
								<span class="font-mono text-[0.875rem] text-ink-muted">{mission.code}</span>
								{names[mission.id].name}
							</p>
							{#if counts}
								<p class="mt-1 text-[0.8125rem] text-ink-muted tabular-nums">
									{counts.done}
									{a.overview.done}
								</p>
							{/if}
						{/snippet}
						{@render setting(mission.id, mission.scheduledAt, mission.activeOverride, label)}
					</li>
				{/each}
			</ul>
		</section>

		<!-- Prize stand: one row like a mission's, opened by default with the ceremony. -->
		<section class="rounded-lg border border-border-subtle bg-surface-raised p-5 sm:p-6">
			<h2 class="text-[1.125rem] font-medium">{a.stand.title}</h2>
			<p class="mt-1 text-[0.9375rem] text-ink-muted">{a.stand.lead}</p>
			<div class="mt-5">
				{#snippet standLabel()}
					<p class="flex items-center gap-2 font-medium">
						<span
							class="size-2 rounded-full {standNow ? 'bg-success' : 'bg-danger'}"
							aria-hidden="true"
						></span>
						{standNow ? a.schedule.active : a.outcome.closed}
					</p>
				{/snippet}
				{@render setting(PRIZE, standAt, stand?.activeOverride ?? null, standLabel)}
			</div>
		</section>
	</div>
</AdminShell>
