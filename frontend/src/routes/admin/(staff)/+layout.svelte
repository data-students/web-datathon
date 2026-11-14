<script lang="ts">
	/**
	 * Admin-only staff screens — the full participant data (dashboard, people,
	 * report, review) and the door (attendance). Volunteers only ever get Data
	 * Missions and Meals (Lucía, 2026-11-14), so they are sent there instead of
	 * being let in and bounced client-side; the outer admin layout already
	 * settled `isStaff`, so this nested guard never needs to re-verify the
	 * session.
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
