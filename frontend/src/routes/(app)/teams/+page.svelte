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
	import PitchTurn from '$lib/components/tickets/PitchTurn.svelte';
	import { TICKETS_ENABLED, TICKETS_MODE } from '$lib/config/site';
	import { UsersStatusOptions } from '$lib/utils/pocketbase-types';

	const t = $derived(locale.t);
	const tm = $derived(t.portal.team);

	/**
	 * Only a team with a place presents. The screen is open to every account
	 * now, so the card keeps the verified check it used to get from the route.
	 * Rehearsing on invented data, the mock brings its own team, so the card
	 * shows whatever the account's real team situation is.
	 */
	const pitchCard = $derived(
		participant.status === UsersStatusOptions.VERIFIED &&
			(TICKETS_MODE === 'mock' || (TICKETS_ENABLED && !!participant.team))
	);

	/** The panel's cards, anchored from the sidebar. */
	const sections = $derived([
		{ id: 'estat', label: tm.status.title },
		{ id: 'crear', label: tm.create.title },
		{ id: 'unir', label: tm.join.title },
		{ id: 'solitari', label: tm.solo.title },
		...(pitchCard ? [{ id: 'presentacio', label: t.portal.tickets.pitch.title }] : [])
	]);
</script>

<svelte:head><title>{tm.title} | Datathon FME</title></svelte:head>

<PortalShell title={tm.title} name={participant.fullName} {sections}>
	<TeamPanel />

	<!-- The final presentation, for a team, once Turns is switched on. Last,
	     as the closing act of the weekend; the section list reaches it. -->
	{#if pitchCard}
		<PitchTurn id="presentacio" />
	{/if}
</PortalShell>
