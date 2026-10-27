<script lang="ts">
	/**
	 * First viewport. The wordmark still leads the composition, but it is set to
	 * the content measure rather than past it: at 15.6vw "Datathon FME" was wider
	 * than the shell and ran into the right gutter every other element keeps, and
	 * the jump from it to the portal's own title (`.type-title`, 48px at this
	 * width) read as two different products. The lede and the two actions ride at
	 * its shoulder, and the figures sit on the black the terrain sinks into.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { ANCHORS, REGISTRATION_OPEN } from '$lib/config/site';
	import { isLoggedIn } from '$lib/stores/auth';
	import HeroCanvas from './HeroCanvas.svelte';
	import Pill from './Pill.svelte';
	import RegisterCta from './RegisterCta.svelte';

	const t = $derived(locale.t);
</script>

<section id={ANCHORS.top} class="on-night relative isolate bg-night text-white">
	<div class="relative isolate min-h-[100svh] overflow-hidden">
		<HeroCanvas label={t.hero.artAlt} />

		<div class="relative flex min-h-[100svh] flex-col justify-end pt-32">
			<div class="shell w-full pb-[clamp(2rem,5vw,4.5rem)]">
				<!-- Which edition, before anything else: a visitor who came last year has
				     to see the year change without reading a paragraph. -->
				<p
					class="kicker flex flex-wrap gap-x-2.5 gap-y-1 text-[clamp(0.72rem,0.88vw,0.95rem)] text-teal-500"
				>
					<!-- Split on the separator so a narrow screen breaks between facts and
					     never inside "14-15 novembre 2026". -->
					{#each t.hero.dateline.split(' · ') as part, i (part)}
						{#if i > 0}<span aria-hidden="true" class="text-teal-500/45">·</span>{/if}
						<span class="whitespace-nowrap">{part}</span>
					{/each}
				</p>

				<!-- "Datathon FME" is half again as long as the comp's "Datathon", so it
				     takes the width the lede used to sit in and the lede drops to its own
				     line beneath. The scale is what fits that line inside the shell's own
				     gutter, not what fills the viewport. -->
				<h1
					class="mt-5 -ml-[0.055em] text-[clamp(2.9rem,11.7vw,11.1rem)] leading-[0.86] font-medium tracking-[-0.042em] sm:mt-5 lg:leading-[0.8] lg:whitespace-nowrap"
				>
					Datathon FME
				</h1>

				<div
					class="mt-8 flex flex-col gap-6 sm:mt-10 lg:flex-row lg:items-end lg:justify-between lg:gap-14"
				>
					<p
						class="max-w-[34rem] text-[clamp(0.9375rem,1.12vw,1.0625rem)] leading-[1.42] text-white/85"
					>
						{t.hero.lede}
					</p>
					<div class="flex shrink-0 flex-wrap gap-2.5">
						<RegisterCta variant="light" />
						{#if REGISTRATION_OPEN}
							<Pill variant="dark" href={$isLoggedIn ? '/dashboard' : '/login'}>
								{t.nav.dashboard}
							</Pill>
						{/if}
					</div>
				</div>
			</div>
		</div>
	</div>

	<div class="shell w-full pt-[clamp(2.5rem,5vw,4.5rem)] pb-[clamp(3rem,6.4vw,6rem)]">
		<dl class="grid grid-cols-3 gap-4">
			{#each t.hero.stats as stat (stat.label)}
				<div class="flex flex-col items-center">
					<div class="text-left">
						<dt class="sr-only">{stat.label}</dt>
						<dd
							class="text-[6.6vw] leading-[1.05] font-normal tracking-[-0.03em] whitespace-nowrap tabular-nums sm:text-[clamp(1.75rem,7.9vw,7.45rem)]"
						>
							{stat.value}
						</dd>
						<p class="mt-3 text-[0.8125rem] text-white/55 sm:mt-7 sm:text-[0.9375rem]">
							{stat.label}
						</p>
					</div>
				</div>
			{/each}
		</dl>
	</div>
</section>
