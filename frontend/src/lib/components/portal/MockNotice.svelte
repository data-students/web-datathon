<script lang="ts">
	/**
	 * "This is invented data" — shown only while a screen runs on its mock.
	 *
	 * Standing alone above a page it is its own dashed tile, as Data Missions
	 * draws it. Inside a card it is a line with an icon instead: a tile there
	 * would be a card inside a card, which Card.svelte rules out.
	 */
	import Icon from '$lib/components/landing/Icon.svelte';

	let { text, inset = false }: { text: string; inset?: boolean } = $props();
</script>

{#if inset}
	<p class="flex items-start gap-2 text-[0.8125rem] text-slate">
		<Icon name="alert" size="1rem" class="mt-px shrink-0" />
		<span class="text-pretty">{text}</span>
	</p>
{:else}
	<p
		class="rounded-tile border border-dashed border-black/15 bg-white px-5 py-3 text-[0.875rem] text-slate"
	>
		{text}
	</p>
{/if}
