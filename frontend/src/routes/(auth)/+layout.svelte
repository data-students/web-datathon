<script lang="ts">
	/**
	 * The two sign-in screens.
	 *
	 * Neither has an audience to check — anybody may try to sign in — so the only
	 * rule this guard applies is the one every gated route shares: while
	 * registration is closed there is nothing to sign in to.
	 */
	import { createGuard } from '$lib/guards.svelte';

	let { children } = $props();

	const guard = createGuard({ allowed: () => true, redirectTo: '/' });
</script>

{#if guard.ready}
	{@render children()}
{/if}
