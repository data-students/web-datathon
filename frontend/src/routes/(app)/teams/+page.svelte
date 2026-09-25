<script lang="ts">
	/**
	 * The team screen: the team panel in the portal's frame.
	 *
	 * Open to everyone with an account. Teams form alongside the application —
	 * the registration form has the same panel as a step — so there is no stage
	 * to wait for; the server refuses founding and joining only to somebody who
	 * has been turned down (`canTeamUp`), who still comes here to see and leave
	 * the team they had.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { participant } from '$lib/stores/participant.svelte';
	import PortalShell from '$lib/components/portal/PortalShell.svelte';
	import TeamPanel from '$lib/components/portal/TeamPanel.svelte';

	const tm = $derived(locale.t.portal.team);

	/** The panel's cards, anchored from the sidebar. */
	const sections = $derived([
		{ id: 'estat', label: tm.status.title },
		{ id: 'crear', label: tm.create.title },
		{ id: 'unir', label: tm.join.title },
		{ id: 'solitari', label: tm.solo.title }
	]);
</script>

<svelte:head><title>{tm.title} | Datathon FME</title></svelte:head>

<PortalShell title={tm.title} name={participant.fullName} {sections}>
	<TeamPanel />
</PortalShell>
