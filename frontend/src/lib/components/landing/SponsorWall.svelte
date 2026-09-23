<script lang="ts">
	/**
	 * The logo wall, running as two counter-drifting marquees like the comp.
	 *
	 * The 2026 roster is not closed, so the label states which edition these
	 * companies actually backed. Replacing the list means editing SPONSORS in
	 * `$lib/config/site`, nothing here.
	 *
	 * Logos are desaturated to sit inside the page's own palette and return to
	 * their real colours on hover — a sponsor's mark should always be reachable in
	 * its correct form.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { SPONSORS, ANCHORS } from '$lib/config/site';

	/**
	 * `night` is the participant dashboard, where the wall sits on the black
	 * ground rather than on paper. Desaturated dark marks disappear there, so on
	 * that ground they are rendered as white silhouettes — which is how the comp
	 * draws the strip — and hover no longer restores their real colours, because
	 * a navy wordmark on black is not reachable in any useful sense.
	 */
	/**
	 * How many lanes the strip runs. The landing gives it two, counter-drifting,
	 * as the comp for that page draws it; the sign-up screen gives it one,
	 * because there the strip is a footer under the only thing on the page and a
	 * second lane turns it into a section.
	 */
	let { tone = 'paper', rows: laneCount = 2 }: { tone?: 'paper' | 'night'; rows?: 1 | 2 } =
		$props();

	const t = $derived(locale.t);

	// Split so the two rows carry different marks rather than the same list twice.
	const rows = $derived(
		laneCount === 1
			? [SPONSORS]
			: [SPONSORS.filter((_, i) => i % 2 === 0), SPONSORS.filter((_, i) => i % 2 === 1)]
	);
</script>

<section id={ANCHORS.sponsors} class="scroll-mt-28 overflow-hidden py-10 sm:py-14">
	<h2 class="kicker shell mb-8 sm:mb-10 {tone === 'night' ? 'text-white/70' : 'text-slate'}">
		{t.sponsors.label}
	</h2>

	<div class="marquee flex flex-col gap-8 sm:gap-11">
		{#each rows as row, i (i)}
			<div class="track" class:reverse={i === 1}>
				{#each [0, 1] as copy (copy)}
					<ul class="lane" aria-hidden={copy === 1 ? 'true' : undefined}>
						{#each row as sponsor (sponsor.name)}
							<li class="shrink-0">
								<img
									src={sponsor.src}
									alt={copy === 0 ? t.sponsors.alt(sponsor.name) : ''}
									loading="lazy"
									decoding="async"
									style="height: {sponsor.h}px"
									class="w-auto max-w-[15rem] scale-[0.72] object-contain transition duration-300 sm:scale-100 {tone ===
									'night'
										? 'opacity-60 brightness-0 invert hover:opacity-100'
										: 'opacity-55 grayscale hover:opacity-100 hover:grayscale-0'}"
								/>
							</li>
						{/each}
					</ul>
				{/each}
			</div>
		{/each}
	</div>
</section>

<style>
	.track {
		display: flex;
		width: max-content;
		animation: drift 46s linear infinite;
	}
	.track.reverse {
		animation-duration: 58s;
		animation-direction: reverse;
	}
	/*
	 * `min-width: 100vw` is what makes the loop work, not a nicety.
	 *
	 * The track scrolls by exactly one lane (`translateX(-50%)` over two identical
	 * lanes). With nine logos split across two rows, a lane of `max-content` is
	 * around 1150px — narrower than most viewports — so there was always a moment
	 * with the track's end on screen and blank space after it. Forcing every lane
	 * to at least a viewport removes that by construction at any window size, and
	 * `space-around` spends the slack as even spacing rather than a gap at the end.
	 */
	.lane {
		display: flex;
		align-items: center;
		justify-content: space-around;
		min-width: 100vw;
		gap: clamp(2.5rem, 6vw, 5.5rem);
		padding-inline: clamp(1.25rem, 3vw, 2.75rem);
	}
	/* Reading a sponsor's name should not require chasing it. */
	.marquee:hover .track,
	.marquee:focus-within .track {
		animation-play-state: paused;
	}
	@keyframes drift {
		to {
			transform: translateX(-50%);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.track {
			animation: none;
			width: 100%;
			justify-content: center;
			flex-wrap: wrap;
		}
		/* The duplicate lane exists only to make the loop seamless. */
		.track :global(> ul[aria-hidden='true']) {
			display: none;
		}
		.lane {
			min-width: 0;
			flex-wrap: wrap;
			justify-content: center;
			row-gap: 1.75rem;
		}
	}
</style>
