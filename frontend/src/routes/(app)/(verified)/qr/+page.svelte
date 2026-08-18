<script lang="ts">
    import { onMount } from 'svelte';
    import { pb } from '$lib/utils/pocketbase';

    let qrUrl = $state('');
    let error = $state('');

    onMount(async () => {
        try {
            const data = await pb.send('/api/attendance/qr-token', {});
            qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${data.token}`;
        } catch (err) {
            error = 'Failed to generate QR code';
            console.error(err);
        }
    });
</script>

<div class="flex flex-col items-center justify-center min-h-screen">
    {#if error}
        <p class="text-red-500">{error}</p>
    {:else if qrUrl}
        <img src={qrUrl} alt="QR code" />
    {:else}
        <p>Loading...</p>
    {/if}
</div>