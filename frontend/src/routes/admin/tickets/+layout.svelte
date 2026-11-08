<script lang="ts">
	/**
	 * Turns' staff screens exist only on a deployment that has switched tickets
	 * on (see TICKETS_MODE in lib/config/site.ts). Otherwise nothing below
	 * mounts — no request, no invented data — and the address goes to the staff
	 * overview. The admin guard above this still decides who gets this far.
	 */
	import { goto } from '$app/navigation';
	import { TICKETS_ENABLED } from '$lib/config/site';

	let { children } = $props();

	$effect(() => {
		if (!TICKETS_ENABLED) goto('/admin/dashboard', { replaceState: true });
	});
</script>

{#if TICKETS_ENABLED}
	{@render children()}
{/if}
