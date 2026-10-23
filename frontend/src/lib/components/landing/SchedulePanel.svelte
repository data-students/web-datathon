<script lang="ts">
	/**
	 * Stands where the comp puts a photograph of the programme.
	 *
	 * There is no programme, so the plate says exactly that and nothing else. The
	 * version before this one said it four times over — a live pip, a 48 h figure,
	 * a list of what the weekend would contain and a closing note — and every one
	 * of those facts is already on the page: the hours and the dates are the fact
	 * sheet directly above, the ingredients are the section's own paragraph. A
	 * plate that fills itself with what it cannot say reads as filler, which is
	 * what it was.
	 *
	 * What is left is the drawing. The plan is the hero's geometry standing still,
	 * so the gap in the page is held by the edition's own subject rather than by a
	 * black rectangle: the city is here, the hours are not yet.
	 *
	 * With PUBLIC_SCHEDULE_ENABLED on, Sunday's hours are settled
	 * (docs/PLAN_DIA_D_V2.md) and the plate lists them over the same drawing;
	 * Saturday's follow when they are.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { SCHEDULE_PUBLISHED } from '$lib/config/site';
	import { SUNDAY_PROGRAM } from '$lib/config/program';
	import PlanDrawing from './PlanDrawing.svelte';

	const panel = $derived(locale.t.sections.schedule.panel);
	// Sunday's programme, once PUBLIC_SCHEDULE_ENABLED is on (docs/PLAN_DIA_D_V2.md).
	const sunday = $derived(locale.t.sections.schedule.sunday);
	const hour = (iso: string) =>
		new Date(iso).toLocaleTimeString('en-GB', {
			timeZone: 'Europe/Madrid',
			hour: '2-digit',
			minute: '2-digit'
		});
</script>

<div
	class="on-night relative isolate flex min-h-[21rem] flex-col justify-end overflow-hidden rounded-card bg-night p-7 text-white sm:min-h-[26rem] sm:p-9 lg:aspect-[662/758] lg:min-h-0"
>
	<PlanDrawing class="-z-10" />

	{#if SCHEDULE_PUBLISHED}
		<div class="max-w-[24rem]">
			<p class="text-[clamp(1.5rem,2.4vw,2.1rem)] leading-[1.12] tracking-[-0.03em] text-balance">
				{sunday.day}
			</p>
			<ol class="mt-5 flex flex-col divide-y divide-white/15">
				{#each SUNDAY_PROGRAM as item (item.key)}
					<li class="flex items-baseline gap-4 py-2.5">
						<span class="w-[6.5rem] shrink-0 font-mono text-[0.875rem] text-white/75 tabular-nums">
							<time datetime={item.from}>{hour(item.from)}</time>{#if item.until}–<time
									datetime={item.until}>{hour(item.until)}</time
								>{/if}
						</span>
						<span class="text-[1rem] leading-snug">{sunday.items[item.key]}</span>
					</li>
				{/each}
			</ol>
			<p class="mt-4 text-[0.9375rem] leading-[1.5] text-white/65">{sunday.saturday}</p>
		</div>
	{:else}
		<div class="max-w-[22rem]">
			<p class="text-[clamp(1.5rem,2.4vw,2.1rem)] leading-[1.12] tracking-[-0.03em] text-balance">
				{panel.headline}
			</p>
			<p class="mt-4 text-[0.9375rem] leading-[1.5] text-white/65">{panel.body}</p>
		</div>
	{/if}
</div>
