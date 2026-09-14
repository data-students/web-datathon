<script lang="ts">
	/**
	 * What a visitor sees when a page does not exist or has failed to render.
	 *
	 * It stands in for pages that may themselves be what broke, so it leans on as
	 * little as possible: the dictionary, the plan and a pill. No nav, no footer,
	 * no stores — a crash in any of those must not take this down with it.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import PlanDrawing from '$lib/components/landing/PlanDrawing.svelte';
	import Pill from '$lib/components/landing/Pill.svelte';

	let { status, retry }: { status: number; retry?: () => void } = $props();

	const e = $derived(locale.t.errorPage);
	const copy = $derived(status === 404 ? e.notFound : e.failed);
</script>

<svelte:head>
	<title>{copy.title} — Datathon FME</title>
</svelte:head>

<main
	class="on-night relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-night text-white"
>
	<!-- Across the whole page the plan tiles into wallpaper; held to the right it
	     reads as a piece of the city, and the column the copy sits in stays night. -->
	<div class="absolute inset-y-0 right-0 -z-10 w-full md:w-[64%]">
		<PlanDrawing extent={{ x0: -1, x1: 5, y0: -1, y1: 5 }} />
	</div>

	<div class="shell flex w-full flex-1 flex-col justify-between pt-8 pb-[clamp(3rem,8vw,6rem)]">
		<a
			href="/"
			class="self-start rounded-full text-lg font-semibold tracking-[-0.02em] text-white xl:text-xl"
		>
			Datathon&nbsp;FME
		</a>

		<div class="max-w-[36rem]">
			<p class="kicker text-teal-500">{status}</p>
			<h1
				class="mt-5 text-[clamp(2.25rem,6vw,5rem)] leading-[1.02] font-medium tracking-[-0.04em] text-balance"
			>
				{copy.title}
			</h1>
			<p class="mt-5 max-w-[28rem] text-[1rem] leading-[1.55] text-white/65">{copy.body}</p>
			<div class="mt-9 flex flex-wrap gap-3">
				<Pill variant="light" href="/">{e.home}</Pill>
				{#if retry}
					<Pill variant="outline-light" onclick={retry}>{e.retry}</Pill>
				{/if}
			</div>
		</div>
	</div>
</main>
