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
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import PlanDrawing from './PlanDrawing.svelte';

	const panel = $derived(locale.t.sections.schedule.panel);
</script>

<div
	class="on-night relative isolate flex min-h-[21rem] flex-col justify-end overflow-hidden rounded-card bg-night p-7 text-white sm:min-h-[26rem] sm:p-9 lg:aspect-[662/758] lg:min-h-0"
>
	<PlanDrawing class="-z-10" />

	<div class="max-w-[22rem]">
		<p class="text-[clamp(1.5rem,2.4vw,2.1rem)] leading-[1.12] tracking-[-0.03em] text-balance">
			{panel.headline}
		</p>
		<p class="mt-4 text-[0.9375rem] leading-[1.5] text-white/65">{panel.body}</p>
	</div>
</div>
