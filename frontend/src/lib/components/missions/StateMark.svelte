<script lang="ts">
	/**
	 * A mission's state as one round mark, the same on the map, in the legend
	 * and in the list, so it never rests on colour alone: done is a check on
	 * green, not yet is a clock, paused is a pause on red, and open is an empty
	 * teal ring (on the map an open tile has no mark; its stroke says it).
	 *
	 * An `<svg>` so it can sit inside the map's drawing as well as in text.
	 * Decoration: the state is always also in words or in the tile's label.
	 */
	import type { MissionStatus } from '$lib/missions/missions';

	let { state, size = '1em' }: { state: MissionStatus; size?: string | number } = $props();
</script>

<svg
	class="mark {state}"
	width={size}
	height={size}
	viewBox="-12 -12 24 24"
	aria-hidden="true"
	focusable="false"
>
	<circle r="10.5" />
	{#if state === 'done'}
		<path d="M-5 0.5-1.5 4 5-3.5" />
	{:else if state === 'scheduled'}
		<path d="M0-6.5V0l4 2.5" />
	{:else if state === 'inactive'}
		<path d="M-3-5v10M3-5v10" />
	{/if}
</svg>

<style>
	.mark {
		flex-shrink: 0;
		overflow: visible;
	}
	circle {
		stroke-width: 1.8;
	}
	path {
		fill: none;
		stroke-width: 2.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.done circle {
		fill: var(--color-success);
		stroke: var(--color-success);
	}
	.done path,
	.inactive path {
		stroke: white;
	}
	.open circle {
		fill: white;
		stroke: var(--color-teal-700);
		stroke-width: 3.6;
	}
	.scheduled circle {
		fill: white;
		stroke: var(--color-graphite);
	}
	.scheduled path {
		stroke: var(--color-graphite);
		stroke-width: 2.2;
	}
	.inactive circle {
		fill: var(--color-danger);
		stroke: var(--color-danger);
	}
</style>
