<script lang="ts">
	/**
	 * A ranked or ordered list read as bars: label, bar, count. One series, one
	 * hue; the bars share a scale so they compare down the list.
	 */
	let {
		rows,
		label = (key: string) => key
	}: { rows: { key: string; n: number }[]; label?: (key: string) => string } = $props();

	const max = $derived(Math.max(1, ...rows.map((row) => row.n)));
</script>

<ul class="flex flex-col gap-2.5">
	{#each rows as row (row.key)}
		<li class="grid grid-cols-[minmax(0,9rem)_1fr_2rem] items-center gap-3 text-[0.8125rem]">
			<span class="truncate text-ink" title={label(row.key)}>{label(row.key)}</span>
			<span class="h-2.5">
				{#if row.n > 0}
					<span
						class="block h-full rounded-r-[4px] bg-teal-700"
						style="width: {Math.max(2, (row.n / max) * 100)}%"
					></span>
				{/if}
			</span>
			<span class="text-right tabular-nums {row.n ? 'font-medium' : 'text-ink-muted'}">{row.n}</span
			>
		</li>
	{/each}
</ul>
