<script lang="ts">
	/**
	 * Who an applicant came with, as one row under their name: each teammate
	 * with where they stand and how the votes on them went, and a warning when
	 * the team does not all point the same way.
	 *
	 * Pressing a teammate opens them in the same frame (the keys 1–4 do the
	 * same), so weighing a group never means leaving the person on screen for a
	 * list somewhere else.
	 */
	import { admin } from '$lib/content/admin';
	import { MAX_TEAM_SIZE } from '$lib/config/teams';
	import { nameOf, teamDiscord, teammatesOf, standingOf, type Person } from '$lib/config/review';
	import { UsersStatusOptions, ProfilesParticipationOptions } from '$lib/utils/pocketbase-types';
	import Icon from '$lib/components/landing/Icon.svelte';
	import StatusMark from './StatusMark.svelte';
	import VoteTally from './VoteTally.svelte';
	import TeamWarning from './TeamWarning.svelte';

	let {
		person,
		byId,
		onopen
	}: {
		person: Person;
		byId: Map<string, Person>;
		onopen: (userId: string) => void;
	} = $props();

	const mates = $derived(person.team ? teammatesOf(person.team, byId) : []);
	const discord = $derived(teamDiscord(person, byId));
	const first = (mate: Person) => nameOf(mate).split(/[\s@]/)[0];
</script>

<div class="flex flex-wrap items-center gap-x-2 gap-y-2 text-[0.8125rem]">
	{#if person.team}
		<span class="mr-1 inline-flex items-center gap-1.5 text-ink-muted">
			<Icon name="users" size="0.95rem" />
			<span class="font-medium text-ink">{person.team.name}</span>
			<span class="tabular-nums">{admin.team.places(mates.length, MAX_TEAM_SIZE)}</span>
		</span>
		{#each mates as mate, index (mate.user.id)}
			{@const here = mate.user.id === person.user.id}
			<button
				type="button"
				onclick={() => onopen(mate.user.id)}
				aria-current={here ? 'true' : undefined}
				title={nameOf(mate)}
				class="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface-raised py-[3px] pr-2 pl-1 transition-colors duration-150 hover:border-ink/25 aria-[current]:border-ink aria-[current]:shadow-[inset_0_0_0_1px_var(--color-ink)]"
			>
				<StatusMark status={standingOf(mate)} />
				<span>{first(mate)}</span>
				{#if mate.team?.leader === mate.user.id}
					<span class="text-ink-muted">· {admin.team.leader}</span>
				{/if}
				{#if mate.user.status === UsersStatusOptions.DRAFT}
					<span class="text-ink-muted">{admin.team.noForm}</span>
				{:else}
					<VoteTally votes={mate.votes} />
				{/if}
				<kbd
					class="rounded border border-current px-1 font-mono text-[0.625rem] leading-[1.4] text-ink-muted"
					>{index + 1}</kbd
				>
			</button>
		{/each}
		<TeamWarning {discord} />
	{:else}
		<span class="inline-flex items-center gap-1.5 text-ink-muted">
			<Icon name="users" size="0.95rem" />
			{person.profile?.participation === ProfilesParticipationOptions.SOLO
				? admin.team.solo
				: admin.team.undecided}
		</span>
	{/if}
</div>
