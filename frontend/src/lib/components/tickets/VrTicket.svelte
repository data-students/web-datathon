<script lang="ts">
	/**
	 * The VR turn, inside the `vr` mission once it is unlocked.
	 *
	 * One turn per person. Either they pick an hour from the table (VrHours), so
	 * friends can pick the same one, or one tap gives them the first free slot.
	 * Until their slot starts they can move to another hour. Once there is a
	 * ticket the card answers "when do I go?": the slot, how long until it
	 * starts, and from when to when the VR door takes the QR.
	 *
	 * The QR link is never hidden. The slot only limits recording the VR visit;
	 * the same QR collects prizes at any time, so the link is always there and
	 * only turns solid while the VR door would take it.
	 *
	 * Times run on the server's clock: `serverNow` comes with every answer and
	 * the phone's own clock only measures the time since.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { ticketsSource, type VrView } from '$lib/tickets/source';
	import Pill from '$lib/components/landing/Pill.svelte';
	import MockNotice from '$lib/components/portal/MockNotice.svelte';
	import VrHours from './VrHours.svelte';

	const t = $derived(locale.t);
	const v = $derived(t.portal.tickets.vr);

	let view = $state<VrView | null>(null);
	let failed = $state(false);
	let busy = $state(false);
	/** What a request came back with, when it gave no ticket. */
	let refusal = $state<'full' | 'closed' | 'locked' | null>(null);
	/** Server clock minus phone clock, from the last answer. */
	let offset = 0;
	let nowMs = $state(Date.now());

	function take(next: VrView) {
		view = next;
		offset = Date.parse(next.serverNow) - Date.now();
		nowMs = Date.now() + offset;
	}

	async function load() {
		failed = false;
		try {
			take(await ticketsSource.vr());
		} catch {
			// A missed poll keeps the ticket on screen; only a first load fails.
			if (!view) failed = true;
		}
	}

	async function request() {
		busy = true;
		failed = false;
		refusal = null;
		try {
			const result = await ticketsSource.requestVr();
			if (result.outcome === 'assigned' || result.outcome === 'existing') take(result.view);
			else refusal = result.outcome;
		} catch {
			failed = true;
		} finally {
			busy = false;
		}
	}

	$effect(() => {
		load();
		// Staff can move or cancel a turn from their phone, so look again now
		// and then — never from a hidden tab, and catching up when shown again.
		const poll = setInterval(() => {
			if (document.visibilityState === 'visible') load();
		}, 60_000);
		// The countdown shows minutes; a half-minute tick is all it needs.
		const clock = setInterval(() => (nowMs = Date.now() + offset), 30_000);
		const onVisible = () => {
			if (document.visibilityState === 'visible') load();
		};
		document.addEventListener('visibilitychange', onVisible);
		return () => {
			clearInterval(poll);
			clearInterval(clock);
			document.removeEventListener('visibilitychange', onVisible);
		};
	});

	const lang = $derived(locale.current === 'ca' ? 'ca-ES' : 'en-GB');
	// Barcelona time wherever the phone thinks it is.
	const time = (iso: string) =>
		new Date(iso).toLocaleTimeString(lang, {
			timeZone: 'Europe/Madrid',
			hour: '2-digit',
			minute: '2-digit'
		});
	const day = (iso: string) =>
		new Date(iso).toLocaleDateString(lang, { timeZone: 'Europe/Madrid', weekday: 'long' });

	const ticket = $derived(view?.ticket ?? null);
	const from = $derived(ticket ? Date.parse(ticket.window.from) : 0);
	const until = $derived(ticket ? Date.parse(ticket.window.until) : 0);
	// The view's status was resolved at fetch time; the clock may have moved on.
	const status = $derived(
		ticket?.status === 'booked' && nowMs > until ? 'no_show' : (ticket?.status ?? null)
	);
	const inWindow = $derived(status === 'booked' && nowMs >= from && nowMs <= until);
	// Mirrors chooseSlot: a booked ticket moves until its slot starts.
	const movable = $derived(
		!!ticket && status === 'booked' && nowMs < Date.parse(ticket.slot.startsAt)
	);

	const line = $derived.by(() => {
		if (!ticket) return '';
		if (status === 'checked_in') return v.used;
		if (status === 'cancelled') return v.cancelled;
		if (status === 'no_show') return v.missed;
		if (inWindow) return v.now;
		const minutes = Math.max(1, Math.ceil((Date.parse(ticket.slot.startsAt) - nowMs) / 60_000));
		return minutes < 60 ? v.inMinutes(minutes) : v.inHours(Math.floor(minutes / 60), minutes % 60);
	});
</script>

<section aria-labelledby="vr-turn" class="flex flex-col gap-4">
	<h3 id="vr-turn" class="kicker text-slate">{v.heading}</h3>

	{#if ticketsSource.mock}
		<MockNotice text={v.mock} inset />
	{/if}

	{#if failed}
		<p role="alert" class="text-graphite">{t.portal.common.error}</p>
		<div>
			<Pill variant="dark" onclick={view ? request : load}>{t.portal.common.retry}</Pill>
		</div>
	{:else if !view}
		<p class="text-slate">{t.portal.common.loading}</p>
	{:else if ticket}
		<!-- The slot leads; no box around it — the card it sits in is the box. -->
		<div class="flex flex-col gap-1.5">
			<p
				class="text-[1.35rem] leading-tight font-medium tracking-[-0.01em] text-graphite first-letter:uppercase"
			>
				{v.slot(day(ticket.slot.startsAt), time(ticket.slot.startsAt), time(ticket.slot.endsAt))}
			</p>
			<!-- Announced when it changes: a countdown reaching "it's your turn".
			     The turn itself is the one moment that gets a filled band. -->
			<div aria-live="polite">
				{#if inWindow}
					<p class="rounded-tile mt-1.5 bg-teal-300 px-4 py-3 font-medium text-night">{line}</p>
				{:else}
					<p class="text-[0.9375rem] text-graphite">{line}</p>
				{/if}
			</div>
			{#if status === 'booked'}
				<p class="measure mt-1 text-pretty text-[0.875rem] text-slate">
					{v.window(time(ticket.window.from), time(ticket.window.until))}
				</p>
			{/if}
		</div>
		<p class="measure text-pretty text-[0.875rem] text-slate">{v.prizes}</p>
		<div>
			<Pill href="/qr" variant={inWindow ? 'dark' : 'outline'}>
				{t.portal.missions.detail.qr}
			</Pill>
		</div>
		{#if movable && view.queueOpen}
			<details class="group">
				<summary
					class="flex min-h-11 cursor-pointer items-center text-[0.9375rem] font-medium text-teal-700 underline underline-offset-4"
				>
					{v.change}
				</summary>
				<div class="mt-2">
					<VrHours current={ticket.slot.id} onchosen={take} />
				</div>
			</details>
		{/if}
	{:else}
		<p class="measure text-pretty text-graphite">{v.intro}</p>
		{#if refusal}
			<p role="alert" class="text-graphite">{v[refusal]}</p>
		{:else if !view.queueOpen}
			<p class="text-graphite">{v.closed}</p>
		{/if}
		{#if view.queueOpen && refusal !== 'full' && refusal !== 'locked'}
			<p class="measure text-pretty text-[0.875rem] text-slate">{v.once}</p>
			<h4 class="text-[0.9375rem] font-medium text-graphite">{v.hours}</h4>
			<VrHours onchosen={take} />
			<div>
				<Pill variant="outline" onclick={request} disabled={busy}>
					{busy ? t.portal.common.loading : v.request}
				</Pill>
			</div>
		{/if}
	{/if}
</section>
