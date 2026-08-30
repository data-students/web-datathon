<script lang="ts">
    import { onMount } from 'svelte';
    import { goto } from '$app/navigation';
    import { isVerified } from '$lib/stores/auth';

    let { children } = $props();

    onMount(async () => {
        if (!$isVerified) goto('/profile');
    });
</script>

{@render children()}