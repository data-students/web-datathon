<script lang="ts">
	/**
	 * Running Data Missions on the day.
	 *
	 * Three jobs, top to bottom in the order they are needed: set a phone up to
	 * scan one mission, move or pause a mission when the programme slips, and
	 * see how many people are playing. Any staff account can do all three — the
	 * organisers asked for one role, not a scanner/manager split.
	 *
	 * Times are typed and shown in Barcelona time whatever the laptop's zone.
	 */
	import { onMount } from 'svelte';
	import { admin } from '$lib/content/admin';
	import { en } from '$lib/i18n/en';
	import {
		MISSIONS,
		SPECIAL,
		withSettings,
		type MissionId,
		type MissionSetting,
		type ScanMode
	} from '$lib/missions/missions';
	import { parseMadridDateTime, toMadridDateTimeInput } from '$lib/missions/time';
	import { missionsAdminSource, type MissionsOverview } from '$lib/missions/source';
	import AdminShell from '$lib/components/admin/AdminShell.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	const a = admin.missions;
	const names = en.portal.missions.items;

	let settings = $state<MissionSetting[]>([]);
	let overview = $state<MissionsOverview | null>(null);
	let loading = $state(true);
	let failed = $state(false);

	async function load() {
		loading = true;
		failed = false;
		try {
			[settings, overview] = await Promise.all([
				missionsAdminSource.settings(),
				missionsAdminSource.overview()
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
	let target = $state<MissionId | typeof SPECIAL>('checkin');
	// The whole-route prize is only ever handed over, never "attended".
	$effect(() => {
		if (mode === 'visit' && target === SPECIAL) target = 'checkin';
	});
	const scanHref = $derived(
		`/admin/missions/scan?mission=${encodeURIComponent(target)}&mode=${mode}`
	);

	/* ---- Schedule ---- */
	let rowState = $state<Partial<Record<MissionId, 'saving' | 'saved' | 'invalid' | 'failed'>>>({});

	async function save(event: SubmitEvent, id: MissionId) {
		event.preventDefault();
		const form = new FormData(event.currentTarget as HTMLFormElement);
		const at = parseMadridDateTime(String(form.get('scheduledAt') ?? ''));
		if (at === null) {
			rowState[id] = 'invalid';
			return;
		}
		const state = String(form.get('state'));
		const defaultAt = MISSIONS.find((m) => m.id === id)?.scheduledAt;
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

<AdminShell title={a.title}>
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

	{#if missionsAdminSource.mock}
		<p
			class="mb-5 flex items-center gap-3 rounded-md border border-caution/30 bg-caution/5 px-4 py-3 text-[0.875rem] text-caution"
		>
			<Icon name="alert" size="1.1rem" />
			{a.mock}
		</p>
	{/if}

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
						{#each ['visit', 'claim'] as const as option (option)}
							<label class="flex items-center gap-2 text-[0.9375rem]">
								<input type="radio" name="mode" value={option} bind:group={mode} class="size-4" />
								{option === 'visit' ? a.scan.visit : a.scan.claim}
							</label>
						{/each}
					</div>
				</fieldset>

				<label class="flex flex-col gap-2 text-[0.875rem] text-ink-muted">
					{a.scan.mission}
					<select bind:value={target} class={field}>
						{#each MISSIONS as mission (mission.id)}
							<option value={mission.id}>{mission.code} · {names[mission.id].name}</option>
						{/each}
						{#if mode === 'claim'}
							<option value={SPECIAL}>{a.scan.special}</option>
						{/if}
					</select>
				</label>

				<a
					href={scanHref}
					class="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-night px-4 text-[0.9375rem] font-medium text-white transition-colors hover:bg-night-raised"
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
					<p class="text-[2rem] leading-none font-medium tabular-nums">
						{overview.specialClaimed}
					</p>
					<p class="mt-2 text-[0.875rem] text-ink-muted">
						{a.overview.special(overview.specialClaimed)}
					</p>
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
					{@const row = rowState[mission.id]}
					<li class="py-4">
						<form
							onsubmit={(event) => save(event, mission.id)}
							class="flex flex-col gap-3 lg:grid lg:grid-cols-[14rem_15rem_11rem_1fr] lg:items-end lg:gap-5"
						>
							<div class="min-w-0">
								<p class="font-medium">
									<span class="font-mono text-[0.875rem] text-ink-muted">{mission.code}</span>
									{names[mission.id].name}
								</p>
								{#if counts}
									<p class="mt-1 text-[0.8125rem] text-ink-muted tabular-nums">
										{counts.done}
										{a.overview.done} · {counts.claimed}
										{a.overview.claimed(counts.claimed)}
									</p>
								{/if}
							</div>

							<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
								{a.schedule.time}
								<input
									type="datetime-local"
									name="scheduledAt"
									value={toMadridDateTimeInput(Date.parse(mission.scheduledAt))}
									class="{field} w-full"
								/>
							</label>

							<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
								{a.schedule.state}
								<select
									name="state"
									value={mission.activeOverride === null
										? 'auto'
										: mission.activeOverride
											? 'active'
											: 'inactive'}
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
									class="h-10 rounded-md border border-border-subtle px-4 text-[0.875rem] transition-colors hover:border-ink/25 hover:bg-surface disabled:opacity-50"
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
					</li>
				{/each}
			</ul>
		</section>
	</div>
</AdminShell>
