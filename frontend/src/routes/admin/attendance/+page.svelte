<script lang="ts">
    import { onMount, onDestroy } from 'svelte';
    import jsQR from 'jsqr';
    import { pb } from '$lib/utils/pocketbase';

    let video: HTMLVideoElement;
    let canvas: HTMLCanvasElement;
    let ctx: CanvasRenderingContext2D | null;
    let message = $state('');
    let scanning = $state(true);
    let stream: MediaStream | null = null;

    onMount(async () => {
        try {
            stream = await navigator.mediaDevices.getUserMedia({ 
                video: { facingMode: 'environment' } 
            });
            video.srcObject = stream;
            await video.play();
            ctx = canvas.getContext('2d');
            requestAnimationFrame(scan);
        } catch (err: any) {
            message = 'Camera error';
            console.error(err);
        }
    });

    onDestroy(() => {
        stream?.getTracks().forEach(track => track.stop());
    });

    function scan() {
        if (!scanning || !ctx) return;

        if (video.readyState === video.HAVE_ENOUGH_DATA) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imageData.data, imageData.width, imageData.height);

            if (code) {
                scanning = false;
                confirmAttendance(code.data);
                return;
            }
        }

        requestAnimationFrame(scan);
    }

    async function confirmAttendance(token: string) {
        try {
            // Validate token is not empty
            if (!token || token.trim() === '') {
                message = 'Empty QR code';
                console.error('Empty token received');
                setTimeout(() => {
                    message = '';
                    scanning = true;
                    requestAnimationFrame(scan);
                }, 1500);
                return;
            }

            console.log('Scanned token:', token);
            const data = await pb.send(`/api/attendance/confirm/${encodeURIComponent(token)}`, { method: 'POST' });
            message = data.status === 'confirmed' ? 'Confirmed' : 'Already confirmed';
        } catch (err) {
            message = 'Invalid QR code';
            console.error(err);
        }
        setTimeout(() => {
            message = '';
            scanning = true;
            requestAnimationFrame(scan);
        }, 1500);
    }
</script>

<div class="flex flex-col items-center justify-center min-h-screen">
    <video bind:this={video} class="hidden"></video>
    <canvas bind:this={canvas} width={400} height={400}></canvas>
    {#if message}
        <p class="mt-4">{message}</p>
    {/if}
</div>