<script lang="ts">
	/**
	 * A sentence that names Data Missions with `{missions}`, the way the consent
	 * labels name the policies. The placeholder becomes a link to the game, so
	 * every mention of activities or missions leads there. On a build without
	 * the game the page does not exist, so the name stays plain text.
	 */
	import { DATA_MISSIONS_PATH, MISSIONS_ENABLED } from '$lib/config/site';

	let { text }: { text: string } = $props();

	const NAME = 'Data Missions';
	const parts = $derived(text.split('{missions}'));
</script>

{#each parts as part, i (i)}{part}{#if i < parts.length - 1}{#if MISSIONS_ENABLED}<a
				href={DATA_MISSIONS_PATH}
				class="text-teal-700 underline decoration-teal-700/40 hover:decoration-teal-700">{NAME}</a
			>{:else}{NAME}{/if}{/if}{/each}
