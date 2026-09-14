<script lang="ts">
	import { pb } from '$lib/utils/pocketbase';
	import type { ChallengesResponse } from '$lib/utils/pocketbase-types';

	let challenges = $state<ChallengesResponse[]>([]);
	let loading = $state(true);
	let error = $state('');

	$effect(() => {
		pb.collection('challenges')
			.getFullList<ChallengesResponse>({ sort: 'name' })
			.then((data) => (challenges = data))
			.catch((e) => (error = e instanceof Error ? e.message : 'Failed to load challenges'))
			.finally(() => (loading = false));
	});
</script>

<div>
	<h1>Challenges</h1>

	{#if loading}
		<p>Loading...</p>
	{:else if error}
		<p style="color: red">{error}</p>
	{:else if challenges.length === 0}
		<p>No challenges available yet.</p>
	{:else}
		<ul>
			{#each challenges as challenge}
				<li>
					<a href="/challenges/{challenge.id}">
						<strong>{challenge.name || 'Unnamed Challenge'}</strong>
						{#if challenge.description}
							<span> — {challenge.description}</span>
						{/if}
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</div>
