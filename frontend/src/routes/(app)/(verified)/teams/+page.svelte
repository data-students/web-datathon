<script lang="ts">
	import { pb } from '$lib/utils/pocketbase';
	import { user } from '$lib/stores/auth';

	interface Team {
		id: string;
		name: string;
		code: string;
		leader: string;
		team_members: string[];
	}

	let team = $state<Team | null>(null);
	let loading = $state(false);
	let error = $state('');
	let success = $state('');

	let isLeader = $derived(team?.leader === $user?.id);
	let memberCount = $derived((team?.team_members?.length || 0) + 1);
	let isFull = $derived(memberCount >= 4);

	async function loadTeam() {
		if (!$user) return;
		
		loading = true;
		error = '';
		try {
			const teams = await pb.collection('teams').getFullList<Team>({
				filter: `leader = "${$user.id}" || team_members ~ "${$user.id}"`
			});
			team = teams[0] || null;
		} catch (e) {
			error = e instanceof Error ? e.message : 'Failed to load team';
		} finally {
			loading = false;
		}
	}

	async function createTeam(e: SubmitEvent) {
		e.preventDefault();
		const form = e.target as HTMLFormElement;
		const name = new FormData(form).get('name') as string;
		
		loading = true;
		error = '';
		success = '';
		try {
			await pb.collection('teams').create({ name, leader: $user!.id });
			await loadTeam();
			success = 'Team created!';
			form.reset();
		} catch (e) {
			error = e instanceof Error ? e.message : 'Failed to create team';
		} finally {
			loading = false;
		}
	}

	async function joinTeam(e: SubmitEvent) {
		e.preventDefault();
		const form = e.target as HTMLFormElement;
		const code = (new FormData(form).get('code') as string).trim();
		
		if (!code) {
			error = 'Please enter a team code';
			return;
		}
		
		loading = true;
		error = '';
		success = '';
		try {
			const teams = await pb.collection('teams').getFullList<Team>({
				filter: `code = "${code}"`
			});
			
			if (!teams[0]) {
				error = 'Team not found';
				return;
			}
			
			const targetTeam = teams[0];
			const members = targetTeam.team_members || [];
			
			if (members.length >= 3) {
				error = 'Team is full';
				return;
			}
			
			if (members.includes($user!.id)) {
				error = 'Already in this team';
				return;
			}
			
			await pb.collection('teams').update(targetTeam.id, {
				team_members: [...members, $user!.id]
			});
			await loadTeam();
			success = 'Joined team!';
			form.reset();
		} catch (e) {
			error = e instanceof Error ? e.message : 'Failed to join team';
		} finally {
			loading = false;
		}
	}

	async function leaveTeam() {
		if (!team || !confirm(`${isLeader ? 'Delete' : 'Leave'} team?`)) return;
		
		loading = true;
		error = '';
		try {
			if (isLeader) {
				await pb.collection('teams').delete(team.id);
			} else {
				await pb.collection('teams').update(team.id, {
					team_members: team.team_members.filter(id => id !== $user!.id)
				});
			}
			team = null;
			success = isLeader ? 'Team deleted' : 'Left team';
		} catch (e) {
			error = e instanceof Error ? e.message : 'Operation failed';
		} finally {
			loading = false;
		}
	}

	async function copyCode() {
		try {
			await navigator.clipboard.writeText(team!.code);
			success = 'Code copied!';
			setTimeout(() => success = '', 2000);
		} catch {
			error = 'Failed to copy';
		}
	}

	$effect(() => {
		loadTeam();
	});
</script>

<div>
	<h1>Teams</h1>
	
	{#if error}<p style="color: red">{error}</p>{/if}
	{#if success}<p style="color: green">{success}</p>{/if}
	
	{#if loading}
		<p>Loading...</p>
	{:else if team}
		<div>
			<h2>{team.name}</h2>
			<p>Code: <strong>{team.code}</strong> <button onclick={copyCode}>Copy</button></p>
			<p>Members: {memberCount}/4 {isFull ? '(Full)' : ''}</p>
			<button onclick={leaveTeam} disabled={loading}>
				{isLeader ? 'Delete Team' : 'Leave Team'}
			</button>
		</div>
	{:else}
		<form onsubmit={createTeam}>
			<input name="name" placeholder="Team name" required />
			<button type="submit" disabled={loading}>Create Team</button>
		</form>
		
		<form onsubmit={joinTeam}>
			<input name="code" placeholder="Team code" required />
			<button type="submit" disabled={loading}>Join Team</button>
		</form>
	{/if}
</div>