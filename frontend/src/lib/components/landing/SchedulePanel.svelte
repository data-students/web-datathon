<script lang="ts">
	/**
	 * Stands where the comp puts a photograph of the programme.
	 *
	 * No hours are decided yet, so this commits to none — a grid of empty time
	 * slots would be a picture of content rather than content. What it can say is
	 * what the weekend is made of, and it says so on the night plate the fact sheet
	 * already uses, so the ladder reads "this one is still cooking" at a glance
	 * rather than looking like a photo that failed to load.
	 */
	import { locale } from '$lib/i18n/index.svelte';

	const t = $derived(locale.t);
	const panel = $derived(t.sections.schedule.panel);
</script>

<div
	class="on-night flex flex-col gap-9 rounded-card bg-night p-7 text-white sm:p-9 lg:aspect-[662/758] lg:gap-0"
>
	<div>
		<p class="kicker flex items-center gap-2.5 text-teal-500">
			<span class="pip" aria-hidden="true"></span>
			{panel.status}
		</p>

		<p
			class="text-cooling mt-7 text-[clamp(3.5rem,8.4vw,7.25rem)] leading-none font-normal tracking-[-0.04em] tabular-nums"
		>
			{panel.duration}
		</p>
		<p class="mt-4 max-w-[19rem] text-[0.9375rem] leading-[1.45] text-white/55">{panel.span}</p>
	</div>

	<div class="lg:mt-12">
		<h3 class="kicker text-white/35">{panel.listTitle}</h3>
		<ul class="mt-4 border-t border-white/12">
			{#each panel.items as item, i (item)}
				<li class="flex items-baseline gap-3.5 border-b border-white/12 py-3 lg:py-3.5">
					<span class="kicker w-5 shrink-0 text-white/40">{String(i + 1).padStart(2, '0')}</span>
					<span class="text-[0.875rem] leading-[1.35] text-white/80">{item}</span>
				</li>
			{/each}
		</ul>
	</div>

	<p class="text-[0.8125rem] leading-[1.5] text-white/45 lg:mt-auto lg:pt-9">{panel.note}</p>
</div>

<style>
	/* A working light, not decoration: it is the one thing on the plate that says
	   somebody is still editing this. */
	.pip {
		width: 0.4rem;
		height: 0.4rem;
		border-radius: 9999px;
		background: var(--color-teal-500);
		box-shadow: 0 0 0 0 color-mix(in oklab, var(--color-teal-500) 70%, transparent);
		animation: pip 2.4s var(--ease-out-expo) infinite;
	}

	@keyframes pip {
		0% {
			box-shadow: 0 0 0 0 color-mix(in oklab, var(--color-teal-500) 60%, transparent);
		}
		70%,
		100% {
			box-shadow: 0 0 0 0.5rem transparent;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.pip {
			animation: none;
		}
	}
</style>
