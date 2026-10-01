<script lang="ts">
	/**
	 * A team that does not all stand the same way, said in one line: "Jordi and
	 * Nil already verified · Ona no form yet".
	 *
	 * Friends apply together, and the decisions are made one person at a time,
	 * so the easy mistake is accepting most of a group and turning down the one
	 * who joined late, or the reverse. `teamDiscord` decides when that is the
	 * case; this only says it. Renders nothing for a team in agreement.
	 */
	import { admin } from '$lib/content/admin';
	import type { Discord } from '$lib/config/review';
	import Icon from '$lib/components/landing/Icon.svelte';

	let { discord }: { discord: Discord[] } = $props();

	const line = $derived(admin.team.describe(discord));
</script>

{#if discord.length}
	<span
		class="inline-flex min-w-0 items-center gap-1.5 text-[0.8125rem] text-caution"
		title={admin.team.discordLabel}
	>
		<Icon name="alert" size="0.9rem" class="shrink-0" />
		<span class="sr-only">{admin.team.discordLabel}:</span>
		<span class="min-w-0">{line}</span>
	</span>
{/if}
