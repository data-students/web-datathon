<script lang="ts">
	/**
	 * The foot of a folded staff list: "Show 14 more", and once open, "Show
	 * less". Renders nothing while the list fits, so a short list carries no
	 * control for a problem it does not have.
	 */
	import { admin } from '$lib/content/admin';
	import { LIST_PREVIEW } from '$lib/config/review';
	import Icon from '$lib/components/landing/Icon.svelte';

	let {
		total,
		expanded = $bindable(false),
		class: klass = ''
	}: { total: number; expanded?: boolean; class?: string } = $props();

	const hidden = $derived(Math.max(0, total - LIST_PREVIEW));
</script>

{#if hidden}
	<button
		type="button"
		onclick={() => (expanded = !expanded)}
		aria-expanded={expanded}
		class="flex w-full items-center justify-center gap-1.5 px-4 py-2.5 text-[0.875rem] text-teal-700 transition-colors duration-150 hover:bg-surface {klass}"
	>
		{expanded ? admin.list.less : admin.list.more(hidden)}
		<Icon
			name="chevron-down"
			size="0.9rem"
			class="transition-transform duration-150 {expanded ? 'rotate-180' : ''}"
		/>
	</button>
{/if}
