<script lang="ts">
    import { onMount } from 'svelte';
    import { goto } from '$app/navigation';
    import { pb, refreshAuth } from '$lib/utils/pocketbase';
    import { isLoggedIn } from '$lib/stores/auth';

    let { children } = $props();

    onMount(async () => {
        if (!$isLoggedIn) {
            goto('/login');
            return;
        }

        try {
            await refreshAuth();
        } catch {
            pb.authStore.clear();
            goto('/login');
        }
    });
</script>

{@render children()}