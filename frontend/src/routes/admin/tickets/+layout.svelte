<script lang="ts">
	/**
	 * Turns' staff screens, each behind its own part's switch
	 * (lib/config/site.ts): the VR screens need VR turns, the presentations'
	 * need the presentations, and the log either. An address for a part that is
	 * off goes to the part that is on, or to the staff overview, and nothing
	 * below mounts. The admin guard above this still decides who gets this far —
	 * except that these screens see the same participant data as dashboard and
	 * review, so volunteers are turned back here too, same as (staff).
	 */
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { PITCH_ENABLED, VR_ENABLED } from '$lib/config/site';
	import { createGuard } from '$lib/guards.svelte';
	import { isAdmin } from '$lib/stores/auth';

	let { children } = $props();

	const guard = createGuard({
		allowed: () => $isAdmin,
		redirectTo: '/admin/missions'
	});

	const route = $derived(page.route.id ?? '');
	const on = $derived(
		route.startsWith('/admin/tickets/pitch')
			? PITCH_ENABLED
			: route === '/admin/tickets/log'
				? VR_ENABLED || PITCH_ENABLED
				: VR_ENABLED
	);

	$effect(() => {
		if (on) return;
		const elsewhere = PITCH_ENABLED
			? '/admin/tickets/pitch'
			: VR_ENABLED
				? '/admin/tickets'
				: '/admin/dashboard';
		goto(elsewhere, { replaceState: true });
	});
</script>

{#if guard.ready && on}
	{@render children()}
{/if}
