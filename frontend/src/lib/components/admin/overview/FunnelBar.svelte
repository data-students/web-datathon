<script lang="ts">
	/**
	 * Every account as one bar, split by where its application stands.
	 *
	 * The segments take the status vocabulary `StatusPill` already set: the
	 * same hue per outcome, and the hatch standing in for the pill's dashed
	 * border — decided, not sent. The legend under the bar is always there and
	 * carries the counts, so identity never rests on colour alone; hovering or
	 * focusing a segment adds its share.
	 */
	import { admin } from '$lib/content/admin';
	import type { Share } from '$lib/overview';
	import { fill } from './tones';

	let { shares }: { shares: Share[] } = $props();

	const total = $derived(shares.reduce((sum, share) => sum + share.n, 0));
	const present = $derived(shares.filter((share) => share.n > 0));
	const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);

	let active = $state<string | null>(null);

	const label = (key: string) => admin.status[key as keyof typeof admin.status] ?? key;
	const detail = (share: Share) =>
		`${label(share.key)}: ${admin.overview.share
			.replace('{n}', String(share.n))
			.replace('{pct}', String(pct(share.n)))}`;
</script>

<div>
	<div
		role="img"
		aria-label={admin.overview.funnelLabel}
		class="flex h-5 w-full gap-[2px] overflow-hidden rounded-[4px] bg-border-subtle/60"
	>
		{#each present as share (share.key)}
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div
				tabindex="0"
				role="presentation"
				title={detail(share)}
				onpointerenter={() => (active = share.key)}
				onpointerleave={() => (active = null)}
				onfocus={() => (active = share.key)}
				onblur={() => (active = null)}
				style="flex-grow: {share.n}"
				class="funnel-segment min-w-[4px] basis-0 transition-opacity duration-150 outline-offset-2 {fill[
					share.key
				]} {active && active !== share.key ? 'opacity-40' : ''}"
			></div>
		{/each}
	</div>

	<ul class="mt-4 flex flex-wrap gap-x-6 gap-y-2.5">
		{#each shares as share (share.key)}
			<li
				class="flex items-center gap-2 text-[0.8125rem] transition-opacity duration-150 {active &&
				active !== share.key
					? 'opacity-40'
					: ''}"
			>
				<span class="size-2.5 shrink-0 rounded-[3px] {fill[share.key]}" aria-hidden="true"></span>
				<span class="text-ink-muted">{label(share.key)}</span>
				<span class="font-medium tabular-nums">{share.n}</span>
			</li>
		{/each}
	</ul>
</div>

<style>
	/* The bar fills in once, from the left, when the numbers arrive. */
	@media (prefers-reduced-motion: no-preference) {
		.funnel-segment {
			animation: grow 700ms cubic-bezier(0.16, 1, 0.3, 1) both;
			transform-origin: left;
		}
	}
	@keyframes grow {
		from {
			transform: scaleX(0.2);
			opacity: 0;
		}
	}
</style>
