<script lang="ts">
	/**
	 * Running the VR turns on the day.
	 *
	 * Top to bottom in the order the day needs them: find the person standing in
	 * front of you, see every slot and who is in it, then the rarer jobs — close
	 * the queue, shift the slots when the VR runs late, redraw them before
	 * anybody has a turn.
	 *
	 * Every change to a person or a slot asks for a reason, and the server writes
	 * it to the log with the staff account that made it. The form will not send
	 * without one, and the server refuses one without it anyway.
	 *
	 * The VR door itself is the Data Missions scanner on the `vr` mission: this
	 * screen is for what the door cannot decide on its own.
	 */
	import { onMount } from 'svelte';
	import { admin } from '$lib/content/admin';
	import { parseMadridDateTime, toMadridDateTimeInput } from '$lib/missions/time';
	import {
		TicketsError,
		ticketsAdminSource,
		type VrOverride,
		type VrSlotSummary
	} from '$lib/tickets/source';
	import {
		VR_SEATS,
		VR_SLOT_MINUTES,
		VR_WINDOW,
		holdsSeat,
		type Manual,
		type VrTicketStatus
	} from '$lib/tickets/vr';
	import AdminShell from '$lib/components/admin/AdminShell.svelte';
	import TicketsTabs from '$lib/components/admin/TicketsTabs.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	const a = admin.tickets;
	const v = a.vr;

	let slots = $state<VrSlotSummary[]>([]);
	let queueOpen = $state(true);
	let loading = $state(true);
	let failed = $state(false);
	let now = $state(Date.now());

	async function load() {
		loading = true;
		failed = false;
		try {
			[slots, queueOpen] = await Promise.all([
				ticketsAdminSource.vrSlots(),
				ticketsAdminSource.vrQueueOpen()
			]);
			now = Date.now();
		} catch {
			failed = true;
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		load();
		// Other staff change things too; a minute is fresh enough for a list
		// read at a glance, and Refresh is there for anything sooner.
		const id = setInterval(() => {
			if (document.visibilityState === 'visible') load();
		}, 60_000);
		return () => clearInterval(id);
	});

	const errorText = (e: unknown) =>
		(e instanceof TicketsError && a.errors[e.code]) || a.errors.generic;

	// Barcelona time whatever the laptop thinks.
	const time = (iso: string) =>
		new Date(iso).toLocaleTimeString('en-GB', {
			timeZone: 'Europe/Madrid',
			hour: '2-digit',
			minute: '2-digit'
		});
	const day = (iso: string) =>
		new Date(iso).toLocaleDateString('en-GB', { timeZone: 'Europe/Madrid', weekday: 'short' });

	/* ---- One open form at a time: a slot's, a person's, or the queue's ---- */

	type Editing =
		| { kind: 'slot'; slot: string }
		| { kind: 'ticket'; uid: string; slot: string }
		| { kind: 'queue' }
		| null;
	let editing = $state<Editing>(null);
	let saving = $state(false);
	let formError = $state('');
	/** The action picked in a person's form; it decides whether "Move to" shows. */
	let ticketAction = $state<string>('force_on');

	function edit(next: Editing) {
		editing = next;
		formError = '';
		ticketAction = 'force_on';
	}

	async function apply(change: () => Promise<void>) {
		saving = true;
		formError = '';
		try {
			await change();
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

	function submitTicket(
		event: SubmitEvent,
		ticket: { uid: string; status: VrTicketStatus; manual: Manual },
		slot: string
	) {
		event.preventDefault();
		const form = new FormData(event.currentTarget as HTMLFormElement);
		const action = String(form.get('action'));
		const reason = String(form.get('reason') ?? '');
		const uid = ticket.uid;
		// What this screen showed, so a change somebody else made meanwhile is
		// refused instead of overwritten.
		const expect = { slot, status: ticket.status, manual: ticket.manual };
		const change = (
			action === 'reassign'
				? { action, uid, slot: String(form.get('slot')), reason, expect }
				: { action, uid, reason, expect }
		) as VrOverride;
		apply(() => ticketsAdminSource.vrOverride(change));
	}

	function submitSlot(event: SubmitEvent, slot: string, shown: Manual) {
		event.preventDefault();
		const form = new FormData(event.currentTarget as HTMLFormElement);
		const state = String(form.get('state')) as Manual;
		const reason = String(form.get('reason') ?? '');
		apply(() =>
			ticketsAdminSource.vrOverride({
				action: state === 'on' ? 'slot_on' : state === 'off' ? 'slot_off' : 'slot_auto',
				slot,
				reason,
				expect: { manual: shown }
			})
		);
	}

	function submitQueue(event: SubmitEvent) {
		event.preventDefault();
		const reason = String(new FormData(event.currentTarget as HTMLFormElement).get('reason') ?? '');
		apply(() => ticketsAdminSource.setVrQueueOpen(!queueOpen, reason));
	}

	/* ---- Finding somebody ---- */

	let query = $state('');
	const needle = $derived(query.trim().toLocaleLowerCase());
	const matches = (name: string) => !needle || name.toLocaleLowerCase().includes(needle);
	const found = $derived(
		needle
			? slots.flatMap((s) => s.tickets.filter((t) => matches(t.name)).map(() => s.slot.id))
			: []
	);

	let expanded = $state<Record<string, boolean>>({});
	const isOpen = (id: string) => expanded[id] ?? found.includes(id);

	/* ---- Drawing and shifting ---- */

	const nextSlotStart = $derived(
		(slots.find(({ slot }) => Date.parse(slot.endsAt) > now) ?? slots[0])?.slot.startsAt
	);

	let generateNote = $state('');
	let shiftNote = $state('');

	async function submitGenerate(event: SubmitEvent) {
		event.preventDefault();
		const form = new FormData(event.currentTarget as HTMLFormElement);
		const start = parseMadridDateTime(String(form.get('start')));
		const end = parseMadridDateTime(String(form.get('end')));
		generateNote = '';
		if (start === null || end === null || end <= start) {
			generateNote = admin.missions.schedule.invalidTime;
			return;
		}
		try {
			await ticketsAdminSource.generateVrSlots({
				start: new Date(start).toISOString(),
				end: new Date(end).toISOString(),
				minutes: Number(form.get('minutes')),
				capacity: Number(form.get('capacity'))
			});
			generateNote = v.generate.done;
			await load();
		} catch (e) {
			generateNote = errorText(e);
		}
	}

	async function submitShift(event: SubmitEvent) {
		event.preventDefault();
		const form = new FormData(event.currentTarget as HTMLFormElement);
		shiftNote = '';
		try {
			await ticketsAdminSource.vrOverride({
				action: 'shift_slots',
				from: String(form.get('from')),
				minutes: Number(form.get('minutes')),
				reason: String(form.get('reason') ?? '')
			});
			shiftNote = v.shift.done;
			await load();
		} catch (e) {
			shiftNote = errorText(e);
		}
	}

	const field =
		'rounded-md border border-border-subtle bg-surface-raised px-3 py-2 text-[0.9375rem] text-ink focus:border-ink/40';
	const button =
		'h-11 sm:h-10 rounded-md border border-border-subtle px-4 text-[0.875rem] transition-colors hover:border-ink/25 hover:bg-surface disabled:opacity-50';
	const primary =
		'h-11 sm:h-10 rounded-md bg-night px-4 text-[0.875rem] font-medium text-white transition-colors hover:bg-night-raised disabled:opacity-50';

	const statusTone: Record<string, string> = {
		booked: 'text-ink',
		checked_in: 'text-success',
		no_show: 'text-danger',
		cancelled: 'text-ink-muted line-through'
	};
</script>

{#snippet reasonField(id: string)}
	<label class="flex min-w-0 flex-1 flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
		{a.reason}
		<input name="reason" autocomplete="off" class="{field} w-full" aria-describedby="{id}-hint" />
		<span id="{id}-hint" class="text-[0.75rem]">{a.reasonHint}</span>
	</label>
{/snippet}

{#snippet formFooter()}
	<div class="flex items-center gap-3">
		<button type="submit" disabled={saving} class={primary}>{a.apply}</button>
		<button type="button" onclick={() => edit(null)} class={button}>{a.cancel}</button>
		{#if formError}
			<span role="alert" class="text-[0.8125rem] text-danger">{formError}</span>
		{/if}
	</div>
{/snippet}

<AdminShell title={a.title}>
	{#snippet actions()}
		<button
			type="button"
			onclick={load}
			disabled={loading}
			class="rounded-md border border-border-subtle px-3 py-2.5 sm:py-1.5 text-[0.875rem] transition-colors duration-150 hover:border-ink/25 hover:bg-surface disabled:opacity-50"
		>
			{a.refresh}
		</button>
	{/snippet}

	<TicketsTabs />

	{#if ticketsAdminSource.mock}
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
		<!-- Queue + search: the two things asked about most at the door. -->
		<div class="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
			<section class="rounded-lg border border-border-subtle bg-surface-raised p-5">
				<h2 class="text-[1.125rem] font-medium">{v.queue.title}</h2>
				<p class="mt-1 flex items-center gap-2 text-[0.9375rem]">
					<span
						class="size-2.5 shrink-0 rounded-full {queueOpen ? 'bg-success' : 'bg-danger'}"
						aria-hidden="true"
					></span>
					{queueOpen ? v.queue.open : v.queue.closed}
				</p>
				{#if editing?.kind === 'queue'}
					<form onsubmit={submitQueue} class="mt-4 flex flex-col gap-3">
						{@render reasonField('queue')}
						{@render formFooter()}
					</form>
				{:else}
					<button type="button" onclick={() => edit({ kind: 'queue' })} class="{button} mt-4">
						{queueOpen ? v.queue.close : v.queue.reopen}
					</button>
				{/if}
			</section>

			<section class="rounded-lg border border-border-subtle bg-surface-raised p-5">
				<label class="flex flex-col gap-2">
					<span class="text-[1.125rem] font-medium">{v.find.label}</span>
					<input
						type="search"
						bind:value={query}
						placeholder={v.find.placeholder}
						autocomplete="off"
						class="{field} w-full placeholder:text-ink-muted"
					/>
				</label>
				{#if needle && !found.length}
					<p class="mt-3 text-[0.875rem] text-ink-muted">{v.find.none}</p>
				{/if}
			</section>
		</div>

		<!-- Slots -->
		<section class="rounded-lg border border-border-subtle bg-surface-raised p-5 sm:p-6">
			<h2 class="text-[1.125rem] font-medium">{v.slots.title}</h2>
			<p class="mt-1 text-[0.9375rem] text-pretty text-ink-muted">{v.slots.lead}</p>

			<ul class="mt-5 flex flex-col divide-y divide-border-subtle">
				{#each slots as { slot, tickets } (slot.id)}
					{@const taken = tickets.filter((t) => holdsSeat(t.status)).length}
					{@const doneCount = tickets.filter((t) => t.status === 'checked_in').length}
					{@const noShows = tickets.filter((t) => t.status === 'no_show').length}
					{@const running = Date.parse(slot.startsAt) <= now && now < Date.parse(slot.endsAt)}
					{@const shown = tickets.filter((t) => matches(t.name))}
					<!-- The running slot is the one asked about at the door: it has to be
					     findable in a long list at a glance, not only by its pill. -->
					<li
						class="py-4 {running
							? '-mx-3 rounded-md bg-teal-700/5 px-3 ring-1 ring-teal-700/30'
							: ''}"
					>
						<div class="flex flex-wrap items-center gap-x-5 gap-y-2">
							<p class="min-w-[9rem] font-medium tabular-nums">
								{day(slot.startsAt)}
								{time(slot.startsAt)}–{time(slot.endsAt)}
								{#if running}
									<span
										class="ml-1.5 rounded-full bg-night px-2 py-0.5 align-middle text-[0.75rem] font-medium text-white"
									>
										{v.slots.now}
									</span>
								{/if}
							</p>
							<div class="flex min-w-[10rem] flex-1 items-center gap-3">
								<!-- Occupancy at a glance; the numbers beside it are the record. -->
								<span
									class="h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-border-subtle"
									aria-hidden="true"
								>
									<span
										class="block h-full rounded-full {taken >= slot.capacity
											? 'bg-ink'
											: 'bg-teal-700'}"
										style="width: {Math.min(100, (taken / slot.capacity) * 100)}%"
									></span>
								</span>
								<span class="text-[0.875rem] text-ink-muted tabular-nums">
									{v.slots.taken(taken, slot.capacity)}{doneCount
										? ` · ${v.slots.done(doneCount)}`
										: ''}{noShows ? ` · ${v.slots.noShow(noShows)}` : ''}
								</span>
							</div>
							{#if slot.manual !== 'auto'}
								<span
									class="rounded-full border px-2.5 py-0.5 text-[0.8125rem] {slot.manual === 'off'
										? 'border-danger/40 text-danger'
										: 'border-success/40 text-success'}"
								>
									{v.manual[slot.manual]}
								</span>
							{/if}
							<div class="flex gap-2">
								<button
									type="button"
									onclick={() => edit({ kind: 'slot', slot: slot.id })}
									aria-label="{v.slots.state}: {time(slot.startsAt)}"
									class={button}
								>
									{v.slots.state}
								</button>
								<button
									type="button"
									aria-expanded={isOpen(slot.id)}
									onclick={() => (expanded[slot.id] = !isOpen(slot.id))}
									aria-label="{isOpen(slot.id) ? v.slots.hide : v.slots.show}: {time(
										slot.startsAt
									)}"
									class={button}
								>
									{isOpen(slot.id) ? v.slots.hide : v.slots.show}
								</button>
							</div>
						</div>

						{#if editing?.kind === 'slot' && editing.slot === slot.id}
							<form
								onsubmit={(event) => submitSlot(event, slot.id, slot.manual)}
								class="mt-4 flex flex-col gap-3 rounded-md bg-surface p-4"
							>
								<label
									class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted sm:max-w-[16rem]"
								>
									{v.slots.state}
									<select name="state" value={slot.manual} class={field}>
										{#each ['auto', 'on', 'off'] as const as option (option)}
											<option value={option}>{v.manual[option]}</option>
										{/each}
									</select>
								</label>
								{@render reasonField(`slot-${slot.id}`)}
								{@render formFooter()}
							</form>
						{/if}

						{#if isOpen(slot.id)}
							{#if !shown.length}
								<p class="mt-3 text-[0.875rem] text-ink-muted">{v.slots.empty}</p>
							{:else}
								<ul class="mt-3 flex flex-col gap-1">
									{#each shown as ticket (ticket.uid)}
										<li class="rounded-md px-3 py-2 {needle ? 'bg-surface' : ''}">
											<div class="flex flex-wrap items-center gap-x-4 gap-y-1">
												<span class="w-14 font-mono text-[0.8125rem] text-ink-muted">
													{v.seat}
													{ticket.seat}
												</span>
												<span class="min-w-[10rem] flex-1">{ticket.name}</span>
												<span class="text-[0.875rem] {statusTone[ticket.status]}">
													{v.status[ticket.status]}
												</span>
												{#if ticket.manual !== 'auto'}
													<span class="text-[0.8125rem] text-ink-muted"
														>· {v.manual[ticket.manual]}</span
													>
												{/if}
												<button
													type="button"
													onclick={() => edit({ kind: 'ticket', uid: ticket.uid, slot: slot.id })}
													aria-label="{a.change}: {ticket.name}"
													class={button}
												>
													{a.change}
												</button>
											</div>

											{#if editing?.kind === 'ticket' && editing.uid === ticket.uid}
												<form
													onsubmit={(event) => submitTicket(event, ticket, slot.id)}
													class="mt-3 flex flex-col gap-3 rounded-md bg-surface p-4"
												>
													<div class="flex flex-col gap-3 sm:flex-row">
														<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
															{a.change}
															<select name="action" bind:value={ticketAction} class={field}>
																{#each Object.entries(v.actions) as [value, label] (value)}
																	<option {value}>{label}</option>
																{/each}
															</select>
														</label>
														{#if ticketAction === 'reassign'}
															<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
																{v.to}
																<select name="slot" class={field}>
																	{#each slots.filter((s) => s.slot.id !== slot.id && Date.parse(s.slot.endsAt) > now) as other (other.slot.id)}
																		{@const left =
																			other.slot.capacity -
																			other.tickets.filter((t) => holdsSeat(t.status)).length}
																		<option value={other.slot.id} disabled={left <= 0}>
																			{time(other.slot.startsAt)} · {left}/{other.slot.capacity}
																		</option>
																	{/each}
																</select>
															</label>
														{/if}
													</div>
													{@render reasonField(`ticket-${ticket.uid}`)}
													{@render formFooter()}
												</form>
											{/if}
										</li>
									{/each}
								</ul>
							{/if}
						{/if}
					</li>
				{/each}
			</ul>
		</section>

		<!-- The rarer jobs -->
		<div class="grid gap-4 lg:grid-cols-2">
			<section class="rounded-lg border border-border-subtle bg-surface-raised p-5">
				<h2 class="text-[1.125rem] font-medium">{v.shift.title}</h2>
				<p class="mt-1 text-[0.9375rem] text-pretty text-ink-muted">{v.shift.lead}</p>
				<form onsubmit={submitShift} class="mt-4 flex flex-col gap-3">
					<div class="flex flex-wrap gap-3">
						<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
							{v.shift.from}
							<!-- Starts on the slot still running or next: a delay never moves the past. -->
							<select name="from" value={nextSlotStart} class={field}>
								{#each slots as { slot } (slot.id)}
									<option value={slot.startsAt}>{day(slot.startsAt)} {time(slot.startsAt)}</option>
								{/each}
							</select>
						</label>
						<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
							{v.shift.minutes}
							<input
								name="minutes"
								type="number"
								required
								value="10"
								step="1"
								class="{field} w-28"
							/>
						</label>
					</div>
					{@render reasonField('shift')}
					<div class="flex flex-wrap items-center gap-3">
						<button type="submit" class={primary}>{v.shift.submit}</button>
						{#if shiftNote}<span role="status" class="text-[0.8125rem]">{shiftNote}</span>{/if}
					</div>
				</form>
			</section>

			<section class="rounded-lg border border-border-subtle bg-surface-raised p-5">
				<h2 class="text-[1.125rem] font-medium">{v.generate.title}</h2>
				<p class="mt-1 text-[0.9375rem] text-pretty text-ink-muted">{v.generate.lead}</p>
				<form onsubmit={submitGenerate} class="mt-4 flex flex-col gap-3">
					<div class="grid gap-3 sm:grid-cols-2">
						<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
							{v.generate.start}
							<input
								name="start"
								type="datetime-local"
								required
								value={toMadridDateTimeInput(Date.parse(VR_WINDOW.start))}
								class="{field} w-full"
							/>
						</label>
						<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
							{v.generate.end}
							<input
								name="end"
								type="datetime-local"
								required
								value={toMadridDateTimeInput(Date.parse(VR_WINDOW.end))}
								class="{field} w-full"
							/>
						</label>
						<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
							{v.generate.minutes}
							<input
								name="minutes"
								type="number"
								min="5"
								max="120"
								required
								value={VR_SLOT_MINUTES}
								class="{field} w-full"
							/>
						</label>
						<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
							{v.generate.capacity}
							<input
								name="capacity"
								type="number"
								min="1"
								max={VR_SEATS}
								required
								value={VR_SEATS}
								class="{field} w-full"
							/>
						</label>
					</div>
					<div class="flex flex-wrap items-center gap-3">
						<button type="submit" class={button}>{v.generate.submit}</button>
						{#if generateNote}<span role="status" class="text-[0.8125rem]">{generateNote}</span
							>{/if}
					</div>
				</form>
			</section>
		</div>
	</div>
</AdminShell>
