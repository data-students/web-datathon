<script lang="ts">
	/**
	 * Ordered values as columns on one baseline: years of study, shirt sizes.
	 * Columns keep the order readable left to right. One series, so the heading
	 * names it; every value is written under its column, so nothing needs a hover
	 * to be read.
	 *
	 * The plot takes whatever height its parent gives it, so a chart beside a
	 * longer one fills the panel. Place it in a flex column to use that.
	 *
	 * `max` lets two charts share a scale, so they can be compared side by side.
	 */
	import type { Share } from '$lib/overview';

	let {
		rows,
		max,
		name = (key: string) => key
	}: {
		rows: Share[];
		max?: number;
		/** The column read aloud, where its short label is not enough. */
		name?: (key: string) => string;
	} = $props();

	const scale = $derived(max ?? Math.max(1, ...rows.map((row) => row.n)));
</script>

<ol
	class="grid flex-1 gap-[2px]"
	style="grid-template-columns: repeat({rows.length}, minmax(0, 1fr))"
>
	{#each rows as row (row.key)}
		<li class="flex min-w-0 flex-col items-center" aria-label="{name(row.key)}: {row.n}">
			<span class="relative min-h-16 w-full flex-1 border-b border-border-subtle">
				{#if row.n}
					<span
						class="absolute inset-x-0 bottom-0 mx-auto block w-full max-w-[1.5rem] rounded-t-[4px] bg-teal-700"
						style="height: {(row.n / scale) * 100}%"
					></span>
				{/if}
			</span>
			<span class="mt-1.5 text-[0.75rem] text-ink-muted tabular-nums">{row.key}</span>
			<span class="text-[0.8125rem] tabular-nums {row.n ? 'font-medium' : 'text-ink-muted'}">
				{row.n}
			</span>
		</li>
	{/each}
</ol>
