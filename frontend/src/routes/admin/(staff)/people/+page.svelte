<script lang="ts">
	/**
	 * Everybody and every team, for looking things up.
	 *
	 * A person opens beside the list, and both lists stay mounted when the other
	 * is on screen, so going back to where you were is never a task. Which list
	 * and who is open live in the URL (`?tab=teams&id=…`): the browser's Back
	 * closes the record, and a record can be sent to somebody as a link.
	 *
	 * Deciding happens on the review screen. This one only reads, apart from what a
	 * lookup can end in: admitting somebody off the waitlist, recording a
	 * withdrawal and deleting a team.
	 */
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { admin } from '$lib/content/admin';
	import type { Person } from '$lib/config/review';
	import { loadPeople } from '$lib/review';
	import { pb } from '$lib/utils/pocketbase';
	import type { TeamsResponse } from '$lib/utils/pocketbase-types';
	import AdminShell from '$lib/components/admin/AdminShell.svelte';
	import PersonPanel from '$lib/components/admin/PersonPanel.svelte';
	import Register from '$lib/components/admin/Register.svelte';
	import TeamsTable from '$lib/components/admin/TeamsTable.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	type Tab = 'everyone' | 'teams';
	const TABS: Tab[] = ['everyone', 'teams'];

	let people = $state<Person[]>([]);
	let teams = $state<TeamsResponse[]>([]);
	let challengeName = $state<Map<string, string>>(new Map());
	let sideChallengeByTeam = $state<Map<string, string[]>>(new Map());
	let evaluationNameByTeam = $state<Map<string, string>>(new Map());
	let repoUrlByTeam = $state<Map<string, string>>(new Map());
	let registeredTeamIds = $state<Set<string>>(new Set());
	let loaded = $state(false);
	let refreshing = $state(false);
	let error = $state('');
	let busyTeamId = $state('');
	let register = $state<Register | null>(null);
	let teamsTable = $state<TeamsTable | null>(null);

	const tab = $derived<Tab>(page.url.searchParams.get('tab') === 'teams' ? 'teams' : 'everyone');
	const openId = $derived(page.url.searchParams.get('id'));
	const byId = $derived(new Map(people.map((person) => [person.user.id, person])));
	const current = $derived(openId ? (byId.get(openId) ?? null) : null);

	async function load() {
		refreshing = true;
		error = '';
		try {
			({
				people,
				teams,
				challengeName,
				sideChallengeByTeam,
				evaluationNameByTeam,
				repoUrlByTeam,
				registeredTeamIds
			} = await loadPeople());
			loaded = true;
		} catch (e) {
			error = e instanceof Error ? e.message : admin.register.failed;
		} finally {
			refreshing = false;
		}
	}

	$effect(() => {
		load();
	});

	function navigate(change: { tab?: Tab; id?: string | null }, replaceState: boolean) {
		const url = new URL(page.url);
		if (change.tab) {
			if (change.tab === 'everyone') url.searchParams.delete('tab');
			else url.searchParams.set('tab', change.tab);
		}
		if (change.id === null) url.searchParams.delete('id');
		else if (change.id) url.searchParams.set('id', change.id);
		goto(url, { replaceState, noScroll: true, keepFocus: true });
	}

	/** Whether closing can step back through history to the list it came from. */
	let cameFromList = false;

	/** Opening from the list is a step Back undoes; moving between people is not. */
	function open(id: string) {
		if (!openId) cameFromList = true;
		navigate({ id }, !!openId);
	}

	function close() {
		if (cameFromList) {
			cameFromList = false;
			history.back();
		} else navigate({ id: null }, true);
	}

	const order = $derived((tab === 'teams' ? teamsTable?.order() : register?.order()) ?? []);
	const at = $derived(openId ? order.indexOf(openId) : -1);

	function move(by: number) {
		const next = order[at + by];
		if (next) navigate({ id: next }, true);
	}

	const update = (updated: Person) => {
		people = people.map((person) => (person.user.id === updated.user.id ? updated : person));
	};

	async function removeTeam(team: TeamsResponse) {
		const t = admin.register.teams;
		if (!confirm(t.confirmDelete.replace('{name}', team.name || '-'))) return;
		busyTeamId = team.id;
		error = '';
		try {
			await pb.collection('teams').delete(team.id);
			teams = teams.filter((candidate) => candidate.id !== team.id);
			people = people.map((person) =>
				person.team?.id === team.id ? { ...person, team: null } : person
			);
		} catch (e) {
			error = e instanceof Error ? e.message : t.deleteFailed;
		} finally {
			busyTeamId = '';
		}
	}

	const counts = $derived({ everyone: people.length, teams: teams.length });
</script>

<AdminShell title={admin.people.title}>
	{#snippet actions()}
		<button
			type="button"
			onclick={load}
			disabled={refreshing}
			class="rounded-md border border-border-subtle px-3 py-1.5 text-[0.875rem] transition-colors duration-150 hover:border-ink/25 hover:bg-surface disabled:opacity-50"
		>
			{admin.queue.refresh}
		</button>
	{/snippet}

	<div
		role="tablist"
		aria-label={admin.people.title}
		class="-mt-2 mb-5 flex gap-0.5 overflow-x-auto border-b border-border-subtle"
	>
		{#each TABS as key (key)}
			<button
				type="button"
				role="tab"
				aria-selected={tab === key}
				onclick={() => navigate({ tab: key, id: null }, false)}
				class="-mb-px border-b-2 border-transparent px-3 pt-2 pb-2.5 text-[0.875rem] whitespace-nowrap text-ink-muted transition-colors duration-150 hover:text-ink aria-selected:border-ink aria-selected:text-ink"
			>
				{admin.people.views[key]}
				{#if loaded}
					<span
						class="ml-1.5 rounded-full px-1.5 py-px text-[0.75rem] tabular-nums {tab === key
							? 'bg-ink text-white'
							: 'bg-paper-sunk text-ink-muted'}">{counts[key]}</span
					>
				{/if}
			</button>
		{/each}
	</div>

	{#if error}
		<p
			class="mb-5 flex flex-wrap items-center gap-3 rounded-md border border-danger/30 bg-danger/5 px-4 py-3 text-[0.875rem] text-danger"
			role="alert"
		>
			<Icon name="alert" size="1.1rem" />
			{error}
			<button type="button" onclick={load} class="underline underline-offset-2">
				{admin.queue.retry}
			</button>
		</p>
	{/if}

	{#if !loaded && !error}
		<div class="flex flex-col gap-3" aria-busy="true">
			<span class="sr-only">{admin.register.loading}</span>
			<div class="h-8 w-2/3 animate-pulse rounded bg-paper-sunk"></div>
			<div class="h-8 w-1/2 animate-pulse rounded bg-paper-sunk"></div>
			<div class="h-80 animate-pulse rounded-[10px] bg-paper-sunk"></div>
		</div>
	{:else if loaded}
		<!-- Both stay mounted, so each keeps its filters, sort and search. A refresh
		     holds the rows on screen, slightly dimmed, until the new ones arrive. -->
		<div class="transition-opacity duration-150 {refreshing ? 'opacity-60' : ''}">
			<div hidden={tab !== 'everyone'}>
				<Register bind:this={register} {people} currentId={openId} onopen={open} />
			</div>
			<div hidden={tab !== 'teams'}>
				<TeamsTable
					bind:this={teamsTable}
					{teams}
					{byId}
					{challengeName}
					{sideChallengeByTeam}
					{evaluationNameByTeam}
					{repoUrlByTeam}
					{registeredTeamIds}
					currentId={openId}
					busyId={busyTeamId}
					onopen={open}
					ondelete={removeTeam}
				/>
			</div>
		</div>
	{/if}
</AdminShell>

<PersonPanel
	person={current}
	{byId}
	position={at >= 0 ? { at: at + 1, total: order.length } : null}
	onclose={close}
	onopen={open}
	onmove={move}
	onupdate={update}
	onwithdrawn={load}
/>
