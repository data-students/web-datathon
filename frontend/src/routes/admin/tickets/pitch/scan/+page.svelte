<script lang="ts">
	/**
	 * One jury's scanner: every member of the team whose turn it is shows their
	 * QR. The first one starts the turn, and the next team's QR comes alive; the
	 * others are recorded as having presented too.
	 *
	 * Built like the Data Missions scanner because it is used like it: standing,
	 * one phone per jury. The jury is chosen on the presentations screen and
	 * carried in the URL, so a phone handed to a jury already set up cannot scan
	 * into another jury's queue by accident, and the strip at the top always
	 * says which jury it is and who is next.
	 *
	 * The result fills the screen in one colour and sounds: teal when the team
	 * may go ahead, amber when it already had, red when nothing happened. A
	 * refusal says what fixes it — the right jury, how many teams are still to
	 * go. The strip turns red when the team due is late past the margin.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { admin } from '$lib/content/admin';
	import {
		ticketsAdminSource,
		type PitchScanResult,
		type PitchSchedule
	} from '$lib/tickets/source';
	import AdminShell from '$lib/components/admin/AdminShell.svelte';
	import QrScanner from '$lib/components/admin/QrScanner.svelte';

	const s = admin.tickets.pitchScan;

	/** How long a result holds the screen before the camera comes back. */
	const HOLD_MS = 2600;

	const raw = Number(page.url.searchParams.get('jury'));
	const jury = Number.isInteger(raw) && raw > 0 ? raw : 0;

	let schedule = $state<PitchSchedule | null>(null);
	async function loadSchedule() {
		schedule = await ticketsAdminSource.pitchSchedule().catch(() => schedule);
	}

	// A hand-edited or stale URL goes back to the chooser rather than guessing.
	onMount(async () => {
		if (!jury) {
			goto('/admin/tickets/pitch', { replaceState: true });
			return;
		}
		await loadSchedule();
		if (schedule && !schedule.juries.some((j) => j.number === jury)) {
			goto('/admin/tickets/pitch', { replaceState: true });
		}
	});

	const juryInfo = $derived(schedule?.juries.find((j) => j.number === jury));
	const next = $derived(schedule?.rows.find((r) => r.jury === jury && r.status === 'pending'));

	// The strip is the scanner's only view of the queue: it looks again now and
	// then, so a team running late shows up without a scan.
	onMount(() => {
		const id = setInterval(() => {
			if (document.visibilityState === 'visible' && !result) loadSchedule();
		}, 30_000);
		return () => clearInterval(id);
	});

	type Shown = PitchScanResult | { outcome: 'offline'; who: ''; teamName: '' };

	let result = $state<Shown | null>(null);
	let tally = $state(0);
	let holding: ReturnType<typeof setTimeout> | null = null;
	let audio: AudioContext | null = null;

	const good = (o: Shown['outcome']) => o === 'recorded' || o === 'joined';
	const same = (o: Shown['outcome']) => o === 'already';

	/** Two tones up for yes, one for "already", two down for no. */
	function signal(outcome: Shown['outcome']) {
		try {
			audio ??= new AudioContext();
			if (audio.state === 'suspended') audio.resume();
			const tones = good(outcome) ? [880, 1320] : same(outcome) ? [660] : [220, 180];
			tones.forEach((hz, n) => {
				const osc = audio!.createOscillator();
				const gain = audio!.createGain();
				const start = audio!.currentTime + n * 0.09;
				osc.frequency.value = hz;
				gain.gain.setValueAtTime(0.0001, start);
				gain.gain.exponentialRampToValueAtTime(0.22, start + 0.01);
				gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
				osc.connect(gain).connect(audio!.destination);
				osc.start(start);
				osc.stop(start + 0.18);
			});
		} catch {
			// A scanner with no audio still works; a scanner that crashes does not.
		}
		if ('vibrate' in navigator) {
			navigator.vibrate(good(outcome) ? 60 : same(outcome) ? [40, 60, 40] : [110, 70, 110]);
		}
	}

	function show(next: Shown) {
		result = next;
		if (good(next.outcome)) tally += 1;
		signal(next.outcome);
		holding = setTimeout(resume, HOLD_MS);
	}

	function resume() {
		if (holding) clearTimeout(holding);
		holding = null;
		result = null;
	}

	/** Between a read and its answer. Pauses the camera so one code is sent once. */
	let busy = $state(false);

	async function decode(token: string) {
		busy = true;
		try {
			show(await ticketsAdminSource.scanPitch(token.trim(), jury));
			// The strip's "next" moves on with the queue.
			await loadSchedule();
		} catch {
			show({ outcome: 'offline', who: '', teamName: '' });
		} finally {
			busy = false;
		}
	}

	onDestroy(() => {
		if (holding) clearTimeout(holding);
		audio?.close();
	});

	const body = (r: Shown) =>
		s.outcomeBody[r.outcome]
			.replace('{n}', String('ahead' in r ? (r.ahead ?? '') : ''))
			.replace('{jury}', String('jury' in r ? (r.jury ?? '') : ''));

	const skin = (o: Shown['outcome']) =>
		good(o)
			? 'bg-success text-white'
			: same(o)
				? 'bg-caution text-white'
				: o === 'offline'
					? 'bg-night text-white'
					: 'bg-danger text-white';
</script>

<AdminShell title={admin.tickets.title} bare>
	<!-- Which jury this phone scans for, and who it expects next. -->
	<div
		class="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-white sm:px-6 {next?.overdue !=
		null
			? 'bg-danger'
			: 'bg-night-raised'}"
	>
		<p class="flex min-w-0 flex-1 flex-col text-[0.9375rem] leading-snug">
			<span class="font-medium">
				{juryInfo?.label ?? `${s.jury} ${jury}`}{juryInfo?.room ? ` · ${juryInfo.room}` : ''}
			</span>
			<span class="text-[0.8125rem] text-white/70">
				{#if next?.overdue != null}
					<span role="alert">{s.overdue(next.teamName, next.overdue)}</span>
				{:else}
					{next ? s.next(next.teamName) : s.none}
				{/if}
			</span>
		</p>
		<p class="text-[0.875rem] text-white/80">
			<span class="font-medium tabular-nums">{tally}</span>
			{s.tally}
		</p>
		<a
			href="/admin/tickets/pitch"
			class="-my-3 inline-flex min-h-11 items-center px-2 text-[0.875rem] text-white/85 underline underline-offset-2"
		>
			{s.back}
		</a>
	</div>

	{#if ticketsAdminSource.mock}
		<p class="bg-caution px-4 py-2 text-[0.8125rem] text-white sm:px-6">{admin.tickets.mock}</p>
	{/if}

	<!-- Read out for a screen reader; the screen-filling result is what a
	     sighted operator gets at a glance. -->
	<p class="sr-only" aria-live="assertive">
		{#if result}{s.outcome[result.outcome]}{result.teamName ? `, ${result.teamName}` : ''}{/if}
	</p>

	<!-- Only a valid jury mounts the camera: an invalid address is on its way
	     back to the chooser and must not ask for camera permission first. -->
	{#if jury}
		<QrScanner paused={busy || !!result} aim={admin.door.aim} ondecode={decode}>
			{#if result}
				<!-- The whole screen is the message. Tapping moves the queue on. -->
				<button
					type="button"
					onclick={resume}
					class="absolute inset-0 flex w-full flex-col items-center justify-center gap-3 px-8 text-center {skin(
						result.outcome
					)}"
				>
					<p class="text-[clamp(2.25rem,9vw,4rem)] leading-[1.05] font-medium tracking-[-0.03em]">
						{s.outcome[result.outcome]}
					</p>
					{#if result.teamName || result.who}
						<p class="max-w-[20ch] text-[clamp(1.125rem,5vw,1.75rem)] leading-[1.2] break-words">
							{result.teamName}{result.teamName && result.who ? ' · ' : ''}{result.who}
						</p>
					{/if}
					{#if body(result)}
						<p class="max-w-[32ch] text-[1rem] leading-[1.4] text-white/85">{body(result)}</p>
					{/if}
					<span class="mt-6 text-[0.875rem] text-white/70">{admin.door.reset}</span>
				</button>
			{/if}
		</QrScanner>
	{/if}
</AdminShell>
