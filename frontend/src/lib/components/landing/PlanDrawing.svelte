<script lang="ts">
	/**
	 * Cerdà's plan standing still, as a backdrop for copy.
	 *
	 * The hero's geometry seen from straight above, drawn in its hairlines and
	 * dissolving toward the bottom-left corner so type set there needs no scrim.
	 * Fills its positioned parent.
	 *
	 * The default window is the one tuned for a portrait plate: five modules
	 * across, so each illa reads as an octagon with a courtyard, and clear of the
	 * avenue crossings, whose cuts leave slivers at this scale.
	 */
	import { planPaths, type PlanExtent } from '$lib/hero/planSvg';

	let {
		extent = { x0: 1, x1: 6, y0: -2, y1: 5 },
		class: klass = '',
		fade = 'to top right'
	}: {
		extent?: PlanExtent;
		class?: string;
		/**
		 * Which way the drawing dissolves, as a gradient direction. The default
		 * clears the bottom-left for the plate and the error page. A panel with
		 * copy beside it wants `to right`, so the plan thins out where it meets
		 * the text instead of stopping at a ruled edge.
		 */
		fade?: string;
	} = $props();

	const view = $derived(
		`${extent.x0 - 0.5} ${extent.y0 - 0.5} ${extent.x1 - extent.x0 + 1} ${extent.y1 - extent.y0 + 1}`
	);
	const plan = $derived(planPaths(extent, { glories: false }));
</script>

<svg
	class="plan pointer-events-none absolute inset-0 h-full w-full text-teal-500 {klass}"
	style="--plan-fade: {fade}"
	viewBox={view}
	preserveAspectRatio="xMidYMid slice"
	fill="none"
	stroke="currentColor"
	aria-hidden="true"
>
	<path d={plan.blocks} stroke-width="1" stroke-opacity="0.34" vector-effect="non-scaling-stroke" />
	<path
		d={plan.yards}
		stroke-width="0.75"
		stroke-opacity="0.16"
		vector-effect="non-scaling-stroke"
	/>
</svg>

<style>
	.plan {
		-webkit-mask-image: linear-gradient(var(--plan-fade), transparent 14%, black 64%);
		mask-image: linear-gradient(var(--plan-fade), transparent 14%, black 64%);
	}
</style>
