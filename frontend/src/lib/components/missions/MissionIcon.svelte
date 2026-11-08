<script lang="ts">
	/**
	 * One drawn symbol per mission, ported from the activities app.
	 *
	 * Drawn in `currentColor` so the map and the lists colour it by state from
	 * CSS. It is decoration: the mission's name always sits beside it.
	 */
	import type { MissionSymbol } from '$lib/missions/missions';

	let {
		symbol,
		size = '1em',
		class: klass = ''
	}: { symbol: MissionSymbol; size?: string | number; class?: string } = $props();
</script>

<svg
	class={klass}
	width={size}
	height={size}
	viewBox="-12 -12 24 24"
	fill="none"
	stroke="currentColor"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
	focusable="false"
>
	{#if symbol === 'badge'}
		<rect x="-10" y="-7" width="20" height="14" rx="2" stroke-width="1.5" />
		<circle cx="-4" cy="-1" r="2.2" stroke-width="1.2" />
		<line x1="2" y1="-3" x2="7" y2="-3" stroke-width="1.2" />
		<line x1="2" y1="0" x2="7" y2="0" stroke-width="1.2" />
		<line x1="2" y1="3" x2="6" y2="3" stroke-width="1.2" />
	{:else if symbol === 'brain'}
		<circle cx="0" cy="0" r="3" fill="currentColor" />
		<circle cx="-7" cy="-4" r="2" fill="currentColor" />
		<circle cx="7" cy="-4" r="2" fill="currentColor" />
		<circle cx="-6" cy="5" r="2" fill="currentColor" />
		<circle cx="6" cy="5" r="2" fill="currentColor" />
		<line x1="0" y1="0" x2="-7" y2="-4" stroke-width="1.3" />
		<line x1="0" y1="0" x2="7" y2="-4" stroke-width="1.3" />
		<line x1="0" y1="0" x2="-6" y2="5" stroke-width="1.3" />
		<line x1="0" y1="0" x2="6" y2="5" stroke-width="1.3" />
	{:else if symbol === 'terminal'}
		<path d="M -7 -5 L -3 0 L -7 5" stroke-width="1.6" />
		<path d="M 7 -5 L 3 0 L 7 5" stroke-width="1.6" />
		<line x1="-1" y1="6" x2="1" y2="-6" stroke-width="1.4" />
	{:else if symbol === 'talk'}
		<path d="M -8 4 L -8 -2 L -3 -2 L 2 -6 L 2 6 L -3 2 L -8 2 Z" stroke-width="1.4" />
		<path d="M 5 -3 Q 8 0 5 3" stroke-width="1.4" />
		<path d="M 7 -6 Q 11 0 7 6" stroke-width="1.4" />
	{:else if symbol === 'ai'}
		<path
			d="M 0 -9 Q 0 0 9 0 Q 0 0 0 9 Q 0 0 -9 0 Q 0 0 0 -9 Z"
			fill="currentColor"
			stroke-width="0"
		/>
		<circle cx="6" cy="-6" r="1.5" fill="currentColor" stroke-width="0" />
	{:else if symbol === 'vr'}
		<rect x="-9" y="-5" width="18" height="10" rx="3" stroke-width="1.5" />
		<line x1="-9" y1="-1" x2="9" y2="-1" stroke-width="1.2" />
		<path d="M -4 5 L -2 3 L 2 3 L 4 5" stroke-width="1.2" />
		<circle cx="-4" cy="-1" r="1.5" fill="currentColor" stroke-width="0" />
		<circle cx="4" cy="-1" r="1.5" fill="currentColor" stroke-width="0" />
	{:else if symbol === 'network'}
		<circle cx="-6" cy="-4" r="2.5" stroke-width="1.4" />
		<circle cx="6" cy="4" r="2.5" stroke-width="1.4" />
		<circle cx="3" cy="-4" r="2" stroke-width="1.2" />
		<line x1="-3.5" y1="-4" x2="1" y2="-4" stroke-width="1.3" />
		<path d="M 3 -2 L 5 1.5" stroke-width="1.3" />
	{:else if symbol === 'snack'}
		<path d="M -6 -2 L -5 5 Q -5 7 0 7 Q 5 7 5 5 L 6 -2 Z" stroke-width="1.5" />
		<path d="M 6 -1 Q 9 -1 9 1 Q 9 3 5 3" stroke-width="1.3" />
		<path d="M -2 -7 Q -3 -5 -2 -3" stroke-width="1.2" />
		<path d="M 2 -7 Q 1 -5 2 -3" stroke-width="1.2" />
	{:else if symbol === 'mic'}
		<rect x="-3" y="-8" width="6" height="10" rx="3" stroke-width="1.5" />
		<path d="M -6 -3 Q -6 4 0 4 Q 6 4 6 -3" stroke-width="1.4" />
		<line x1="0" y1="4" x2="0" y2="8" stroke-width="1.5" />
		<line x1="-4" y1="8" x2="4" y2="8" stroke-width="1.5" />
	{:else if symbol === 'trophy'}
		<path d="M -6 -7 L 6 -7 L 6 -3 Q 6 3 0 3 Q -6 3 -6 -3 Z" stroke-width="1.5" />
		<path d="M -6 -5 Q -10 -5 -10 -2 Q -10 1 -6 1" stroke-width="1.3" />
		<path d="M 6 -5 Q 10 -5 10 -2 Q 10 1 6 1" stroke-width="1.3" />
		<line x1="0" y1="3" x2="0" y2="6" stroke-width="1.5" />
		<rect x="-5" y="6" width="10" height="2" rx="1" fill="currentColor" stroke-width="0" />
	{/if}
</svg>
