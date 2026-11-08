<script lang="ts">
	/**
	 * Data Missions' staff screens exist only on a deployment that has switched
	 * the game on (lib/config/site.ts). The one exception is the scanner set to
	 * the VR, which is the VR door and so also exists with only VR turns on.
	 * Otherwise nothing below mounts — no camera, no request — and the address
	 * goes to the staff overview. The admin guard above this still decides who
	 * gets this far.
	 */
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { MISSIONS_ENABLED, VR_ENABLED } from '$lib/config/site';

	let { children } = $props();

	const vrDoor = $derived(
		VR_ENABLED &&
			page.route.id === '/admin/missions/scan' &&
			page.url.searchParams.get('mission') === 'vr'
	);
	const on = $derived(MISSIONS_ENABLED || vrDoor);

	$effect(() => {
		if (!on) goto('/admin/dashboard', { replaceState: true });
	});
</script>

{#if on}
	{@render children()}
{/if}
