<script lang="ts">
	/**
	 * Stands where the comp puts a photograph of the programme: the programme
	 * itself, one day at a time.
	 *
	 * Saturday alone is fifteen rows, so the two days share the plate behind a
	 * pair of tabs rather than stacking into a column twice its height. On the
	 * Sunday of the event the plate opens on Sunday — that is the day anyone
	 * looking is in.
	 *
	 * The plan drawing stays as the ground, turned down so the hours read over it.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { EVENT } from '$lib/config/site';
	import PlanDrawing from './PlanDrawing.svelte';

	const panel = $derived(locale.t.sections.schedule.panel);

	const now = new Date();
	let day = $state(
		now.getFullYear() === EVENT.year &&
			now.getMonth() === EVENT.month &&
			now.getDate() === EVENT.days[1]
			? 1
			: 0
	);

	const tabs: HTMLButtonElement[] = [];

	/** The arrow keys move between tabs, as the tab pattern promises. */
	function step(event: KeyboardEvent) {
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
		event.preventDefault();
		day = (day + 1) % panel.days.length;
		tabs[day]?.focus();
	}
</script>

<div
	class="on-night relative isolate flex min-h-[21rem] flex-col overflow-hidden rounded-card bg-night p-7 text-white sm:min-h-[26rem] sm:p-9 lg:aspect-[662/758]"
>
	<PlanDrawing class="-z-10 opacity-35" />

	<div role="tablist" aria-label={panel.label} class="flex flex-wrap gap-2">
		{#each panel.days as d, i (d.name)}
			<button
				bind:this={tabs[i]}
				type="button"
				role="tab"
				id="schedule-tab-{i}"
				aria-selected={day === i}
				aria-controls="schedule-day"
				tabindex={day === i ? 0 : -1}
				onclick={() => (day = i)}
				onkeydown={step}
				class="inline-flex h-9 items-center gap-2 rounded-full border border-white/35 px-4 text-[0.875rem] transition-colors hover:border-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal aria-selected:border-white aria-selected:bg-white aria-selected:text-night"
			>
				{d.name}
				<span class="kicker whitespace-nowrap opacity-60">{d.date}</span>
			</button>
		{/each}
	</div>

	<div id="schedule-day" role="tabpanel" aria-labelledby="schedule-tab-{day}" class="mt-6 sm:mt-8">
		<ol class="flex flex-col divide-y divide-white/10">
			{#each panel.days[day].items as item (item.time + item.what)}
				<li class="grid grid-cols-[5.75rem_1fr] gap-3 py-[0.4rem] text-[0.9375rem] leading-[1.35]">
					<span class="font-mono text-[0.8125rem] leading-[1.6] text-signal tabular-nums"
						>{item.time}</span
					>
					<span>
						{item.what}
						{#if item.note}<span class="text-white/60"> — {item.note}</span>{/if}
					</span>
				</li>
			{/each}
		</ol>
	</div>
</div>
