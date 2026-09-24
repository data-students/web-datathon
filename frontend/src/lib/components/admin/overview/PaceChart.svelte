<script lang="ts">
	/**
	 * Submissions per day, as columns on one baseline.
	 *
	 * One series, so no legend: the heading names it. Only the busiest day
	 * carries its number on the cap; every other value is one hover or focus
	 * away, and the axis names the first day and today.
	 */
	import { admin } from '$lib/content/admin';
	import type { Day } from '$lib/overview';

	let { days }: { days: Day[] } = $props();

	const max = $derived(Math.max(1, ...days.map((day) => day.n)));
	const busiest = $derived(days.reduce((best, day) => (day.n > best.n ? day : best), days[0]));

	const format = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
	let active = $state<Day | null>(null);
</script>

<div class="relative">
	<div class="flex h-28 items-end gap-[2px] border-b border-border-subtle">
		{#each days as day, index (day.date.getTime())}
			{@const label = admin.overview.onDay(format.format(day.date), day.n)}
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div
				tabindex="0"
				role="img"
				aria-label={label}
				onpointerenter={() => (active = day)}
				onpointerleave={() => (active = null)}
				onfocus={() => (active = day)}
				onblur={() => (active = null)}
				class="group relative flex h-full flex-1 items-end justify-center outline-offset-2"
			>
				{#if day === busiest && day.n > 0}
					<span
						class="absolute text-[0.75rem] font-medium tabular-nums"
						style="bottom: calc({(day.n / max) * 100}% + 4px)"
					>
						{day.n}
					</span>
				{/if}
				{#if day.n > 0}
					<span
						class="pace-column block w-full max-w-[1.25rem] rounded-t-[4px] transition-colors duration-150 {active ===
						day
							? 'bg-teal-600'
							: index === days.length - 1
								? 'bg-teal-700'
								: 'bg-teal-700/75'}"
						style="height: {(day.n / max) * 100}%"
					></span>
				{/if}
			</div>
		{/each}
	</div>

	<div class="mt-2 flex justify-between text-[0.75rem] text-ink-muted tabular-nums">
		<span>{format.format(days[0].date)}</span>
		<span>{admin.overview.today}</span>
	</div>

	{#if active}
		<p
			class="pointer-events-none absolute -top-9 right-0 rounded-md bg-ink px-2.5 py-1 text-[0.75rem] text-white shadow-[0_6px_16px_-8px_rgba(4,10,11,0.5)]"
			role="status"
		>
			{admin.overview.onDay(format.format(active.date), active.n)}
		</p>
	{/if}
</div>

<style>
	@media (prefers-reduced-motion: no-preference) {
		.pace-column {
			animation: rise 600ms cubic-bezier(0.16, 1, 0.3, 1) both;
			transform-origin: bottom;
		}
	}
	@keyframes rise {
		from {
			transform: scaleY(0);
		}
	}
</style>
