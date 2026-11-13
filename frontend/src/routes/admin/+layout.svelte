<script lang="ts">
	/**
	 * Staff gate.
	 *
	 * Uses the shared guard for the same reason the participant layouts do: it
	 * withholds `children` until access is settled, so the review queue never
	 * paints for a second in front of somebody who is about to be redirected.
	 * This layout used to render its children immediately and check afterwards.
	 */
	import { createGuard } from '$lib/guards.svelte';
	import { isStaff } from '$lib/stores/auth';

	let { children } = $props();

	const guard = createGuard({
		allowed: () => $isStaff,
		redirectTo: '/admin-login',
		verifySession: true
	});
</script>

{#if guard.ready}
	{@render children()}
{/if}
