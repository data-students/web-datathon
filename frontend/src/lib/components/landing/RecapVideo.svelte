<script lang="ts">
	/**
	 * Last edition's recap.
	 *
	 * The player is a facade: until someone presses play this is a poster and a
	 * button, and YouTube is never contacted. That keeps the landing free of a
	 * third-party script on first paint and free of a cookie nobody consented to —
	 * which matters more here than usual, since the site collects consent
	 * explicitly during registration.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { EVENT } from '$lib/config/site';
	import poster from '$lib/assets/photos/aula-2025.jpg';
	import Icon from './Icon.svelte';

	const t = $derived(locale.t);
	let playing = $state(false);
</script>

<section class="shell pt-[var(--rhythm)]">
	<h2
		class="mx-auto text-center text-[clamp(1.6rem,4.3vw,4.05rem)] leading-[1.08] font-normal tracking-[-0.032em] text-balance"
	>
		<span class="text-slate-soft">{t.video.lead}</span>
		<span class="text-cooling">{t.video.accent}</span>
	</h2>

	<div class="relative mt-10 overflow-hidden rounded-card bg-night sm:mt-14">
		<div class="aspect-[1248/653]">
			{#if playing}
				<iframe
					class="size-full"
					src="https://www.youtube-nocookie.com/embed/{EVENT.recapVideoId}?autoplay=1&rel=0"
					title={t.video.accent}
					allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
					referrerpolicy="strict-origin-when-cross-origin"
					allowfullscreen
				></iframe>
			{:else}
				<button
					type="button"
					onclick={() => (playing = true)}
					class="group relative block size-full cursor-pointer"
					aria-label={t.video.play}
				>
					<img
						src={poster}
						alt={t.video.posterAlt}
						loading="lazy"
						decoding="async"
						class="size-full object-cover transition-transform duration-[900ms] ease-out-expo group-hover:scale-[1.03]"
					/>
					<span
						class="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent"
					></span>
					<span
						class="absolute top-1/2 left-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/92 text-night shadow-[0_10px_40px_-12px_rgba(0,0,0,0.7)] transition-transform duration-300 ease-out-expo group-hover:scale-110 sm:size-20"
					>
						<Icon name="play" size="1.6rem" class="ml-0.5 fill-current" />
					</span>
				</button>
			{/if}
		</div>
	</div>
</section>
