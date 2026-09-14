<script lang="ts">
	import '../app.css';
	import favicon from '$lib/assets/favicon.png';
	import ErrorState from '$lib/components/ErrorState.svelte';

	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" type="image/png" href={favicon} />
</svelte:head>

<!-- An exception while rendering aborts the whole flush and leaves a blank or
     half-drawn page with nothing to say why. The boundary turns that into a
     message and a way to try again. -->
<svelte:boundary>
	{@render children()}

	{#snippet failed(_error, reset)}
		<ErrorState status={500} retry={reset} />
	{/snippet}
</svelte:boundary>
