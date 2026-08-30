<script lang="ts">
    import { onMount } from 'svelte';
    import { goto } from '$app/navigation';
    import { pb, refreshAuth } from '$lib/utils/pocketbase';
    import { isAdmin } from '$lib/stores/auth';

    let { children } = $props();
    
    onMount(async () => {
        if (!$isAdmin) {
            goto('/admin-login');
            return;
        }

        try {
            await refreshAuth();
        } catch {
            pb.authStore.clear();
            goto('/admin-login');
        }
    });
</script>

{@render children()}