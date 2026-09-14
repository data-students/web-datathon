<script lang="ts">
	import { page } from '$app/state';
	import { pb } from '$lib/utils/pocketbase';
	import type { ChallengesResponse } from '$lib/utils/pocketbase-types';

	let challenge = $state<ChallengesResponse | null>(null);
	let readmeHtml = $state('');
	let loading = $state(true);
	let error = $state('');

	$effect(() => {
		async function load() {
			loading = true;
			error = '';
			challenge = null;

			// `params.id` is optional in SvelteKit's types even on a route that
			// declares it; this route cannot render without one.
			const id = page.params.id;
			if (!id) {
				error = 'Challenge not found.';
				loading = false;
				return;
			}

			try {
				const data = await pb.collection('challenges').getOne<ChallengesResponse>(id);
				challenge = data;

				const match = data.link?.match(/github\.com\/([^/]+\/[^/?#]+)/);
				if (!match) {
					error = 'No valid GitHub link for this challenge.';
					return;
				}

				const repo = match[1].replace(/\.git$/, '');
				const res = await fetch(`https://api.github.com/repos/${repo}/readme`, {
					headers: { Accept: 'application/vnd.github.html+json' }
				});

				readmeHtml = res.ok
					? await res.text()
					: `Could not load README (GitHub API: ${res.status})`;
			} catch (e) {
				error = e instanceof Error ? e.message : 'Failed to load challenge';
			} finally {
				loading = false;
			}
		}

		load();
	});
</script>

<div>
	<a href="/challenges">← Back to Challenges</a>

	{#if loading}
		<p>Loading...</p>
	{:else if error}
		<p style="color: red">{error}</p>
	{:else if challenge}
		<h1>{challenge.name || 'Challenge'}</h1>
		{@html readmeHtml}
	{/if}
</div>
