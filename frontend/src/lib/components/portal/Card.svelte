<script lang="ts">
	/**
	 * The portal's one container. Every screen in the comps is a stack of these:
	 * a white plate on the teal wash, a heading set in the cooling gradient the
	 * landing already uses, and content indented from the heading.
	 *
	 * Cards do not nest. A card that needs a second card is a second card.
	 */
	import type { Snippet } from 'svelte';

	let {
		title,
		id,
		children,
		aside,
		heading = $bindable(null)
	}: {
		title: string;
		id?: string;
		children: Snippet;
		/** Optional trailing control on the heading row, e.g. a status pill. */
		aside?: Snippet;
		/**
		 * The heading element, for a caller that has to move focus to it — the
		 * wizard rebuilds this card on every step and focus would otherwise fall
		 * back to the document.
		 */
		heading?: HTMLElement | null;
	} = $props();
</script>

<section
	{id}
	class="rounded-card scroll-mt-6 border border-black/[0.06] bg-white p-[clamp(1.25rem,3vw,2.5rem)] shadow-[0_1px_2px_rgba(4,10,11,0.04),0_12px_32px_-16px_rgba(4,10,11,0.18)]"
>
	<div class="flex flex-wrap items-start justify-between gap-4">
		<h2
			bind:this={heading}
			tabindex="-1"
			class="text-cooling text-[clamp(1.5rem,3vw,2.35rem)] leading-[1.1] font-medium tracking-[-0.03em] focus:outline-none"
		>
			{title}
		</h2>
		{#if aside}{@render aside()}{/if}
	</div>

	<div class="mt-7 sm:mt-9 sm:pl-[clamp(0rem,2.5vw,2.5rem)]">
		{@render children()}
	</div>
</section>
