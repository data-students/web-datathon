<script lang="ts">
	/**
	 * Signing the team up to present, on Sunday until the last call. A team
	 * that does not sign up does not present, so the closed state says plainly
	 * which side of that the team is on.
	 *
	 * Any member signs the team up or withdraws it; the card names who did it,
	 * so the rest of the team is not left guessing.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { TicketsError, ticketsSource, type PitchView } from '$lib/tickets/source';
	import Pill from '$lib/components/landing/Pill.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	let {
		registration,
		onchanged
	}: {
		registration: NonNullable<PitchView['registration']>;
		onchanged: (view: PitchView) => void;
	} = $props();

	const t = $derived(locale.t);
	const r = $derived(t.portal.tickets.pitch.registration);

	let busy = $state(false);
	let message = $state('');

	async function change(register: boolean) {
		busy = true;
		message = '';
		try {
			onchanged(await ticketsSource.registerPitch(register));
		} catch (e) {
			const code = e instanceof TicketsError ? e.code : '';
			message =
				code === 'registration-closed'
					? r.closedNow
					: code === 'no-challenge'
						? r.noChallenge
						: t.portal.common.error;
		} finally {
			busy = false;
		}
	}

	const lang = $derived(locale.current === 'ca' ? 'ca-ES' : 'en-GB');
	const when = (iso: string) =>
		new Date(iso).toLocaleString(lang, {
			timeZone: 'Europe/Madrid',
			weekday: 'long',
			hour: '2-digit',
			minute: '2-digit'
		});
	// Closed before it opened, or after it closed: only the second one is final.
	const notYet = $derived(!registration.open && Date.now() < Date.parse(registration.opensAt));
</script>

<section aria-labelledby="pitch-signup" class="flex flex-col gap-3">
	<h3 id="pitch-signup" class="kicker text-slate">{r.heading}</h3>

	{#if registration.registered}
		<p class="flex items-start gap-2 text-graphite">
			<Icon name="check" size="1.1rem" class="mt-0.5 shrink-0 text-teal-700" />
			<span class="text-pretty">{r.registered(registration.by ?? '')}</span>
		</p>
	{/if}

	{#if registration.open}
		{#if !registration.registered}
			<p class="measure text-pretty text-graphite">{r.intro}</p>
		{/if}
		<p class="measure text-pretty text-[0.875rem] text-slate">
			{r.until(when(registration.closesAt))}
		</p>
		<div aria-live="polite">
			{#if message}
				<p class="text-graphite">{message}</p>
			{/if}
		</div>
		<div>
			{#if registration.registered}
				<Pill variant="outline" onclick={() => change(false)} disabled={busy}>
					{busy ? t.portal.common.loading : r.withdraw}
				</Pill>
			{:else}
				<Pill variant="dark" onclick={() => change(true)} disabled={busy}>
					{busy ? t.portal.common.loading : r.register}
				</Pill>
			{/if}
		</div>
	{:else if notYet}
		<p class="measure text-pretty text-graphite">{r.intro}</p>
		<p class="measure text-pretty text-[0.875rem] text-slate">
			{r.opens(when(registration.opensAt))}
		</p>
	{:else if registration.registered}
		<p class="measure text-pretty text-[0.875rem] text-slate">{r.closedIn}</p>
	{:else}
		<p class="measure text-pretty text-graphite">{r.closedOut}</p>
	{/if}
</section>
