<script lang="ts">
	/**
	 * The team's challenge, chosen on Saturday morning: it decides which jury,
	 * and which room, the team presents to.
	 *
	 * Only while the team has none: any member chooses it, once, until it
	 * closes at lunch (or earlier, if staff close it). Once chosen it is fixed
	 * and shown in the ticket (PitchSignup); only staff change it. A tap saves it
	 * straight away, as picking a VR hour does.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { TicketsError, ticketsSource, type PitchView } from '$lib/tickets/source';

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
			// Chosen: the card shows it in the ticket from now on.
			onpicked(await ticketsSource.pickChallenge(id));
		} catch (e) {
			const code = e instanceof TicketsError ? e.code : '';
			message =
				code === 'challenge-closed'
					? c.closedNow
					: code === 'challenge-locked'
						? c.locked
						: t.portal.common.error;
			// Another member chose first: show theirs.
			if (code === 'challenge-locked') onpicked(await ticketsSource.pitch());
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
				<li>
					<button
						type="button"
						class="flex min-h-11 w-full items-center justify-between gap-4 py-2 text-left
							disabled:cursor-not-allowed"
						disabled={busy !== null}
						aria-label="{c.choose}: {option.name}"
						onclick={() => pick(option.id)}
					>
						<span class="text-[0.9375rem] text-graphite">{option.name}</span>
						<span
							class="text-[0.875rem] text-graphite underline decoration-slate/50 underline-offset-4"
						>
							{busy === option.id ? t.portal.common.loading : c.choose}
						</span>
					</button>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="measure text-pretty text-graphite">{c.noneClosed}</p>
	{/if}
</section>
