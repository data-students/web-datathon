<script lang="ts">
	import { page } from '$app/state';
	import ErrorState from '$lib/components/ErrorState.svelte';

	// A missing page stays missing on reload; anything else might not.
	const retry = $derived(page.status === 404 ? undefined : () => location.reload());
</script>

<ErrorState status={page.status} {retry} />
