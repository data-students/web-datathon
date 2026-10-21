<script lang="ts">
	/**
	 * A full-frame camera that reads QR codes inside an aiming bracket.
	 *
	 * The camera half of `routes/admin/attendance/+page.svelte`, lifted out for
	 * the Data Missions scanner. The door keeps its own copy for now: it is the
	 * live check-in and is not changed by this feature. Moving it onto this
	 * component is a separate, separately tested change.
	 *
	 * The parent owns what a code means. On a read this calls `ondecode` and
	 * stops; the parent sets `paused` while it shows the result and clears it to
	 * scan the next one.
	 */
	import type { Snippet } from 'svelte';
	import { onDestroy, onMount } from 'svelte';
	import jsQR from 'jsqr';
	import { admin } from '$lib/content/admin';
	import Icon from '$lib/components/landing/Icon.svelte';

	let {
		paused,
		aim,
		ondecode,
		children
	}: {
		paused: boolean;
		aim: string;
		ondecode: (data: string) => void;
		/** Overlays drawn above the camera, such as a tally. */
		children?: Snippet;
	} = $props();

	/** Sampling side, in pixels. Bigger costs battery and finds nothing extra. */
	const SAMPLE = 480;

	type Phase = 'starting' | 'scanning' | 'denied' | 'missing';

	let video: HTMLVideoElement;
	let phase = $state<Phase>('starting');
	let stream: MediaStream | null = null;
	let frame = 0;
	const surface = document.createElement('canvas');

	/** Only what sits inside the bracket is read: it is what the operator aimed. */
	function read() {
		if (paused || phase !== 'scanning') return;

		if (video.readyState === video.HAVE_ENOUGH_DATA) {
			const side = Math.min(video.videoWidth, video.videoHeight);
			const context = surface.getContext('2d', { willReadFrequently: true });
			if (context) {
				surface.width = SAMPLE;
				surface.height = SAMPLE;
				context.drawImage(
					video,
					(video.videoWidth - side) / 2,
					(video.videoHeight - side) / 2,
					side,
					side,
					0,
					0,
					SAMPLE,
					SAMPLE
				);
				const image = context.getImageData(0, 0, SAMPLE, SAMPLE);
				const code = jsQR(image.data, image.width, image.height);
				if (code?.data) {
					ondecode(code.data);
					return;
				}
			}
		}

		frame = requestAnimationFrame(read);
	}

	// Resumes whenever the parent lets go of the result.
	$effect(() => {
		if (paused || phase !== 'scanning') return;
		cancelAnimationFrame(frame);
		frame = requestAnimationFrame(read);
	});

	onMount(async () => {
		if (!navigator.mediaDevices?.getUserMedia) {
			phase = 'missing';
			return;
		}
		try {
			stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
			video.srcObject = stream;
			await video.play();
			phase = 'scanning';
		} catch {
			phase = 'denied';
		}
	});

	onDestroy(() => {
		cancelAnimationFrame(frame);
		stream?.getTracks().forEach((track) => track.stop());
	});
</script>

<div class="relative flex-1 overflow-hidden bg-night">
	<!-- The preview is the aiming device, so it fills the frame. -->
	<video
		bind:this={video}
		class="absolute inset-0 h-full w-full object-cover {phase === 'scanning'
			? 'opacity-100'
			: 'opacity-0'}"
		muted
		playsinline
	></video>

	{#if phase === 'scanning' && !paused}
		<div class="absolute inset-0 flex flex-col items-center justify-center gap-7 px-6">
			<!-- The bracket is the contract: what is inside it is what gets read. -->
			<div class="relative aspect-square w-[min(72vw,20rem)]">
				<div class="absolute inset-0 rounded-2xl shadow-[0_0_0_100vmax_rgba(4,10,11,0.55)]"></div>
				{#each ['left-0 top-0 border-l-3 border-t-3 rounded-tl-2xl', 'right-0 top-0 border-r-3 border-t-3 rounded-tr-2xl', 'left-0 bottom-0 border-l-3 border-b-3 rounded-bl-2xl', 'right-0 bottom-0 border-r-3 border-b-3 rounded-br-2xl'] as corner (corner)}
					<span class="absolute size-9 border-white/90 {corner}" aria-hidden="true"></span>
				{/each}
			</div>

			<p class="max-w-[34ch] text-center text-[1.0625rem] leading-[1.4] text-white/90">{aim}</p>
		</div>
	{/if}

	{#if phase === 'starting'}
		<div class="absolute inset-0 grid place-items-center px-6 text-center text-white/80">
			<p class="flex items-center gap-3 text-[1.0625rem]">
				<Icon name="camera" size="1.3rem" />
				{admin.door.starting}
			</p>
		</div>
	{:else if phase === 'denied' || phase === 'missing'}
		<div class="absolute inset-0 grid place-items-center px-6">
			<div class="max-w-[34ch] text-center text-white">
				<span
					class="inline-flex size-12 items-center justify-center rounded-full bg-white/10 text-white"
				>
					<Icon name={phase === 'denied' ? 'alert' : 'camera'} size="1.5rem" />
				</span>
				<h2 class="mt-4 text-[1.375rem] font-medium">
					{phase === 'denied' ? admin.door.cameraDenied : admin.door.cameraMissing}
				</h2>
				<p class="mt-2 text-[0.9375rem] leading-[1.5] text-white/70">
					{phase === 'denied' ? admin.door.cameraDeniedBody : admin.door.cameraMissingBody}
				</p>
			</div>
		</div>
	{/if}

	{@render children?.()}
</div>
