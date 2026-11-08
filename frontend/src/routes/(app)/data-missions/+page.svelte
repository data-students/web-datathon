<script lang="ts">
	/**
	 * Data Missions, the weekend's activity game.
	 *
	 * It sits in (app) rather than (app)/(verified) on purpose. That group sends
	 * anybody unverified back to the dashboard, which would make the page vanish
	 * for exactly the people the nav is telling it exists. Here the (app) guard
	 * still turns away anyone signed out, and the page itself decides what a
	 * signed-in visitor sees: the game only with a confirmed place, a locked
	 * panel otherwise. Nothing of the game is rendered or fetched for the rest.
	 *
	 * On a deployment that has not switched the game on, the page does not exist
	 * as far as anybody can tell: it renders nothing and goes to the dashboard.
	 */
	import { goto } from '$app/navigation';
	import { MISSIONS_ENABLED } from '$lib/config/site';
	import { locale } from '$lib/i18n/index.svelte';
	import { participant } from '$lib/stores/participant.svelte';
	import { UsersStatusOptions } from '$lib/utils/pocketbase-types';
	import PortalShell from '$lib/components/portal/PortalShell.svelte';
	import MissionsGame from '$lib/components/missions/MissionsGame.svelte';
	import MissionsLocked from '$lib/components/missions/MissionsLocked.svelte';

	$effect(() => {
		if (!MISSIONS_ENABLED) goto('/dashboard', { replaceState: true });
	});

	const m = $derived(locale.t.portal.missions);

	const verified = $derived(participant.status === UsersStatusOptions.VERIFIED);
</script>

<svelte:head>
	{#if MISSIONS_ENABLED}<title>{m.title} | Datathon FME</title>{/if}
</svelte:head>

{#if MISSIONS_ENABLED}
	<PortalShell title={m.title} name={participant.fullName}>
		{#if verified}
			<MissionsGame />
		{:else}
			<MissionsLocked status={participant.status} />
		{/if}
	</PortalShell>
{/if}
