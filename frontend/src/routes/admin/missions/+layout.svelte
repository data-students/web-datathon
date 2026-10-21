<script lang="ts">
	/**
	 * Data Missions' staff screens exist only on a deployment that has switched
	 * the game on (see MISSIONS_MODE in lib/config/site.ts). Otherwise nothing
	 * below mounts — no camera, no request — and the address goes to the staff
	 * overview. The admin guard above this still decides who gets this far.
	 */
	import { goto } from '$app/navigation';
	import { MISSIONS_ENABLED } from '$lib/config/site';

	let { children } = $props();

	$effect(() => {
		if (!MISSIONS_ENABLED) goto('/admin/dashboard', { replaceState: true });
	});
</script>

{#if MISSIONS_ENABLED}
	{@render children()}
{/if}
