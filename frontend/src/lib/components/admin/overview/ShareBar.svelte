<script lang="ts">
	/**
	 * One whole, split into its parts: a bar and the legend that names them.
	 *
	 * The legend is always there and carries the count and the share, so identity
	 * never rests on colour alone; hovering or focusing a segment dims the others.
	 * Fills come from `tones.ts`, keyed by the same keys as the rows, so a part
	 * keeps its colour whatever else is in the bar.
	 */
	import type { Share } from '$lib/overview';

	let {
		rows,
		fills,
		label,
		description,
		list = false
	}: {
		rows: Share[];
		fills: Record<string, string>;
		label: (key: string) => string;
		/** What the bar shows, read aloud. */
		description: string;
		/** The legend as a list, one part a line, when the parts are worth reading in order. */
		list?: boolean;
	} = $props();

	const total = $derived(rows.reduce((sum, row) => sum + row.n, 0));
	const present = $derived(rows.filter((row) => row.n > 0));
	const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);

	let active = $state<string | null>(null);
</script>

<div>
	<div
		role="img"
		aria-label={description}
		class="flex h-5 w-full gap-[2px] overflow-hidden rounded-[4px] bg-border-subtle/60"
	>
		{#each present as row (row.key)}
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div
				tabindex="0"
				role="presentation"
				title="{label(row.key)}: {row.n} · {pct(row.n)}%"
				onpointerenter={() => (active = row.key)}
				onpointerleave={() => (active = null)}
				onfocus={() => (active = row.key)}
				onblur={() => (active = null)}
				style="flex-grow: {row.n}"
				class="share-segment min-w-[4px] basis-0 transition-opacity duration-150 outline-offset-2 {fills[
					row.key
				]} {active && active !== row.key ? 'opacity-40' : ''}"
			></div>
		{/each}
	</div>

	<ul class="mt-3.5 flex {list ? 'flex-col' : 'flex-wrap'} gap-x-5 gap-y-2">
		{#each rows as row (row.key)}
			<li
				class="flex items-center gap-2 text-[0.8125rem] transition-opacity duration-150 {active &&
				active !== row.key
					? 'opacity-40'
					: ''}"
			>
				<span class="size-2.5 shrink-0 rounded-[3px] {fills[row.key]}" aria-hidden="true"></span>
				<span class="text-ink-muted {list ? 'mr-auto' : ''}">{label(row.key)}</span>
				<span class="font-medium tabular-nums">{row.n}</span>
				{#if row.n}
					<span class="text-ink-muted tabular-nums {list ? 'w-9 text-right' : ''}"
						>{pct(row.n)}%</span
					>
				{:else if list}
					<span class="w-9"></span>
				{/if}
			</li>
		{/each}
	</ul>
</div>

<style>
	/* The bar fills in once, from the left, when the numbers arrive. */
	@media (prefers-reduced-motion: no-preference) {
		.share-segment {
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
