<script lang="ts">
	/**
	 * Screens that open once the application has been sent: the team.
	 *
	 * Friends apply together, and staff can only take a group together if the
	 * group exists while they are still deciding — so teams do not wait for
	 * verification. `canTeamUp` in `extensions/status.go` is the authority;
	 * this only decides who is shown the screen.
	 */
	import { createGuard } from '$lib/guards.svelte';
	import { hasSubmitted } from '$lib/stores/auth';

	let { children } = $props();

	const guard = createGuard({ allowed: () => $hasSubmitted, redirectTo: '/dashboard' });
</script>

{#if guard.ready}
	{@render children()}
{/if}
