<script lang="ts">
	/**
	 * The team's challenge, chosen on Saturday morning: it decides which jury,
	 * and which room, the team presents to.
	 *
	 * Any member may change it until it closes — at lunch, or earlier if staff
	 * close it. A tap saves it straight away, as picking a VR hour does: there is
	 * nothing to hold, and the last choice stands. Closed, it only says what the
	 * team has.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { TicketsError, ticketsSource, type PitchView } from '$lib/tickets/source';
	import Icon from '$lib/components/landing/Icon.svelte';

	let {
		challenge,
		onpicked
	}: {
		challenge: NonNullable<PitchView['challenge']>;
		onpicked: (view: PitchView) => void;
	} = $props();

	const t = $derived(locale.t);
	const c = $derived(t.portal.tickets.pitch.challenge);

	let busy = $state<string | null>(null);
	let message = $state('');

	async function pick(id: string) {
		busy = id;
		message = '';
		try {
			onpicked(await ticketsSource.pickChallenge(id));
			message = c.saved;
		} catch (e) {
			message =
				e instanceof TicketsError && e.code === 'challenge-closed'
					? c.closedNow
					: t.portal.common.error;
		} finally {
			busy = null;
		}
	}

	const lang = $derived(locale.current === 'ca' ? 'ca-ES' : 'en-GB');
	const closes = $derived(
		new Date(challenge.closesAt).toLocaleString(lang, {
			timeZone: 'Europe/Madrid',
			weekday: 'long',
			hour: '2-digit',
			minute: '2-digit'
		})
	);
	const current = $derived(challenge.options.find((o) => o.id === challenge.current) ?? null);
</script>

<section aria-labelledby="pitch-challenge" class="flex flex-col gap-3">
	<h3 id="pitch-challenge" class="kicker text-slate">{c.heading}</h3>

	{#if challenge.open}
		<p class="measure text-pretty text-graphite">{c.intro}</p>
		<p class="measure text-pretty text-[0.875rem] text-slate">{c.until(closes)}</p>
		<div aria-live="polite">
			{#if message}
				<p class="text-graphite">{message}</p>
			{/if}
		</div>
		<ul class="flex flex-col divide-y divide-slate/25" aria-label={c.heading}>
			{#each challenge.options as option (option.id)}
				{@const mine = option.id === challenge.current}
				<li>
					<button
						type="button"
						class="flex min-h-11 w-full items-center justify-between gap-4 py-2 text-left
							disabled:cursor-not-allowed"
						disabled={mine || busy !== null}
						aria-label={mine ? `${option.name}, ${c.yours}` : `${c.choose}: ${option.name}`}
						onclick={() => pick(option.id)}
					>
						<span class="text-[0.9375rem] text-graphite">{option.name}</span>
						{#if mine}
							<span class="flex items-center gap-1.5 text-[0.875rem] font-medium text-graphite">
								<Icon name="check" size="1rem" class="shrink-0 text-teal-700" />
								{c.yours}
							</span>
						{:else}
							<span
								class="text-[0.875rem] text-graphite underline decoration-slate/50 underline-offset-4"
							>
								{busy === option.id ? t.portal.common.loading : c.choose}
							</span>
						{/if}
					</button>
				</li>
			{/each}
		</ul>
	{:else if current}
		<p class="text-[1.1rem] font-medium text-graphite">{current.name}</p>
		<p class="measure text-pretty text-[0.875rem] text-slate">{c.closed}</p>
	{:else}
		<p class="measure text-pretty text-graphite">{c.noneClosed}</p>
	{/if}
</section>
