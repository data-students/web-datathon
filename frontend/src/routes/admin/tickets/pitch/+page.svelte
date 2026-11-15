<script lang="ts">
	/**
	 * Running the final presentations.
	 *
	 * Before: decide the juries (how many, where, which challenges each one
	 * hears), draw a random order inside each, look it over, publish. After:
	 * one queue per jury, its scanner one tap away, and the manual fixes the
	 * day will need — a turn started when nobody scanned ("Comença
	 * presentació"), skipped, put back or moved. A turn holding its jury past the
	 * margin is flagged; automatic advance (off until switched on) moves it on.
	 *
	 * Juries are set challenge by challenge — each challenge picks one jury — so
	 * a challenge in two juries cannot even be entered. Once published, changing
	 * them is a rebalance: whole challenges that have not started move, and the
	 * server refuses anything else.
	 *
	 * Every change asks for a reason and goes to the log with the staff account.
	 *
	 * Several staff work the draft between 12:00 and 12:40: every move, add and publish carries the draft this screen showed, so
	 * nobody acts on an order somebody else has just redrawn. A draw is replayed
	 * from its seed, which the log keeps.
	 *
	 * With the side rounds on (PITCH_ROUNDS_ENABLED), once the order is out a
	 * team can get a second turn at the end of another jury's queue — its side
	 * challenge's round, or moved up by the AED jury. A team then shows in two
	 * queues; a turn too close to its other one is refused, or flagged live.
	 */
	import { onMount } from 'svelte';
	import { admin } from '$lib/content/admin';
	import { parseMadridDateTime, toMadridDateTimeInput } from '$lib/missions/time';
	import {
		PITCH_MINUTES_PER_TEAM,
		PITCH_START,
		type PitchJury,
		type PitchStatus
	} from '$lib/tickets/pitch';
	import type { Manual } from '$lib/tickets/vr';
	import {
		TicketsError,
		ticketsAdminSource,
		type PitchOverride,
		type PitchSchedule
	} from '$lib/tickets/source';
	import AdminShell from '$lib/components/admin/AdminShell.svelte';
	import TicketsTabs from '$lib/components/admin/TicketsTabs.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	const a = admin.tickets;
	const p = a.pitch;

	let schedule = $state<PitchSchedule | null>(null);
	let loading = $state(true);
	let failed = $state(false);

	async function load() {
		loading = true;
		failed = false;
		try {
			schedule = await ticketsAdminSource.pitchSchedule();
			if (!juriesDirty) resetJuries();
		} catch {
			failed = true;
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		load();
		// A jury's scanner moves the queue from another phone; a refresh a
		// minute keeps this list honest without anyone asking.
		const id = setInterval(() => {
			if (document.visibilityState === 'visible') load();
		}, 30_000);
		return () => clearInterval(id);
	});

	const errorText = (e: unknown) =>
		(e instanceof TicketsError && a.errors[e.code]) || a.errors.generic;

	const time = (iso: string) =>
		new Date(iso).toLocaleTimeString('en-GB', {
			timeZone: 'Europe/Madrid',
			hour: '2-digit',
			minute: '2-digit'
		});
	const dayTime = (iso: string) =>
		new Date(iso).toLocaleString('en-GB', {
			timeZone: 'Europe/Madrid',
			weekday: 'long',
			hour: '2-digit',
			minute: '2-digit'
		});

	/* ---- Juries, edited as a copy until saved ---- */

	let juries = $state<PitchJury[]>([]);
	/** challenge id → jury number, or 0 for none. */
	let owner = $state<Record<string, number>>({});
	let juriesDirty = $state(false);
	let juriesNote = $state<{ ok: boolean; text: string } | null>(null);

	function resetJuries() {
		if (!schedule) return;
		juries = schedule.juries.map((j) => ({ ...j, challenges: [] }));
		owner = Object.fromEntries(
			schedule.challenges.map((c) => [
				c.id,
				schedule!.juries.find((j) => j.challenges.includes(c.id))?.number ?? 0
			])
		);
		juriesDirty = false;
	}

	function addJury() {
		const number = Math.max(0, ...juries.map((j) => j.number)) + 1;
		// Participants read this name on their team page, so it starts in Catalan.
		juries = [...juries, { number, label: `Jurat ${number}`, room: '', challenges: [] }];
		juriesDirty = true;
	}

	function removeJury(number: number) {
		juries = juries.filter((j) => j.number !== number);
		for (const id of Object.keys(owner)) if (owner[id] === number) owner[id] = 0;
		juriesDirty = true;
	}

	async function saveJuries(event: SubmitEvent) {
		event.preventDefault();
		const reason = String(new FormData(event.currentTarget as HTMLFormElement).get('reason') ?? '');
		const next = juries.map((j) => ({
			...j,
			challenges: Object.keys(owner).filter((id) => owner[id] === j.number)
		}));
		juriesNote = null;
		try {
			if (schedule?.published) {
				const { moved } = await ticketsAdminSource.rebalancePitch(next, reason);
				juriesNote = { ok: true, text: p.juries.moved(moved.length) };
			} else {
				await ticketsAdminSource.saveJuries(next, reason);
				juriesNote = { ok: true, text: p.juries.saved };
			}
			juriesDirty = false;
			await load();
		} catch (e) {
			juriesNote = { ok: false, text: errorText(e) };
		}
	}

	/* ---- Drawing and publishing ---- */

	let drawNote = $state('');

	async function draw(event: SubmitEvent) {
		event.preventDefault();
		const form = new FormData(event.currentTarget as HTMLFormElement);
		const start = parseMadridDateTime(String(form.get('start')));
		drawNote = '';
		juriesNote = null;
		if (start === null) {
			drawNote = admin.missions.schedule.invalidTime;
			return;
		}
		const seed = String(form.get('seed') ?? '').trim();
		try {
			schedule = await ticketsAdminSource.generatePitch({
				startAt: new Date(start).toISOString(),
				minutesPerTeam: Number(form.get('minutes')),
				...(seed ? { seed: Number(seed) } : {}),
				draft: schedule?.draft
			});
		} catch (e) {
			drawNote = errorText(e);
			if (e instanceof TicketsError && e.code === 'changed') await load();
		}
	}

	/* ---- A team left out, put in by hand before publishing ---- */

	let adding = $state<string | null>(null);
	let addNote = $state('');
	async function addTeam(event: SubmitEvent, team: string) {
		event.preventDefault();
		const form = new FormData(event.currentTarget as HTMLFormElement);
		addNote = '';
		try {
			await ticketsAdminSource.pitchOverride({
				action: 'add',
				team,
				jury: Number(form.get('jury')),
				reason: String(form.get('reason') ?? ''),
				draft: schedule?.draft
			});
			adding = null;
			await load();
		} catch (e) {
			addNote = errorText(e);
			if (e instanceof TicketsError && e.code === 'changed') await load();
		}
	}

	let publishNote = $state('');
	async function publish() {
		if (!confirm(p.confirmPublish)) return;
		publishNote = '';
		try {
			await ticketsAdminSource.publishPitch(schedule?.draft);
			await load();
		} catch (e) {
			publishNote = errorText(e);
			if (e instanceof TicketsError && e.code === 'changed') await load();
		}
	}

	/* ---- One team's change ---- */

	let editing = $state<string | null>(null);
	let action = $state<PitchOverride['action']>('start');
	let saving = $state(false);
	let formError = $state('');

	function edit(team: string | null, first: PitchOverride['action'] = 'start') {
		editing = team;
		action = first;
		formError = '';
	}

	/* ---- Windows: the challenge choice and signing up to present ---- */

	type WindowKey = 'challenge' | 'registration';
	let windowNote = $state<Record<WindowKey, string>>({ challenge: '', registration: '' });
	async function setWindow(event: SubmitEvent, key: WindowKey) {
		event.preventDefault();
		const form = new FormData(event.currentTarget as HTMLFormElement);
		const manual = String(form.get('state')) as Manual;
		const reason = String(form.get('reason') ?? '');
		windowNote[key] = '';
		try {
			await (key === 'challenge'
				? ticketsAdminSource.setChallengePick(manual, reason)
				: ticketsAdminSource.setRegistration(manual, reason));
			await load();
		} catch (e) {
			windowNote[key] = errorText(e);
		}
	}

	/* ---- Automatic advance ---- */

	let autoNote = $state('');
	async function setAuto(event: SubmitEvent) {
		event.preventDefault();
		const reason = String(new FormData(event.currentTarget as HTMLFormElement).get('reason') ?? '');
		autoNote = '';
		try {
			await ticketsAdminSource.setPitchAuto(!schedule?.autoAdvance, reason);
			await load();
		} catch (e) {
			autoNote = errorText(e);
		}
	}

	async function submitChange(
		event: SubmitEvent,
		team: string,
		shown: { jury: number; status: PitchStatus; manual: Manual }
	) {
		event.preventDefault();
		const form = new FormData(event.currentTarget as HTMLFormElement);
		const reason = String(form.get('reason') ?? '');
		const change = (
			action === 'remove'
				? { action, team, queue: shown.jury, reason }
				: action === 'move'
					? {
							action,
							team,
							jury: Number(form.get('jury')),
							position: Number(form.get('position')),
							reason
						}
					: { action, team, reason }
		) as PitchOverride;
		// What this screen showed, so a change somebody else made meanwhile is
		// refused instead of overwritten; and which of the team's turns it is.
		change.expect = { jury: shown.jury, status: shown.status, manual: shown.manual };
		change.queue = shown.jury;
		if (!schedule?.published) change.draft = schedule?.draft;
		saving = true;
		formError = '';
		try {
			await ticketsAdminSource.pitchOverride(change);
			editing = null;
			await load();
		} catch (e) {
			formError = errorText(e);
			// Another staff member got there first: show what they left.
			if (e instanceof TicketsError && e.code === 'changed') await load();
		} finally {
			saving = false;
		}
	}

	/** A team can be in two queues: a row is a team in one jury. */
	const rowKey = (row: { team: string; jury: number }) => `${row.jury}/${row.team}`;
	/** A second turn has its own place: no move across queues, but it can be taken away. */
	const actionsFor = (kind: string) =>
		Object.entries(p.actions).filter(([value]) =>
			kind === 'main' ? value !== 'remove' : value !== 'move'
		);

	/* ---- A second turn: a side round, or moved up by the AED ---- */

	let turnNote = $state<Record<number, string>>({});
	async function addTurn(event: SubmitEvent, jury: number) {
		event.preventDefault();
		const form = new FormData(event.currentTarget as HTMLFormElement);
		turnNote[jury] = '';
		try {
			await ticketsAdminSource.addTurn({
				team: String(form.get('team')),
				jury,
				kind: String(form.get('kind')) === 'promoted' ? 'promoted' : 'side',
				reason: String(form.get('reason') ?? ''),
				force: form.get('force') === 'on'
			});
			(event.currentTarget as HTMLFormElement).reset();
			await load();
		} catch (e) {
			turnNote[jury] = errorText(e);
		}
	}
	/** Every team with a drawn turn, by name: who can be given a second one. */
	const drawnTeams = $derived(
		(schedule?.rows ?? [])
			.filter((r) => r.kind === 'main')
			.sort((x, y) => x.teamName.localeCompare(y.teamName))
	);
	const sideJuries = $derived(new Set((schedule?.sides ?? []).map((s) => s.jury)));

	/* ---- The side challenges, edited as a copy until saved ---- */

	let sides = $state<{ id: string; name: string; jury: number }[]>([]);
	let sidesDirty = $state(false);
	let sidesNote = $state<{ ok: boolean; text: string } | null>(null);
	$effect(() => {
		if (schedule && !sidesDirty) sides = schedule.sides.map((s) => ({ ...s }));
	});
	async function saveSides(event: SubmitEvent) {
		event.preventDefault();
		const reason = String(new FormData(event.currentTarget as HTMLFormElement).get('reason') ?? '');
		sidesNote = null;
		try {
			await ticketsAdminSource.saveSides(
				sides.map((s) => ({ ...s, jury: Number(s.jury) })),
				reason
			);
			sidesDirty = false;
			sidesNote = { ok: true, text: p.sides.saved };
			await load();
		} catch (e) {
			sidesNote = { ok: false, text: errorText(e) };
		}
	}

	const queues = $derived(
		(schedule?.juries ?? []).map((jury) => ({
			jury,
			rows: (schedule?.rows ?? []).filter((r) => r.jury === jury.number)
		}))
	);

	const field =
		'rounded-md border border-border-subtle bg-surface-raised px-3 py-2 text-[0.9375rem] text-ink focus:border-ink/40';
	const button =
		'h-11 sm:h-10 rounded-md border border-border-subtle px-4 text-[0.875rem] transition-colors hover:border-ink/25 hover:bg-surface disabled:opacity-50';
	const primary =
		'h-11 sm:h-10 rounded-md bg-night px-4 text-[0.875rem] font-medium text-white transition-colors hover:bg-night-raised disabled:opacity-50';

	const sideName = (id: string | null) =>
		schedule?.sides.find((s) => s.id === id)?.name ?? id ?? '';

	const statusTone = {
		pending: 'text-ink-muted',
		done: 'text-success',
		skipped: 'text-danger'
	} as const;
</script>

{#snippet windowSwitch(
	key: WindowKey,
	title: string,
	lead: string,
	state: { manual: Manual; open: boolean }
)}
	<section class="rounded-lg border border-border-subtle bg-surface-raised p-5">
		<div class="flex flex-wrap items-center gap-3">
			<h2 class="text-[1.125rem] font-medium">{title}</h2>
			<span class="flex items-center gap-2 text-[0.875rem]">
				<span
					class="size-2.5 rounded-full {state.open ? 'bg-success' : 'bg-ink-muted'}"
					aria-hidden="true"
				></span>
				{state.open ? p.window.open : p.window.closed}
			</span>
		</div>
		<p class="mt-1 text-[0.9375rem] text-pretty text-ink-muted">{lead}</p>
		<form onsubmit={(event) => setWindow(event, key)} class="mt-4 flex flex-wrap items-end gap-3">
			<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
				{p.window.state}
				<select name="state" class={field} value={state.manual}>
					{#each ['auto', 'on', 'off'] as const as option (option)}
						<option value={option}>{p.window.manual[option]}</option>
					{/each}
				</select>
			</label>
			{@render reasonField(`window-${key}`)}
			<button type="submit" class={button}>{p.window.apply}</button>
			{#if windowNote[key]}<span role="alert" class="text-[0.8125rem] text-danger"
					>{windowNote[key]}</span
				>{/if}
		</form>
	</section>
{/snippet}

{#snippet reasonField(id: string)}
	<label
		class="flex min-w-[min(100%,14rem)] flex-1 flex-col gap-1.5 text-[0.8125rem] text-ink-muted"
	>
		{a.reason}
		<input name="reason" autocomplete="off" class="{field} w-full" aria-describedby="{id}-hint" />
		<span id="{id}-hint" class="text-[0.75rem]">{a.reasonHint}</span>
	</label>
{/snippet}

<AdminShell title={a.title}>
	{#snippet actions()}
		<button
			type="button"
			onclick={load}
			disabled={loading}
			class="rounded-md border border-border-subtle min-h-11 px-3 py-2.5 sm:min-h-0 sm:py-1.5 text-[0.875rem] transition-colors duration-150 hover:border-ink/25 hover:bg-surface disabled:opacity-50"
		>
			{a.refresh}
		</button>
	{/snippet}

	<TicketsTabs />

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

	{#if schedule}
		<div class="flex flex-col gap-6">
			<!-- Where the order stands, and the one step that changes that. -->
			<section
				class="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border-subtle bg-surface-raised p-5"
			>
				<p class="flex items-center gap-2 text-[0.9375rem]">
					<span
						class="size-2.5 shrink-0 rounded-full {schedule.published
							? 'bg-success'
							: 'bg-caution'}"
						aria-hidden="true"
					></span>
					{schedule.published
						? p.state.published
						: schedule.draft
							? p.state.draftN(schedule.draft)
							: p.state.draft}
				</p>
				{#if !schedule.published}
					<div class="flex flex-wrap items-center gap-3">
						{#if publishNote}<span role="alert" class="text-[0.8125rem] text-danger"
								>{publishNote}</span
							>{/if}
						<button
							type="button"
							onclick={publish}
							disabled={!schedule.rows.length}
							class={primary}
						>
							{p.publish}
						</button>
					</div>
				{/if}
			</section>

			<!-- Drawing the order: only until it is published. First on the page, on
			     a phone too: on Sunday at 12:05 it is the step staff come here for. -->
			{#if !schedule.published}
				<section class="rounded-lg border border-border-subtle bg-surface-raised p-5 sm:p-6">
					<h2 class="text-[1.125rem] font-medium">{p.draw.title}</h2>
					<p class="mt-1 text-[0.9375rem] text-pretty text-ink-muted">
						{schedule.rounds ? p.draw.leadRounds : p.draw.lead}
					</p>
					<form onsubmit={draw} class="mt-5 flex flex-wrap items-end gap-3">
						<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
							{p.draw.start}
							<input
								name="start"
								type="datetime-local"
								required
								value={toMadridDateTimeInput(Date.parse(PITCH_START))}
								class={field}
							/>
						</label>
						<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
							{p.draw.minutes}
							<input
								name="minutes"
								type="number"
								min="1"
								max="60"
								required
								value={schedule.minutesPerTeam || PITCH_MINUTES_PER_TEAM}
								class="{field} w-28"
							/>
						</label>
						<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
							{p.draw.seed}
							<input
								name="seed"
								type="number"
								min="0"
								max="4294967295"
								autocomplete="off"
								aria-describedby="draw-seed-hint"
								class="{field} w-40"
							/>
						</label>
						<button type="submit" disabled={juriesDirty} class={button}>
							{schedule.rows.length ? p.draw.again : p.draw.submit}
						</button>
						{#if drawNote}<span role="alert" class="text-[0.8125rem] text-danger">{drawNote}</span
							>{/if}
					</form>
					<p id="draw-seed-hint" class="mt-2 text-[0.75rem] text-ink-muted">
						{p.draw.seedHint}
						{#if schedule.seed !== null}{p.draw.lastSeed(schedule.seed)}{/if}
					</p>
					{#if schedule.excluded.length}
						<div class="mt-5">
							<h3 class="text-[0.875rem] font-medium">{p.draw.excluded}</h3>
							<ul class="mt-2 flex flex-col gap-2 text-[0.875rem] text-ink-muted">
								{#each schedule.excluded as e (e.team)}
									<li>
										<div class="flex flex-wrap items-center gap-x-3 gap-y-1">
											<span>{e.teamName} — {p.draw.reasons[e.reason]}</span>
											{#if schedule.juries.length && adding !== e.team}
												<button
													type="button"
													onclick={() => {
														adding = e.team;
														addNote = '';
													}}
													aria-label="{p.draw.add}: {e.teamName}"
													class="underline underline-offset-2 hover:text-ink"
												>
													{p.draw.add}…
												</button>
											{/if}
										</div>
										{#if adding === e.team}
											<form
												onsubmit={(event) => addTeam(event, e.team)}
												class="mt-2 flex flex-wrap items-end gap-3 rounded-md bg-surface p-4"
											>
												<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
													{p.draw.add}
													<select name="jury" class={field}>
														{#each schedule.juries as j (j.number)}
															<option value={j.number}>{j.label}</option>
														{/each}
													</select>
												</label>
												{@render reasonField(`add-${e.team}`)}
												<button type="submit" class={primary}>{p.draw.addSubmit}</button>
												<button type="button" onclick={() => (adding = null)} class={button}>
													{a.cancel}
												</button>
												{#if addNote}<span role="alert" class="text-[0.8125rem] text-danger"
														>{addNote}</span
													>{/if}
											</form>
										{/if}
									</li>
								{/each}
							</ul>
						</div>
					{/if}
				</section>
			{/if}
			{#if !schedule.published}
				<!-- Before the order is drawn: Saturday morning teams pick their challenge,
				     which decides their jury; Sunday until 12:00 they sign up to present. -->
				{@render windowSwitch(
					'challenge',
					p.challengePick.title,
					p.challengePick.lead(dayTime(schedule.challengePick.closesAt)),
					schedule.challengePick
				)}
				{@render windowSwitch(
					'registration',
					p.registration.title,
					p.registration.lead(
						dayTime(schedule.registration.opensAt),
						dayTime(schedule.registration.closesAt),
						schedule.registration.registered
					),
					schedule.registration
				)}
			{/if}

			{#if schedule.published}
				<!-- Automatic advance: off until staff switch it on, with a reason. -->
				<section class="rounded-lg border border-border-subtle bg-surface-raised p-5">
					<div class="flex flex-wrap items-center gap-3">
						<h2 class="text-[1.125rem] font-medium">{p.auto.title}</h2>
						<span class="flex items-center gap-2 text-[0.875rem]">
							<span
								class="size-2.5 rounded-full {schedule.autoAdvance ? 'bg-success' : 'bg-ink-muted'}"
								aria-hidden="true"
							></span>
							{schedule.autoAdvance ? p.auto.on : p.auto.off}
						</span>
					</div>
					<p class="mt-1 text-[0.9375rem] text-pretty text-ink-muted">
						{p.auto.lead(schedule.alertMinutes, schedule.autoMinutes)}
					</p>
					<form onsubmit={setAuto} class="mt-4 flex flex-wrap items-end gap-3">
						{@render reasonField('auto')}
						<button type="submit" class={button}>
							{schedule.autoAdvance ? p.auto.turnOff : p.auto.turnOn}
						</button>
						{#if autoNote}<span role="alert" class="text-[0.8125rem] text-danger">{autoNote}</span
							>{/if}
					</form>
				</section>
			{/if}

			<!-- Queues: the screen's job on the day, so it comes first once there is one. -->
			{#if schedule.rows.length}
				<div class="grid gap-4 xl:grid-cols-2">
					{#each queues as { jury, rows } (jury.number)}
						{@const next = rows.find((r) => r.status === 'pending')}
						<section class="rounded-lg border border-border-subtle bg-surface-raised p-5">
							<div class="flex flex-wrap items-center justify-between gap-3">
								<h2 class="text-[1.125rem] font-medium">
									{jury.label}{jury.room ? ` · ${jury.room}` : ''}
								</h2>
								<a
									href="/admin/tickets/pitch/scan?jury={jury.number}"
									class="inline-flex h-11 sm:h-10 items-center gap-2 rounded-md bg-night px-4 text-[0.875rem] font-medium text-white transition-colors hover:bg-night-raised"
								>
									<Icon name="camera" size="1rem" />
									{p.queue.scanner}
								</a>
							</div>

							{#if !rows.length}
								<p class="mt-4 text-[0.875rem] text-ink-muted">{p.queue.empty}</p>
							{:else}
								<ol class="mt-4 flex flex-col divide-y divide-border-subtle">
									{#each rows as row (rowKey(row))}
										{@const isNext = row === next}
										<li class="py-3 {isNext ? '-mx-3 rounded-md bg-surface px-3' : ''}">
											<div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
												<span class="w-6 font-mono text-[0.8125rem] text-ink-muted tabular-nums">
													{row.position}
												</span>
												<span class="min-w-[8rem] flex-1 font-medium">
													{row.teamName}
													{#if isNext}
														<span
															class="ml-1.5 rounded-full bg-night px-2 py-0.5 align-middle text-[0.75rem] font-medium text-white"
														>
															{p.queue.next}
														</span>
													{/if}
												</span>
												<span class="text-[0.8125rem] {statusTone[row.status]}">
													{p.queue.status[row.status]}
												</span>
												{#if row.kind !== 'main'}
													<span class="text-[0.8125rem] font-medium text-ink"
														>· {p.queue.kinds[row.kind]}</span
													>
												{/if}
												{#if row.status === 'done' && !row.confirmed}
													<span class="text-[0.8125rem] text-caution">· {p.queue.unconfirmed}</span>
												{/if}
												{#if row.manual !== 'auto'}
													<span class="text-[0.8125rem] text-ink-muted"
														>· {a.vr.manual[row.manual]}</span
													>
												{/if}
											</div>
											<p class="mt-1 pl-9 text-[0.8125rem] text-ink-muted tabular-nums">
												{[
													row.challenge,
													...(row.sides.length
														? [p.queue.side(row.sides.map(sideName).join(', '))]
														: []),
													`${p.queue.planned} ${time(row.scheduledAt)}`,
													// The estimate only earns a place once it differs from the plan.
													...(row.status === 'pending' &&
													row.estimatedAt &&
													time(row.estimatedAt) !== time(row.scheduledAt)
														? [`${p.queue.expected} ${time(row.estimatedAt)}`]
														: [])
												].join(' · ')}
											</p>
											{#if row.evaluationTeamName || row.repoUrl}
												<p class="mt-1 pl-9 text-[0.8125rem] text-ink-muted">
													{[
														...(row.evaluationTeamName ? [p.queue.evaluationName(row.evaluationTeamName)] : [])
													].join(' · ')}
													{#if row.repoUrl}
														{row.evaluationTeamName ? ' · ' : ''}{p.queue.repoUrl}:
														<a href={row.repoUrl} target="_blank" rel="noopener noreferrer" class="underline"
															>{row.repoUrl}</a
														>
													{/if}
												</p>
											{/if}
											{#if row.status !== 'pending'}
												<p class="mt-1 pl-9 text-[0.8125rem] text-ink-muted">
													{p.queue.presented}:
													{row.checkins.map((c) => c.name).join(', ') || p.queue.nobody}
												</p>
											{/if}
											{#if row.conflict}
												<p
													role="alert"
													class="mt-2 ml-9 flex items-center gap-2 rounded-md border border-caution/30 bg-caution/5 px-3 py-2 text-[0.8125rem] text-caution"
												>
													<Icon name="alert" size="1rem" />
													{p.queue.conflict}
												</p>
											{/if}
											{#if row.overdue !== null}
												<p
													role="alert"
													class="mt-2 ml-9 flex items-center gap-2 rounded-md border border-danger/30 bg-danger/5 px-3 py-2 text-[0.8125rem] text-danger"
												>
													<Icon name="alert" size="1rem" />
													{p.queue.overdue(row.overdue)}
												</p>
											{/if}
											<div class="mt-2 flex flex-wrap gap-2 pl-9">
												{#if isNext}
													<button
														type="button"
														onclick={() => edit(rowKey(row), 'start')}
														aria-label="{p.queue.start}: {row.teamName}"
														class={primary}
													>
														{p.queue.start}
													</button>
												{/if}
												<button
													type="button"
													onclick={() => edit(rowKey(row), isNext ? 'skip' : 'start')}
													aria-label="{a.change}: {row.teamName}"
													class={button}
												>
													{a.change}
												</button>
											</div>

											{#if editing === rowKey(row)}
												<form
													onsubmit={(event) => submitChange(event, row.team, row)}
													class="mt-3 flex flex-col gap-3 rounded-md bg-surface p-4"
												>
													<div class="flex flex-wrap gap-3">
														<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
															{a.change}
															<select bind:value={action} class={field}>
																{#each actionsFor(row.kind) as [value, label] (value)}
																	<option {value}>{label}</option>
																{/each}
															</select>
														</label>
														{#if action === 'move'}
															<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
																{p.to.jury}
																<select name="jury" value={row.jury} class={field}>
																	{#each schedule.juries as j (j.number)}
																		<option value={j.number}>{j.label}</option>
																	{/each}
																</select>
															</label>
															<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
																{p.to.position}
																<input
																	name="position"
																	type="number"
																	min="1"
																	required
																	value={row.position}
																	class="{field} w-24"
																/>
															</label>
														{/if}
													</div>
													{@render reasonField(`team-${row.team}`)}
													<div class="flex flex-wrap items-center gap-3">
														<button type="submit" disabled={saving} class={primary}
															>{a.apply}</button
														>
														<button type="button" onclick={() => edit(null)} class={button}>
															{a.cancel}
														</button>
														{#if formError}
															<span role="alert" class="text-[0.8125rem] text-danger"
																>{formError}</span
															>
														{/if}
													</div>
												</form>
											{/if}
										</li>
									{/each}
								</ol>
							{/if}

							{#if schedule.published && schedule.rounds}
								<details class="mt-4 border-t border-border-subtle pt-4">
									<summary class="cursor-pointer py-3 text-[0.875rem] font-medium">
										{p.queue.second.title}
									</summary>
									<p class="mt-2 text-[0.8125rem] text-pretty text-ink-muted">
										{p.queue.second.lead}
									</p>
									<form
										onsubmit={(event) => addTurn(event, jury.number)}
										class="mt-3 flex flex-col gap-3"
									>
										<div class="flex flex-wrap gap-3">
											<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
												{p.queue.second.team}
												<select name="team" required class={field}>
													{#each drawnTeams.filter((r) => !rows.some((q) => q.team === r.team)) as r (r.team)}
														<option value={r.team}>{r.teamName}</option>
													{/each}
												</select>
											</label>
											<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
												{p.queue.second.kind}
												<select
													name="kind"
													value={sideJuries.has(jury.number) ? 'side' : 'promoted'}
													class={field}
												>
													<option value="side">{p.queue.kinds.side}</option>
													<option value="promoted">{p.queue.kinds.promoted}</option>
												</select>
											</label>
										</div>
										<label class="flex items-center gap-2 text-[0.8125rem] text-ink-muted">
											<input type="checkbox" name="force" class="size-4" />
											{p.queue.second.force}
										</label>
										{@render reasonField(`turn-${jury.number}`)}
										<div class="flex flex-wrap items-center gap-3">
											<button type="submit" class={primary}>{p.queue.second.submit}</button>
											{#if turnNote[jury.number]}<span
													role="alert"
													class="text-[0.8125rem] text-danger">{turnNote[jury.number]}</span
												>{/if}
										</div>
									</form>
								</details>
							{/if}
						</section>
					{/each}
				</div>
			{/if}

			<!-- Juries -->
			<section class="rounded-lg border border-border-subtle bg-surface-raised p-5 sm:p-6">
				<h2 class="text-[1.125rem] font-medium">{p.juries.title}</h2>
				<p class="mt-1 text-[0.9375rem] text-pretty text-ink-muted">
					{schedule.published ? p.juries.leadPublished : p.juries.leadDraft}
				</p>

				<form onsubmit={saveJuries} class="mt-5 flex flex-col gap-6">
					<ul class="flex flex-col gap-3">
						{#each juries as jury, i (jury.number)}
							<li class="flex flex-wrap items-end gap-3">
								<span class="w-16 pb-2.5 font-mono text-[0.8125rem] text-ink-muted"
									>#{jury.number}</span
								>
								<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
									{p.juries.label}
									<input
										bind:value={juries[i].label}
										oninput={() => (juriesDirty = true)}
										required
										class="{field} w-44"
									/>
								</label>
								<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
									{p.juries.room}
									<input
										bind:value={juries[i].room}
										oninput={() => (juriesDirty = true)}
										class="{field} w-32"
									/>
								</label>
								<button
									type="button"
									onclick={() => removeJury(jury.number)}
									aria-label="{p.juries.remove}: {jury.label || `#${jury.number}`}"
									class="{button} text-danger"
								>
									{p.juries.remove}
								</button>
							</li>
						{/each}
					</ul>
					<div>
						<button type="button" onclick={addJury} class={button}>{p.juries.add}</button>
					</div>

					<table class="w-full max-w-[36rem] text-left text-[0.9375rem]">
						<thead>
							<tr class="border-b border-border-subtle text-[0.8125rem] text-ink-muted">
								<th scope="col" class="py-2 pr-4 font-normal">{p.juries.challenge}</th>
								<th scope="col" class="py-2 font-normal">{p.juries.jury}</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-border-subtle">
							{#each schedule.challenges as challenge (challenge.id)}
								<tr>
									<td class="py-2.5 pr-4">
										{challenge.name}
										<span class="block text-[0.8125rem] text-ink-muted"
											>{p.juries.teams(challenge.teams)}</span
										>
									</td>
									<td class="py-2.5">
										<select
											bind:value={owner[challenge.id]}
											onchange={() => (juriesDirty = true)}
											aria-label="{p.juries.jury}: {challenge.name}"
											class="{field} w-full"
										>
											<option value={0}>{p.juries.none}</option>
											{#each juries as jury (jury.number)}
												<option value={jury.number}>{jury.label}</option>
											{/each}
										</select>
									</td>
								</tr>
							{/each}
						</tbody>
					</table>

					{#if juriesDirty}
						{@render reasonField('juries')}
					{/if}
					<div class="flex flex-wrap items-center gap-3">
						<button type="submit" disabled={!juriesDirty} class={primary}>
							{schedule.published ? p.juries.rebalance : p.juries.save}
						</button>
						{#if juriesDirty}
							<button type="button" onclick={resetJuries} class={button}>{a.cancel}</button>
						{/if}
						{#if juriesNote}
							<span
								role={juriesNote.ok ? 'status' : 'alert'}
								class="text-[0.8125rem] {juriesNote.ok ? 'text-success' : 'text-danger'}"
							>
								{juriesNote.text}
							</span>
						{/if}
					</div>
				</form>
			</section>

			<!-- Side challenges: what a ticket offers, and the jury of each round. -->
			{#if schedule.rounds}
				<section class="rounded-lg border border-border-subtle bg-surface-raised p-5 sm:p-6">
					<h2 class="text-[1.125rem] font-medium">{p.sides.title}</h2>
					<p class="mt-1 text-[0.9375rem] text-pretty text-ink-muted">{p.sides.lead}</p>
					<form onsubmit={saveSides} class="mt-5 flex flex-col gap-4">
						<ul class="flex flex-col gap-3">
							{#each sides as side, i (i)}
								<li class="flex flex-wrap items-end gap-3">
									<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
										{p.sides.id}
										<input
											bind:value={sides[i].id}
											oninput={() => (sidesDirty = true)}
											required
											class="{field} w-32 font-mono"
										/>
									</label>
									<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
										{p.sides.name}
										<input
											bind:value={sides[i].name}
											oninput={() => (sidesDirty = true)}
											required
											class="{field} w-44"
										/>
									</label>
									<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
										{p.sides.jury}
										<input
											bind:value={sides[i].jury}
											oninput={() => (sidesDirty = true)}
											type="number"
											min="1"
											required
											class="{field} w-20"
										/>
									</label>
									<button
										type="button"
										onclick={() => {
											sides = sides.filter((_, k) => k !== i);
											sidesDirty = true;
										}}
										aria-label="{p.sides.remove}: {side.name || side.id}"
										class={button}
									>
										{p.sides.remove}
									</button>
								</li>
							{/each}
						</ul>
						<div>
							<button
								type="button"
								onclick={() => {
									sides = [...sides, { id: '', name: '', jury: 1 }];
									sidesDirty = true;
								}}
								class={button}
							>
								{p.sides.add}
							</button>
						</div>
						{#if sidesDirty}
							{@render reasonField('sides')}
						{/if}
						<div class="flex flex-wrap items-center gap-3">
							<button type="submit" disabled={!sidesDirty} class={primary}>{p.sides.save}</button>
							{#if sidesNote}
								<span
									role={sidesNote.ok ? 'status' : 'alert'}
									class="text-[0.8125rem] {sidesNote.ok ? 'text-success' : 'text-danger'}"
								>
									{sidesNote.text}
								</span>
							{/if}
						</div>
					</form>
				</section>
			{/if}
		</div>
	{/if}
</AdminShell>
