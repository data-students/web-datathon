<script lang="ts">
	/**
	 * A ranked or ordered list read as bars: label, bar, count. One series, one
	 * hue; the bars share a scale so they compare down the list, and each row says
	 * its share of `total`, which defaults to the rows themselves. A list that
	 * shows only its top rows passes the real whole. In a flex column the rows
	 * spread over the height given, so it can stand beside something taller.
	 */
	let {
		rows,
		label = (key: string) => key,
		total
	}: {
		rows: { key: string; n: number }[];
		label?: (key: string) => string;
		total?: number;
	} = $props();

	const max = $derived(Math.max(1, ...rows.map((row) => row.n)));
	const whole = $derived(total ?? rows.reduce((sum, row) => sum + row.n, 0));
</script>

<ul class="flex flex-1 flex-col justify-between gap-2.5">
	{#each rows as row (row.key)}
		<li
			class="grid grid-cols-[minmax(0,min(45%,11.5rem))_1fr_1.75rem_2.25rem] items-center gap-x-2.5 text-[0.8125rem]"
		>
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
			<span class="text-right text-ink-muted tabular-nums">
				{whole ? Math.round((row.n / whole) * 100) : 0}%
			</span>
		</li>
	{/each}
</ul>
