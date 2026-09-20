<script lang="ts">
	/**
	 * The frame both doors share: a column of copy beside a full-bleed panel.
	 *
	 * The composition is the approved comp (`.templates/Expert Sign up.png`): the
	 * ask set large in the cooling gradient, one short paragraph under it, the
	 * ways in stacked at the measure of that paragraph, and the event itself
	 * filling the other half of the screen to the top and outer edges. Nothing is
	 * boxed — there is no card, because a card on a screen with one job is a
	 * container drawn around the only thing on the page.
	 *
	 * `tone` is the ground, and it is what tells the two doors apart. `paper` is
	 * the participant's, and carries the photograph and the sponsor wall.
	 * `night` is the staff's: the same frame on the hero's own black, with
	 * Cerdà's plan where the photograph goes and no sponsors, because a wall of
	 * logos persuades visitors and the people opening this door are already here.
	 * DESIGN.md allows exactly these two grounds, so the distinction costs the
	 * system nothing.
	 *
	 * Below `lg` the panel becomes a band above the copy rather than disappearing:
	 * the photograph is most of what this screen has to say, and a phone that
	 * drops it is left with two buttons on white.
	 */
	import type { Snippet } from 'svelte';
	import { locale } from '$lib/i18n/index.svelte';

	let {
		tone = 'paper',
		title,
		lead,
		aside,
		children,
		footer
	}: {
		tone?: 'paper' | 'night';
		/** The ask, set at display scale in the cooling gradient. */
		title: string;
		lead: string;
		/** The panel beside the copy: the photograph, or the plan. */
		aside: Snippet;
		/** The ways in. */
		children: Snippet;
		/** Anything below the fold. The participant door puts the sponsors here. */
		footer?: Snippet;
	} = $props();

	const night = $derived(tone === 'night');
</script>

<div
	class="relative flex min-h-screen flex-col {night
		? 'on-night bg-night text-white'
		: 'bg-paper text-night'}"
>
	<!-- The wordmark leads out to the public site, not round to a dashboard
	     nobody has signed into yet, and the language control has to be here:
	     this is the first screen a visitor can meet in the wrong language. -->
	<!-- Above `lg` the header rides over the copy column rather than pushing both
	     halves down, because the comp runs the panel to the very top of the page.
	     The inner grid is what keeps its right edge on the column boundary: a
	     padding override loses to `.shell`'s own `padding-inline`, and the
	     language control drifted out over the photograph.
	     On a phone the panel is a band and the header sits above it as usual. -->
	<header class="shell z-20 grid pt-7 pb-2 lg:absolute lg:inset-x-0 lg:grid-cols-2">
		<div class="flex items-center justify-between gap-4 lg:pr-8">
			<a
				href="/"
				class="text-[1.0625rem] font-semibold tracking-[-0.02em] whitespace-nowrap {night
					? 'text-white'
					: 'text-night'}"
			>
				Datathon FME
			</a>
			<button
				type="button"
				onclick={() => locale.toggle()}
				class="kicker transition-colors {night
					? 'text-white/70 hover:text-white'
					: 'text-slate hover:text-night'}"
			>
				{locale.currentLabel}
			</button>
		</div>
	</header>

	<div class="grid flex-1 items-stretch lg:grid-cols-2">
		<!-- Source order puts the ask first; on a phone the panel rides above it. -->
		<div
			class="flex items-center justify-center px-[var(--gutter)] py-12 sm:py-16 lg:py-24 lg:pt-28"
		>
			<div class="flex w-full max-w-[34rem] flex-col items-center">
				<!-- Wider than the measure under it: in the comp the ask overhangs the
				     column the buttons set, which is what makes it read as the page
				     rather than as a heading on one. -->
				<h1 class="text-cooling type-hero text-center text-balance">
					{title}
				</h1>

				<p
					class="mt-7 max-w-[23.5rem] text-center text-[1rem] leading-[1.5] {night
						? 'text-white/70'
						: 'text-slate'}"
				>
					{lead}
				</p>

				<div class="mt-14 flex w-full max-w-[29rem] flex-col gap-3">
					{@render children()}
				</div>
			</div>
		</div>

		<div
			class="relative order-first min-h-[13rem] overflow-hidden sm:min-h-[17rem] lg:order-none lg:min-h-0
				{night ? 'bg-night-raised' : 'bg-paper-sunk'}"
		>
			{@render aside()}
		</div>
	</div>

	{#if footer}
		{@render footer()}
	{/if}
</div>
