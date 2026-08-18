<script lang="ts">
    import { pb } from '$lib/utils/pocketbase';
    import { onMount } from 'svelte';
    import { goto } from '$app/navigation';
    import { isLoggedIn } from '$lib/stores/auth';
    import type { AuthProviderInfo } from 'pocketbase';

    if ($isLoggedIn) goto('/dashboard');

    let authMethods = $state<AuthProviderInfo[]>([]);
    let loading = $state(true);

    onMount(async () => {
        try {
            const methods = await pb.collection('users').listAuthMethods();
            authMethods = methods.oauth2.providers;
        } catch (err) {
            console.error('Failed to load auth methods:', err);
        } finally {
            loading = false;
        }
    });

    async function startLogin(provider: string) {
        try {
            await pb.collection('users').authWithOAuth2({ provider });
            goto('/dashboard');
        } catch (err) {
            console.error('Login failed:', err);
        }
    }
</script>

<div class="container">
    <h1>Login</h1>

    {#if loading}
        <p>Loading login options...</p>
    {:else if authMethods.length > 0}
        <div class="auth-providers">
            {#each authMethods as provider (provider.name)}
                <button onclick={() => startLogin(provider.name)}>
                    Login with {provider.displayName}
                </button>
            {/each}
        </div>
    {:else}
        <p>No OAuth providers configured.</p>
    {/if}
</div>

<style>
    .container {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 50vh;
        gap: 2rem;
    }

    .auth-providers {
        display: flex;
        flex-direction: column;
        gap: 1rem;
    }

    button {
        padding: 0.75rem 1.5rem;
        font-size: 1.1rem;
        cursor: pointer;
    }
</style>