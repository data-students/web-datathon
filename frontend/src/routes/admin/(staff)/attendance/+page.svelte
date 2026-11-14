<script lang="ts">
	/**
	 * The door.
	 *
	 * The real scene is the constraint: somebody standing up, holding a phone in
	 * one hand, with a queue in front of them, looking at people rather than at
	 * the screen. So the screen is built to be read in the half-second of a
	 * glance and to be understood without being looked at at all.
	 *
	 * - The camera fills the frame and a bracket shows where to aim. The old
	 *   screen drew a 400 px square canvas of stretched video, which is a preview
	 *   nobody can aim with.
	 * - A result takes the whole screen in one colour. Green means come in, amber
	 *   means they already scanned, red means the code is no good — legible from
	 *   arm's length, upside down, in a corridor.
	 * - It says the participant's name, so the person on the door can greet them
	 *   and can see immediately when a scan grabbed the wrong phone.
	 * - It beeps and buzzes, because the operator is looking at the queue. The
	 *   pitch differs by outcome; the buzz pattern differs by outcome.
	 * - The tally is the only other thing on screen: how many are in.
	 *
	 * Attendance is deduplicated by a unique index on `uid`, so a second scan is
	 * a normal event at a door, not an error — it gets its own colour and reports
	 * when the first one was.
	 */
	import { onDestroy, onMount } from 'svelte';
	import jsQR from 'jsqr';
	import { ClientResponseError } from 'pocketbase';
	import { pb } from '$lib/utils/pocketbase';
	import { admin } from '$lib/content/admin';
	import AdminShell from '$lib/components/admin/AdminShell.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	type Phase = 'starting' | 'scanning' | 'denied' | 'missing';
	type Outcome = 'confirmed' | 'already' | 'invalid' | 'offline';

	interface Result {
		outcome: Outcome;
		name: string;
		at: string;
		/** The welcome pack size to hand over, read with the rest of the scan. */
		shirt: string;
	}

	/** How long a result holds the screen before the camera comes back. */
	const HOLD_MS = 2600;
	/** Sampling side, in pixels. Bigger costs battery and finds nothing extra. */
	const SAMPLE = 480;

	let video: HTMLVideoElement;
	let phase = $state<Phase>('starting');
	let result = $state<Result | null>(null);
	let tally = $state(0);

	let stream: MediaStream | null = null;
	let frame = 0;
	let holding: ReturnType<typeof setTimeout> | null = null;
	let audio: AudioContext | null = null;
	const surface = document.createElement('canvas');

	/**
	 * A short tone. Two of them, an interval apart, is all the difference the ear
	 * needs when the eyes are on the queue.
	 */
	function sound(outcome: Outcome) {
		try {
			audio ??= new AudioContext();
			if (audio.state === 'suspended') audio.resume();
			const tones =
				outcome === 'confirmed' ? [880, 1320] : outcome === 'already' ? [660] : [220, 180];
			tones.forEach((hz, n) => {
				const osc = audio!.createOscillator();
				const gain = audio!.createGain();
				const start = audio!.currentTime + n * 0.09;
				osc.frequency.value = hz;
				osc.type = 'sine';
				gain.gain.setValueAtTime(0.0001, start);
				gain.gain.exponentialRampToValueAtTime(0.22, start + 0.01);
				gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
				osc.connect(gain).connect(audio!.destination);
				osc.start(start);
				osc.stop(start + 0.18);
			});
		} catch {
			// A door with no audio still works; a door that crashes does not.
		}
	}

	function buzz(outcome: Outcome) {
		if (!('vibrate' in navigator)) return;
		navigator.vibrate(
			outcome === 'confirmed' ? 60 : outcome === 'already' ? [40, 60, 40] : [110, 70, 110]
		);
	}

	function announce(next: Result) {
		result = next;
		if (next.outcome === 'confirmed') tally += 1;
		sound(next.outcome);
		buzz(next.outcome);
		holding = setTimeout(resume, HOLD_MS);
	}

	function resume() {
		if (holding) clearTimeout(holding);
		holding = null;
		result = null;
		if (phase === 'scanning') frame = requestAnimationFrame(read);
	}

	/** Only what sits inside the bracket is read: it is what the operator aimed. */
	function read() {
		if (result || phase !== 'scanning') return;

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
					confirm(code.data);
					return;
				}
			}
		}

		frame = requestAnimationFrame(read);
	}

	async function confirm(token: string) {
		if (!token.trim()) {
			announce({ outcome: 'invalid', name: '', at: '', shirt: '' });
			return;
		}

		try {
			const data = await pb.send<{ status: string; name?: string; at?: string; shirt?: string }>(
				`/api/attendance/confirm/${encodeURIComponent(token)}`,
				{ method: 'POST' }
			);
			announce({
				outcome: 'confirmed',
				name: data.name ?? '',
				at: data.at ?? '',
				shirt: data.shirt ?? ''
			});
		} catch (e) {
			// 409 is the duplicate the unique index refuses, and it carries the name
			// and the time of the first scan. 403 is a forged or expired token.
			// Anything else is the venue's wifi, and saying so is the difference
			// between "let them in" and "try again".
			if (e instanceof ClientResponseError && e.status === 409) {
				const body = e.response as { name?: string; at?: string; shirt?: string };
				announce({
					outcome: 'already',
					name: body?.name ?? '',
					at: body?.at ?? '',
					shirt: body?.shirt ?? ''
				});
			} else if (e instanceof ClientResponseError && e.status === 403) {
				announce({ outcome: 'invalid', name: '', at: '', shirt: '' });
			} else {
				announce({ outcome: 'offline', name: '', at: '', shirt: '' });
			}
		}
	}

	onMount(async () => {
		if (!navigator.mediaDevices?.getUserMedia) {
			phase = 'missing';
			return;
		}
		try {
			stream = await navigator.mediaDevices.getUserMedia({
				video: { facingMode: 'environment' }
			});
			video.srcObject = stream;
			await video.play();
			phase = 'scanning';
			frame = requestAnimationFrame(read);
		} catch {
			phase = 'denied';
		}
	});

	onDestroy(() => {
		cancelAnimationFrame(frame);
		if (holding) clearTimeout(holding);
		stream?.getTracks().forEach((track) => track.stop());
		audio?.close();
	});

	const clock = (iso: string) =>
		iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '';

	const skins: Record<Outcome, string> = {
		confirmed: 'bg-teal-700 text-white',
		already: 'bg-caution text-white',
		invalid: 'bg-danger text-white',
		offline: 'bg-night text-white'
	};

	const headline = $derived(
		result
			? result.outcome === 'confirmed'
				? admin.door.confirmed
				: result.outcome === 'already'
					? admin.door.already
					: result.outcome === 'invalid'
						? admin.door.invalid
						: admin.door.offline
			: ''
	);
</script>

<AdminShell title={admin.door.title} bare>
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

		{#if phase === 'scanning' && !result}
			<div class="absolute inset-0 flex flex-col items-center justify-center gap-7 px-6">
				<!-- The bracket is the contract: what is inside it is what gets read. -->
				<div class="relative aspect-square w-[min(72vw,20rem)]">
					<div class="absolute inset-0 rounded-2xl shadow-[0_0_0_100vmax_rgba(4,10,11,0.7)]"></div>
					{#each ['left-0 top-0 border-l-3 border-t-3 rounded-tl-2xl', 'right-0 top-0 border-r-3 border-t-3 rounded-tr-2xl', 'left-0 bottom-0 border-l-3 border-b-3 rounded-bl-2xl', 'right-0 bottom-0 border-r-3 border-b-3 rounded-br-2xl'] as corner (corner)}
						<span class="absolute size-9 border-white/90 {corner}" aria-hidden="true"></span>
					{/each}
				</div>

				<p class="max-w-[34ch] text-center text-[1.0625rem] leading-[1.4] text-white">
					{admin.door.aim}
				</p>
			</div>

			<p
				class="absolute top-4 right-4 rounded-full bg-black/45 px-3.5 py-2 text-[0.875rem] text-white/90 backdrop-blur-sm"
			>
				<span class="text-[1.125rem] font-medium tabular-nums">{tally}</span>
				{admin.door.tally}
			</p>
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

		{#if result}
			<!-- The whole screen is the message. Tapping moves the queue on rather
			     than waiting out the hold. -->
			<button
				type="button"
				onclick={resume}
				class="absolute inset-0 flex w-full flex-col items-center justify-center gap-3 px-8 text-center {skins[
					result.outcome
				]}"
			>
				<p class="text-[clamp(2.25rem,9vw,4rem)] leading-[1.05] font-medium tracking-[-0.03em]">
					{headline}
				</p>

				{#if result.name}
					<!-- The name is what the person on the door reads out, so it is set
					     close to the outcome rather than as a caption under it. -->
					<p class="max-w-[20ch] text-[clamp(1.375rem,6vw,2.25rem)] leading-[1.2] break-words">
						{result.name}
					</p>
				{/if}

				{#if result.outcome === 'confirmed' && result.shirt}
					<!-- The size to hand over, set apart as its own pill rather than a
					     sentence: it is the one thing on this screen somebody still has
					     to act on after the queue has moved past "come in". -->
					<p class="rounded-full bg-white/15 px-5 py-2 text-[1.375rem] font-semibold tracking-wide">
						{admin.door.shirt(result.shirt)}
					</p>
				{/if}

				{#if result.outcome === 'already' && result.at}
					<p class="text-[1rem] text-white/85 tabular-nums">
						{admin.door.alreadyAt.replace('{time}', clock(result.at))}
					</p>
				{:else if result.outcome === 'invalid'}
					<p class="max-w-[30ch] text-[1rem] leading-[1.4] text-white/85">
						{admin.door.invalidBody}
					</p>
				{:else if result.outcome === 'offline'}
					<p class="max-w-[30ch] text-[1rem] leading-[1.4] text-white/85">
						{admin.door.offlineBody}
					</p>
				{/if}

				<span class="mt-6 text-[0.875rem] text-white/70">{admin.door.reset}</span>
			</button>
		{/if}
	</div>
</AdminShell>
