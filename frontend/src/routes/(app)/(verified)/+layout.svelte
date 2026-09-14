<script lang="ts">
	/**
	 * Screens that only make sense once staff have approved the application:
	 * teams, challenges and the entry QR.
	 *
	 * Somebody who has not been verified is sent to the verification screen,
	 * which tells them where they actually stand — the profile form would not.
	 */
	import { createGuard } from '$lib/guards.svelte';
	import { isVerified } from '$lib/stores/auth';

	let { children } = $props();

	const guard = createGuard({ allowed: () => $isVerified, redirectTo: '/verification' });
</script>

{#if guard.ready}
	{@render children()}
{/if}
