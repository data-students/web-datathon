<script lang="ts">
	/**
	 * The thesis line, cooling from teal to sky across three lines — the comp's
	 * signature type treatment and the only place gradient text is used.
	 *
	 * The gradient is applied per block rather than per line so the ramp runs
	 * across the whole paragraph, which is what makes the last words pale.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import Pill from './Pill.svelte';

	const t = $derived(locale.t);
</script>

<section class="shell pt-[var(--rhythm)] pb-16 text-center sm:pb-20">
	<p
		class="text-cooling mx-auto text-[clamp(1.6rem,5vw,4.6rem)] leading-[1.06] font-normal tracking-[-0.035em] text-balance"
	>
		{#each t.statement.lines as line, i (line)}
			{line}{#if i < t.statement.lines.length - 1}<br />{/if}
		{/each}
	</p>

	<div class="mt-9 sm:mt-11">
		<Pill variant="outline" href="/login">{t.nav.register}</Pill>
	</div>
</section>
