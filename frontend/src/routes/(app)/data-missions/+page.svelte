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
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { participant } from '$lib/stores/participant.svelte';
	import { UsersStatusOptions } from '$lib/utils/pocketbase-types';
	import PortalShell from '$lib/components/portal/PortalShell.svelte';
	import Card from '$lib/components/portal/Card.svelte';
	import Pill from '$lib/components/landing/Pill.svelte';
	import MissionsLocked from '$lib/components/missions/MissionsLocked.svelte';

	const t = $derived(locale.t);
	const m = $derived(t.portal.missions);

	const verified = $derived(participant.status === UsersStatusOptions.VERIFIED);
</script>

<svelte:head><title>{m.title} | Datathon FME</title></svelte:head>

<PortalShell title={m.title} name={participant.fullName}>
	{#if verified}
		<Card title={m.soon.title}>
			<p class="measure text-slate">{m.soon.body}</p>
			<div class="mt-6">
				<Pill href="/qr" variant="dark">{t.portal.actions.goToQr}</Pill>
			</div>
		</Card>
	{:else}
		<MissionsLocked status={participant.status} />
	{/if}
</PortalShell>
