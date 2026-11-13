<script lang="ts">
	/**
	 * Admin-only staff screens — the full participant data (dashboard, people,
	 * report, review). Volunteers only ever get attendance and missions, so
	 * they are sent there instead of being let in and bounced client-side; the
	 * outer admin layout already settled `isStaff`, so this nested guard never
	 * needs to re-verify the session.
	 */
	import { createGuard } from '$lib/guards.svelte';
	import { isAdmin } from '$lib/stores/auth';

	let { children } = $props();

	const guard = createGuard({
		allowed: () => $isAdmin,
		redirectTo: '/admin/missions'
	});
</script>

{#if guard.ready}
	{@render children()}
{/if}
