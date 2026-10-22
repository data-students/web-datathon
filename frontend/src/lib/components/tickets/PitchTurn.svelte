<script lang="ts">
	/**
	 * The team's final presentation, as a card on the team page.
	 *
	 * Two questions, in the order they come up over the weekend: who in the team
	 * shows the QR (chosen before a deadline), and then, once staff publish the
	 * order, when the team is on — the jury and room, how many teams are still to
	 * go before it in that jury, and whether that jury is keeping to time.
	 *
	 * Only numbers about other teams, never their names. One team left, and none,
	 * are said loudly and announced to a screen reader: those are the two moments
	 * the team has to move.
	 *
	 * Times run on the server's clock, as in the VR turn.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { TicketsError, ticketsSource, type PitchView } from '$lib/tickets/source';
	import Card from '$lib/components/portal/Card.svelte';
	import Pill from '$lib/components/landing/Pill.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';
	import MockNotice from '$lib/components/portal/MockNotice.svelte';

	let { id }: { id?: string } = $props();

	const t = $derived(locale.t);
	const p = $derived(t.portal.tickets.pitch);

	let view = $state<PitchView | null>(null);
	let failed = $state(false);
	let offset = 0;
	let nowMs = $state(Date.now());

	function take(next: PitchView) {
		view = next;
		offset = Date.parse(next.serverNow) - Date.now();
		nowMs = Date.now() + offset;
	}

	async function load() {
		try {
			take(await ticketsSource.pitch());
			failed = false;
		} catch {
			// A missed poll keeps what is on screen; only a first load fails.
			if (!view) failed = true;
		}
	}

	$effect(() => {
		load();
		// The queue moves on a jury's scanner, so the card has to go and look.
		// Twenty seconds keeps "you're up" prompt without a hidden tab asking.
		const poll = setInterval(() => {
			if (document.visibilityState === 'visible') load();
		}, 20_000);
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

	/* ---- Presenter ---- */

	let picked = $state<string | null>(null);
	let saving = $state(false);
	let saveNote = $state<{ ok: boolean; text: string } | null>(null);
	const choice = $derived(view?.presenterChoice ?? null);
	const selected = $derived(picked ?? choice?.chosen ?? null);
	const canChange = $derived(!!choice && choice.canChange && nowMs < Date.parse(choice.deadline));

	async function savePresenter(event: SubmitEvent) {
		event.preventDefault();
		if (!selected) return;
		saving = true;
		saveNote = null;
		try {
			take(await ticketsSource.choosePresenter(selected));
			picked = null;
			saveNote = { ok: true, text: p.presenter.saved };
		} catch (e) {
			const code = e instanceof TicketsError ? e.code : '';
			saveNote = { ok: false, text: p.presenter.errors[code] ?? p.presenter.errors.generic };
		} finally {
			saving = false;
		}
	}

	/* ---- Turn ---- */

	const lang = $derived(locale.current === 'ca' ? 'ca-ES' : 'en-GB');
	const time = (iso: string) =>
		new Date(iso).toLocaleTimeString(lang, {
			timeZone: 'Europe/Madrid',
			hour: '2-digit',
			minute: '2-digit'
		});
	const day = (iso: string) =>
		new Date(iso).toLocaleDateString(lang, { timeZone: 'Europe/Madrid', weekday: 'long' });

	const turn = $derived(view?.turn ?? null);
	const lateBy = $derived(
		turn?.estimatedAt
			? Math.round((Date.parse(turn.estimatedAt) - Date.parse(turn.scheduledAt)) / 60_000)
			: 0
	);
	const presenterName = $derived(choice?.members.find((m) => m.uid === turn?.presenter.uid)?.name);
</script>

<Card {id} title={p.title}>
	<div class="flex flex-col gap-7">
		{#if ticketsSource.mock}
			<MockNotice text={p.mock} inset />
		{/if}

		{#if failed}
			<div class="flex flex-col items-start gap-4">
				<p role="alert" class="text-graphite">{t.portal.common.error}</p>
				<Pill variant="dark" onclick={load}>{t.portal.common.retry}</Pill>
			</div>
		{:else if !view}
			<p class="text-slate">{t.portal.common.loading}</p>
		{:else}
			<!-- The turn first: once it exists it is what the team opens this for. -->
			{#if !view.published}
				<p class="measure text-pretty text-graphite">{p.unpublished}</p>
			{:else if !turn}
				<p class="measure text-pretty text-graphite">{p.noTurn}</p>
			{:else}
				<div class="flex flex-col gap-4">
					<p class="text-[1.35rem] leading-snug font-medium text-graphite">
						{p.jury(turn.juryLabel, turn.room)}
					</p>

					{#if turn.status === 'done'}
						<p class="text-graphite">{p.done}</p>
					{:else if turn.status === 'skipped'}
						<p class="text-graphite">{p.skipped}</p>
					{:else}
						<!-- One team left and none: the two moments to move. Polite, so a
						     screen reader finishes what it is reading first. -->
						<div aria-live="polite">
							{#if turn.ahead === 0}
								<!-- The one moment that gets a filled band, the same as the VR turn. -->
								<div class="rounded-tile bg-teal-300 px-5 py-4 text-night">
									<p class="text-[1.35rem] leading-tight font-semibold">{p.now}</p>
									<p class="mt-1.5 text-pretty text-[0.9375rem]">
										{turn.presenter.isMe ? p.showYou : p.show(turn.presenter.name)}
									</p>
								</div>
							{:else if turn.ahead === 1}
								<p
									class="flex items-start gap-2.5 text-[1.1rem] leading-snug font-medium text-graphite"
								>
									<Icon name="arrow-right" size="1.25rem" class="mt-0.5 shrink-0 text-teal-700" />
									<span class="text-pretty">{p.one}</span>
								</p>
							{:else}
								<p class="text-graphite">{p.ahead(turn.ahead)}</p>
							{/if}
						</div>

						<dl class="grid gap-5 sm:grid-cols-2">
							<div>
								<dt class="kicker text-slate">{p.planned}</dt>
								<dd class="mt-1.5 text-[1.05rem] text-graphite first-letter:uppercase">
									{day(turn.scheduledAt)}, {time(turn.scheduledAt)}
								</dd>
							</div>
							<!-- Once it is their turn, "you're up" is the time; an estimate adds nothing. -->
							{#if turn.estimatedAt && turn.ahead > 0}
								<div>
									<dt class="kicker text-slate">{p.expected}</dt>
									<dd class="mt-1.5 text-[1.05rem] text-graphite">
										{time(turn.estimatedAt)}
										<span
											class="block text-[0.875rem] {turn.onTime ? 'text-slate' : 'text-graphite'}"
										>
											{turn.onTime ? p.onTime : p.late(lateBy)}
										</span>
									</dd>
								</div>
							{/if}
						</dl>

						<!-- With "you're up" on screen, the banner already names who scans. -->
						{#if turn.ahead > 0}
							<p class="text-graphite">
								{turn.presenter.isMe ? p.whoYou : p.who(presenterName ?? turn.presenter.name)}
							</p>
						{/if}
						{#if turn.presenter.isMe}
							<div>
								<Pill href="/qr" variant={turn.active ? 'dark' : 'outline'}>{p.qr}</Pill>
							</div>
						{/if}
					{/if}
				</div>
			{/if}

			<!-- Who shows the QR: chosen by the team, until the deadline. -->
			{#if choice && turn?.status !== 'done'}
				<form onsubmit={savePresenter} class="flex flex-col gap-4">
					<fieldset class="flex flex-col gap-3" disabled={!canChange || saving}>
						<legend class="kicker text-slate">{p.presenter.heading}</legend>
						<p class="measure mt-3 text-pretty text-[0.9375rem] text-graphite">
							{p.presenter.lead}
						</p>
						<div class="flex flex-col gap-2">
							{#each choice.members as member (member.uid)}
								<label
									class="rounded-tile flex min-h-11 cursor-pointer items-center gap-3 border border-black/10 px-4 py-2.5 text-graphite has-[:checked]:border-teal-700 has-[:disabled]:cursor-default"
								>
									<input
										type="radio"
										name="presenter"
										value={member.uid}
										checked={selected === member.uid}
										onchange={() => (picked = member.uid)}
										class="size-4 accent-teal-700"
									/>
									{member.name}
								</label>
							{/each}
						</div>
					</fieldset>
					<p class="text-[0.875rem] text-slate">
						{canChange
							? p.presenter.until(day(choice.deadline), time(choice.deadline))
							: p.presenter.closed}
					</p>
					{#if canChange && !choice.chosen}
						<p class="measure text-pretty text-[0.875rem] text-graphite">{p.presenter.none}</p>
					{/if}
					{#if canChange}
						<div class="flex flex-wrap items-center gap-4">
							<Pill
								type="submit"
								variant="dark"
								disabled={saving || !selected || selected === choice.chosen}
							>
								{saving ? t.portal.common.loading : p.presenter.save}
							</Pill>
							{#if saveNote}
								<span
									role={saveNote.ok ? 'status' : 'alert'}
									class="flex items-center gap-1.5 text-[0.875rem] text-graphite"
								>
									{#if saveNote.ok}<Icon name="check" size="1rem" class="text-teal-700" />{/if}
									{saveNote.text}
								</span>
							{/if}
						</div>
					{/if}
				</form>
			{/if}
		{/if}
	</div>
</Card>
