<script lang="ts">
	/**
	 * How far along the route somebody is: the count, the level it earns, how
	 * many more the next level takes, and the one prize that level is worth.
	 * Without a talk no level is collected, so until one is done that is said
	 * right where the prize is.
	 * The bar repeats the count for the eye; the sentence beside it is what a
	 * screen reader gets.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { rank, TIERS, type Tier } from '$lib/missions/missions';

	let {
		done,
		total,
		talk,
		prize
	}: { done: number; total: number; talk: boolean; prize: { tier: Tier | null } | null } = $props();

	const p = $derived(locale.t.portal.missions.progress);
	const tiers = $derived(locale.t.portal.missions.tiers);

	const tier = $derived(rank(done));
	// TIERS runs highest first, so the next one up is the last still out of reach.
	const next = $derived(TIERS.filter(([min]) => min > done).at(-1));
	const percent = $derived(total ? Math.round((done / total) * 100) : 0);
</script>

<div class="flex flex-col gap-5">
	<div class="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
		<p class="text-graphite">
			<span class="text-[2.5rem] leading-none font-semibold tracking-[-0.03em]">{done}</span>
			<span class="text-slate">/{total}</span>
			<span class="sr-only">{p.count(done, total)}</span>
		</p>
		<!-- Graphite, not teal: teal-700 is 3.8:1 on white, under the floor for
		     text this small. The bar below carries the teal. -->
		<p class="kicker text-graphite">{tier ? tiers[tier] : p.noTier}</p>
	</div>

	<div class="h-2 overflow-hidden rounded-full bg-paper-sunk" aria-hidden="true">
		<div class="h-full rounded-full bg-teal-700" style="width: {percent}%"></div>
	</div>

	{#if prize}
		<p class="measure text-graphite">
			{p.prizeClaimed(prize.tier ? tiers[prize.tier] : '')}
		</p>
	{:else}
		{#if next}
			<p class="text-[0.9375rem] text-slate">{p.nextTier(next[0] - done, tiers[next[1]])}</p>
		{/if}
		<p class="measure text-pretty text-graphite">{p.prizeRule}</p>
		{#if !talk}
			<p class="measure text-pretty text-graphite">
				<span class="font-medium">{p.needsTalk}</span>
			</p>
		{/if}
	{/if}
</div>
