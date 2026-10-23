<script lang="ts">
	/**
	 * The hour table: every VR slot still choosable and how many seats it has
	 * left, so friends can agree on one and each pick it. Free seats only —
	 * never who holds them.
	 *
	 * Nothing is held while a group makes up its mind: the server gives the seat
	 * to whoever asks first, and a slot that filled meanwhile just says so.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { ticketsSource, type VrView } from '$lib/tickets/source';
	import type { VrOpenSlots } from '$lib/tickets/contract';

	let {
		current = null,
		onchosen
	}: {
		/** The slot the participant already holds, if any. */
		current?: string | null;
		onchosen: (view: VrView) => void;
	} = $props();

	const t = $derived(locale.t);
	const v = $derived(t.portal.tickets.vr);

	let table = $state<VrOpenSlots | null>(null);
	let failed = $state(false);
	let busy = $state<string | null>(null);
	let message = $state('');

	async function load() {
		failed = false;
		try {
			table = await ticketsSource.vrOpenSlots();
		} catch {
			failed = true;
		}
	}

	async function choose(slot: string) {
		busy = slot;
		message = '';
		try {
			const result = await ticketsSource.chooseVr(slot);
			if ('view' in result) {
				if (result.outcome === 'moved') message = v.moved;
				onchosen(result.view);
			} else {
				message = result.outcome === 'full' ? v.taken : v[result.outcome];
			}
		} catch {
			message = t.portal.common.error;
		} finally {
			busy = null;
			// Free seats changed either way; show what is true now.
			load();
		}
	}

	$effect(() => {
		load();
	});

	const lang = $derived(locale.current === 'ca' ? 'ca-ES' : 'en-GB');
	const time = (iso: string) =>
		new Date(iso).toLocaleTimeString(lang, {
			timeZone: 'Europe/Madrid',
			hour: '2-digit',
			minute: '2-digit'
		});
</script>

<div class="flex flex-col gap-3">
	<div aria-live="polite">
		{#if message}
			<p class="text-graphite">{message}</p>
		{/if}
	</div>
	{#if failed}
		<p role="alert" class="text-graphite">{t.portal.common.error}</p>
	{:else if !table}
		<p class="text-slate">{t.portal.common.loading}</p>
	{:else if table.slots.length === 0}
		<p class="text-graphite">{v.noHours}</p>
	{:else}
		<ul class="flex flex-col divide-y divide-slate/25" aria-label={v.hours}>
			{#each table.slots as { slot, free } (slot.id)}
				{@const mine = slot.id === current}
				{@const range = `${time(slot.startsAt)}–${time(slot.endsAt)}`}
				<li>
					<button
						type="button"
						class="flex min-h-11 w-full items-center justify-between gap-4 py-2 text-left
							disabled:cursor-not-allowed"
						disabled={mine || free === 0 || busy !== null}
						aria-label={mine ? `${range}, ${v.yours}` : `${range}, ${v.free(free)}`}
						onclick={() => choose(slot.id)}
					>
						<span class="font-mono text-[0.9375rem] text-graphite tabular-nums">{range}</span>
						<span
							class="text-[0.875rem] {mine
								? 'font-medium text-teal-700'
								: free === 0
									? 'text-slate'
									: 'text-graphite underline decoration-slate/50 underline-offset-4'}"
						>
							{mine ? v.yours : busy === slot.id ? t.portal.common.loading : v.free(free)}
						</span>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</div>
