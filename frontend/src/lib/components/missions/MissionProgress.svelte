<script lang="ts">
	/**
	 * How far along the route somebody is: the count, the bar with the three
	 * levels marked on it (the current one is said there and only there), how
	 * many more the next level takes, and the one prize that level is worth.
	 * Without a talk no level is collected, so the talk notice sits right where
	 * the prize is, always, and weighs more until a talk is done.
	 * The bar repeats the count for the eye; the sentence beside it is what a
	 * screen reader gets, and the levels are a list it can read.
	 *
	 * No prize colour anywhere: a level reached is the bar's own teal with a
	 * check, the same for all three.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';
	import { rank, TIERS, type Tier } from '$lib/missions/missions';
	import TalkNotice from './TalkNotice.svelte';

	let {
		done,
		total,
		talk,
		prize
	}: { done: number; total: number; talk: boolean; prize: { tier: Tier | null } | null } = $props();

	const p = $derived(locale.t.portal.missions.progress);
	const tiers = $derived(locale.t.portal.missions.tiers);
	const short = $derived(locale.t.portal.missions.tiersShort);
	// Lowest first, as they sit along the bar.
	const marks = [...TIERS].reverse();
	const at = (min: number) => (total ? (min / total) * 100 : 0);

	const tier = $derived(rank(done));
	// TIERS runs highest first, so the next one up is the last still out of reach.
	const next = $derived(TIERS.filter(([min]) => min > done).at(-1));
	const percent = $derived(total ? Math.round((done / total) * 100) : 0);
</script>

<div class="flex flex-col gap-5">
	<p class="text-graphite">
		<span class="text-[2.5rem] leading-none font-semibold tracking-[-0.03em]">{done}</span>
		<span class="text-slate">/{total}</span>
		<span class="sr-only">{p.count(done, total)}</span>
	</p>

	<div class="relative pb-9">
		<div class="h-2 overflow-hidden rounded-full bg-paper-sunk" aria-hidden="true">
			<div class="h-full rounded-full bg-teal-700" style="width: {percent}%"></div>
		</div>
		<!-- Labels centre on their marks. At 360 px "Master 10" reaches ~9 px past
		     the bar's end, inside the card's padding, and stays clear of "Runner 7". -->
		<ol aria-label={p.levels}>
			{#each marks as [min, key] (key)}
				{@const reached = done >= min}
				<li class="absolute top-[-0.1875rem]" style="left: {at(min)}%">
					<span
						class="absolute left-0 grid size-3.5 -translate-x-1/2 place-items-center rounded-full border-2 {reached
							? 'border-white bg-teal-700 text-white'
							: 'border-slate-soft bg-white'}"
						aria-hidden="true"
					>
						{#if reached}<Icon name="check" size="0.625rem" />{/if}
					</span>
					<span
						class="absolute top-5 -translate-x-1/2 text-[0.8125rem] leading-none whitespace-nowrap {key ===
						tier
							? 'font-semibold text-graphite'
							: reached
								? 'text-graphite'
								: 'text-slate'}"
					>
						{short[key]} <span class="font-mono">{min}</span>
						<span class="sr-only">
							({tiers[key]}{key === tier ? `, ${p.current}` : reached ? `, ${p.reached}` : ''})
						</span>
					</span>
				</li>
			{/each}
		</ol>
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
	{/if}
	<TalkNotice missing={!talk} />
</div>
