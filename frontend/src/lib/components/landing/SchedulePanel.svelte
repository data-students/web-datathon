<script lang="ts">
	/**
	 * Stands where the comp puts a photograph of the programme: the programme
	 * itself, one day at a time.
	 *
	 * Saturday alone is fifteen rows, so the two days share the plate behind a
	 * pair of tabs rather than stacking into a column twice its height. The plate
	 * hugs its content. From `md`, where the section's text is centred against
	 * the plate, both days share one grid cell and only the chosen one is visible,
	 * so the plate is as tall as the longer day and switching tabs never moves the
	 * copy beside it. Below `md` nothing sits beside it, so each day takes only
	 * its own height. On the
	 * Sunday of the event the plate opens on Sunday — that is the day anyone
	 * looking is in.
	 *
	 * Read like a departures board: the hour is what the eye lands on, so it is
	 * set large in the kicker cyan and the activity follows it. The time column is
	 * a fixed width in characters, one hour wide, so the activities stay put when
	 * the tab changes. Every entry is a start time: a range would not fit it.
	 *
	 * The plan drawing stays as the ground, turned down so the hours read over it.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { EVENT, SPONSORS } from '$lib/config/site';
	import PlanDrawing from './PlanDrawing.svelte';

	const panel = $derived(locale.t.sections.schedule.panel);

	/**
	 * A talk's `note` names the company giving it. A sponsor is drawn as its mark,
	 * at half the height the wall gives it, so the balance the wall already
	 * strikes between wide wordmarks and square marks carries over; anyone else
	 * stays a name.
	 */
	const LOGO_SCALE = 0.5;
	const sponsorMark = (name?: string) => SPONSORS.find((sponsor) => sponsor.name === name);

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
	class="on-night relative isolate flex flex-col overflow-hidden rounded-card bg-night p-6 text-white sm:p-9"
>
	<PlanDrawing class="-z-10 opacity-40" fade="to bottom left" />

	<div role="tablist" aria-label={panel.label} class="grid grid-cols-2 border-b border-white/15">
		{#each panel.days as d, i (d.name)}
			<button
				bind:this={tabs[i]}
				type="button"
				role="tab"
				id="schedule-tab-{i}"
				aria-selected={day === i}
				aria-controls="schedule-day-{i}"
				tabindex={day === i ? 0 : -1}
				onclick={() => (day = i)}
				onkeydown={step}
				class="relative pb-4 text-left text-white/45 transition-colors after:absolute after:inset-x-0 after:-bottom-px after:h-[2px] after:bg-teal-500 after:opacity-0 after:transition-opacity hover:text-white/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal aria-selected:text-white aria-selected:after:opacity-100"
			>
				<span class="block text-[1.35rem] leading-none tracking-[-0.03em] sm:text-[1.6rem]"
					>{d.name}</span
				>
				<span class="mt-2 block font-mono text-[0.8rem] tracking-[0.12em] tabular-nums"
					>{d.date}</span
				>
			</button>
		{/each}
	</div>

	<div class="mt-5 grid">
		{#each panel.days as d, i (d.name)}
			<div
				id="schedule-day-{i}"
				role="tabpanel"
				aria-labelledby="schedule-tab-{i}"
				class="col-start-1 row-start-1 {day === i ? '' : 'max-md:hidden md:invisible'}"
			>
				<ol class="flex flex-col">
					{#each d.items as item (item.time + item.what)}
						{@const mark = sponsorMark(item.note)}
						<li class="grid grid-cols-[auto_1fr] items-baseline gap-x-4 py-[0.42rem] sm:gap-x-6">
							<span
								class="w-[6ch] font-mono text-[1rem] leading-[1.15] tracking-[-0.02em] whitespace-nowrap text-signal tabular-nums sm:text-[1.2rem]"
								>{item.time}</span
							>
							<span
								class="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[0.9375rem] leading-[1.3]"
							>
								{item.what}
								{#if mark}
									<img
										src={mark.src}
										alt={mark.name}
										style="height: {Math.round(mark.h * LOGO_SCALE)}px"
										class="w-auto opacity-75 brightness-0 invert"
									/>
								{:else if item.note}
									<span class="text-white/60">{item.note}</span>
								{/if}
							</span>
						</li>
					{/each}
				</ol>
			</div>
		{/each}
	</div>
</div>
