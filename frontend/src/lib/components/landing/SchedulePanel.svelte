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
	import { planPaths } from '$lib/hero/planSvg';

	const t = $derived(locale.t);
	const panel = $derived(t.sections.schedule.panel);

	/**
	 * A close portrait window on the anchored plan. Close is the whole point: a
	 * wide one tiles into wallpaper, because at that size the chamfer — the only
	 * thing that makes this Barcelona rather than a lattice — is a pixel. Five
	 * modules across is near enough that each illa reads as an octagon with a
	 * courtyard, and the Diagonal crosses it as one line rather than a symmetric X.
	 */
	const EXTENT = { x0: 1, x1: 6, y0: -2, y1: 5 };
	const VIEW = `${EXTENT.x0 - 0.5} ${EXTENT.y0 - 0.5} ${EXTENT.x1 - EXTENT.x0 + 1} ${EXTENT.y1 - EXTENT.y0 + 1}`;

	const plan = planPaths(EXTENT, { glories: false });
</script>

<div
	class="on-night relative isolate flex min-h-[21rem] flex-col justify-end overflow-hidden rounded-card bg-night p-7 text-white sm:min-h-[26rem] sm:p-9 lg:aspect-[662/758] lg:min-h-0"
>
	<svg
		class="plan absolute inset-0 -z-10 h-full w-full text-teal-500"
		viewBox={VIEW}
		preserveAspectRatio="xMidYMid slice"
		fill="none"
		stroke="currentColor"
		vector-effect="non-scaling-stroke"
		aria-hidden="true"
	>
		<path
			d={plan.blocks}
			stroke-width="1"
			stroke-opacity="0.34"
			vector-effect="non-scaling-stroke"
		/>
		<path
			d={plan.yards}
			stroke-width="0.75"
			stroke-opacity="0.16"
			vector-effect="non-scaling-stroke"
		/>
	</svg>

	<div class="max-w-[22rem]">
		<p class="text-[clamp(1.5rem,2.4vw,2.1rem)] leading-[1.12] tracking-[-0.03em] text-balance">
			{panel.headline}
		</p>
		<p class="mt-4 text-[0.9375rem] leading-[1.5] text-white/65">{panel.body}</p>
	</div>
</div>

<style>
	/* The drawing dissolves toward the corner the copy sits in, so the type never
	   needs a scrim laid over the city to be readable. */
	.plan {
		-webkit-mask-image: linear-gradient(to top right, transparent 14%, black 64%);
		mask-image: linear-gradient(to top right, transparent 14%, black 64%);
	}
</style>
