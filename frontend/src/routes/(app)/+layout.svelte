<script lang="ts">
	/**
	 * Everything behind a participant login.
	 *
	 * The guard withholds children until access is settled, so no protected
	 * content flashes before a redirect. The profile and team are loaded here
	 * rather than per route — every screen in this group reads them.
	 */
	import { createGuard } from '$lib/guards.svelte';
	import { isUser } from '$lib/stores/auth';
	import { participant } from '$lib/stores/participant.svelte';

	let { children } = $props();

	const guard = createGuard({
		allowed: () => $isUser,
		redirectTo: '/login',
		verifySession: true
	});

	$effect(() => {
		if (guard.ready) participant.load();
	});
</script>

{#if guard.ready}
	{@render children()}
{/if}
