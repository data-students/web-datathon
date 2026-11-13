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
	import { PITCH_ENABLED } from '$lib/config/site';
	import { UsersStatusOptions } from '$lib/utils/pocketbase-types';

	const t = $derived(locale.t);
	const tm = $derived(t.portal.team);

	/**
	 * Only a team with a place presents. The screen is open to every account
	 * now, so the card keeps the verified check it used to get from the route.
	 */
	const pitchCard = $derived(
		participant.status === UsersStatusOptions.VERIFIED && PITCH_ENABLED && !!participant.team
	);

	/** The panel's cards, anchored from the sidebar. */
	const sections = $derived([
		{ id: 'estat', label: tm.status.title },
		{ id: 'crear', label: tm.create.title },
		{ id: 'unir', label: tm.join.title },
		{ id: 'solitari', label: tm.solo.title },
		...(pitchCard
			? [
					{ id: 'challenge', label: t.portal.tickets.pitch.challenge.heading },
					{ id: 'presentacio', label: t.portal.tickets.pitch.title }
				]
			: [])
	]);
</script>

<svelte:head><title>{tm.title} | Datathon FME</title></svelte:head>

<PortalShell title={tm.title} name={participant.fullName} {sections}>
	<TeamPanel />

	<!-- The weekend's two remaining steps, once Turns is switched on: the
	     challenge (Saturday morning) and the presentation (Sunday), as two
	     cards rather than one so a team does not read picking the challenge as
	     part of filling in the presentation ticket. Last, as the closing act of
	     the weekend; the section list reaches both. -->
	{#if pitchCard}
		<PitchTurn challengeId="challenge" id="presentacio" />
	{/if}
</PortalShell>
