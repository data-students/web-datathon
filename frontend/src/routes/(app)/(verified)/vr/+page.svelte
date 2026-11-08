<script lang="ts">
	/**
	 * The VR turn on a page of its own, for a deployment with VR turns on and the
	 * missions game off. With the game on, the turn lives in the `vr` mission
	 * (MissionDetail) and this address goes there, so there is one way in.
	 */
	import { goto } from '$app/navigation';
	import { locale } from '$lib/i18n/index.svelte';
	import { MISSIONS_ENABLED, VR_ENABLED } from '$lib/config/site';
	import { participant } from '$lib/stores/participant.svelte';
	import PortalShell from '$lib/components/portal/PortalShell.svelte';
	import Card from '$lib/components/portal/Card.svelte';
	import VrTicket from '$lib/components/tickets/VrTicket.svelte';

	const t = $derived(locale.t);
	const ownPage = VR_ENABLED && !MISSIONS_ENABLED;

	$effect(() => {
		if (!ownPage) goto(VR_ENABLED ? '/data-missions' : '/dashboard', { replaceState: true });
	});
</script>

{#if ownPage}
	<PortalShell title={t.portal.nav.vr} name={participant.fullName}>
		<Card title={t.portal.missions.items.vr.name}>
			<VrTicket />
		</Card>
	</PortalShell>
{/if}
