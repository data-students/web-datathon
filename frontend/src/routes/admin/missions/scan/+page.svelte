<script lang="ts">
	/**
	 * The Data Missions scanner: one mission, one purpose, a queue of phones.
	 *
	 * Built like the door (`/admin/attendance`) because it is used like the door:
	 * standing, one-handed, looking at people. The mission and the purpose are
	 * chosen on /admin/missions and carried in the URL, so a volunteer handed a
	 * phone already set up cannot scan into the wrong mission by accident, and
	 * the strip at the top says which one it is at all times.
	 *
	 * A result fills the screen in one colour and sounds: teal when something was
	 * recorded, amber when it already had been, red when nothing happened.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { admin } from '$lib/content/admin';
	import { en } from '$lib/i18n/en';
	import {
		MISSION_IDS,
		SPECIAL,
		withSettings,
		type MissionId,
		type MissionSetting,
		type ScanMode
	} from '$lib/missions/missions';
	import { missionsAdminSource, type ScanResult } from '$lib/missions/source';
	import AdminShell from '$lib/components/admin/AdminShell.svelte';
	import QrScanner from '$lib/components/admin/QrScanner.svelte';

	const a = admin.missions;

	/** How long a result holds the screen before the camera comes back. */
	const HOLD_MS = 2600;

	type Target = MissionId | typeof SPECIAL;

	const isTarget = (value: string | null): value is Target =>
		value === SPECIAL || (MISSION_IDS as readonly string[]).includes(value ?? '');
	const isMode = (value: string | null): value is ScanMode =>
		value === 'visit' || value === 'claim';

	const rawTarget = page.url.searchParams.get('mission');
	const rawMode = page.url.searchParams.get('mode');
	const valid =
		isTarget(rawTarget) && isMode(rawMode) && !(rawTarget === SPECIAL && rawMode === 'visit');
	const target: Target = valid ? (rawTarget as Target) : 'checkin';
	const mode: ScanMode = valid ? (rawMode as ScanMode) : 'visit';

	// A hand-edited or stale URL goes back to the chooser rather than guessing.
	onMount(() => {
		if (!valid) goto('/admin/missions', { replaceState: true });
	});

	const targetName = target === SPECIAL ? a.scan.special : en.portal.missions.items[target].name;

	let settings = $state<MissionSetting[]>([]);
	onMount(async () => {
		settings = await missionsAdminSource.settings().catch(() => []);
	});

	type Shown = Omit<ScanResult, 'outcome'> & { outcome: ScanResult['outcome'] | 'offline' };

	/** The prizes still owed, by name, for the line under a visit. */
	const owed = (r: Shown) =>
		(r.unclaimed ?? [])
			.map((id) => (id === SPECIAL ? a.scan.special : en.portal.missions.items[id].name))
			.join(', ');

	let result = $state<Shown | null>(null);
	let tally = $state(0);
	let holding: ReturnType<typeof setTimeout> | null = null;
	let audio: AudioContext | null = null;

	const good = (o: Shown['outcome']) => o === 'recorded' || o === 'claimed';
	const same = (o: Shown['outcome']) => o === 'already' || o === 'already-claimed';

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
			show(await missionsAdminSource.scan(token.trim(), target, mode));
		} catch {
			show({ outcome: 'offline', who: '' });
		} finally {
			busy = false;
		}
	}

	onDestroy(() => {
		if (holding) clearTimeout(holding);
		audio?.close();
	});

	const opensAt = $derived.by(() => {
		if (target === SPECIAL) return '';
		const mission = withSettings(settings).find((m) => m.id === target);
		return mission
			? new Date(mission.scheduledAt).toLocaleString('en-GB', {
					timeZone: 'Europe/Madrid',
					weekday: 'short',
					hour: '2-digit',
					minute: '2-digit'
				})
			: '';
	});

	// The server answers with the person's name (or address); the mock only
	// has an id, so it says that is what it is.
	const whoLabel = (who: string) => (missionsAdminSource.mock ? a.who.replace('{id}', who) : who);

	const skin = (o: Shown['outcome']) =>
		good(o)
			? 'bg-success text-white'
			: same(o)
				? 'bg-caution text-white'
				: o === 'offline'
					? 'bg-night text-white'
					: 'bg-danger text-white';
</script>

<AdminShell title={a.title} bare>
	<!-- Which mission this phone is scanning into, always in view. -->
	<div
		class="flex flex-wrap items-center gap-x-4 gap-y-2 bg-night-raised px-4 py-3 text-white sm:px-6"
	>
		<!-- Two lines rather than one joined by a dot: on a phone the dot was left
		     dangling at the end of a wrapped line. -->
		<p class="flex min-w-0 flex-1 flex-col text-[0.9375rem] leading-snug">
			<span class="font-medium">{targetName}</span>
			<span class="text-[0.8125rem] text-white/70">
				{mode === 'visit' ? a.scan.visit : a.scan.claim}
			</span>
		</p>
		<p class="text-[0.875rem] text-white/80">
			<span class="font-medium tabular-nums">{tally}</span>
			{a.scan.tally}
		</p>
		<a
			href="/admin/missions"
			class="-my-3 inline-flex min-h-11 items-center px-2 text-[0.875rem] text-white/85 underline underline-offset-2"
		>
			{a.scan.back}
		</a>
	</div>

	{#if missionsAdminSource.mock}
		<p class="bg-caution px-4 py-2 text-[0.8125rem] text-white sm:px-6">{a.mock}</p>
	{/if}

	<!-- Read out for a screen reader; the screen-filling result below is what a
	     sighted operator gets at a glance. -->
	<p class="sr-only" aria-live="assertive">
		{#if result}{a.outcome[result.outcome]}{result.who ? `, ${whoLabel(result.who)}` : ''}{/if}
	</p>

	<!-- Only a valid scan target mounts the camera: an invalid address is on its
	     way back to the chooser and must not ask for camera permission first. -->
	{#if valid}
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
						{a.outcome[result.outcome]}
					</p>
					{#if result.who}
						<p class="max-w-[20ch] text-[clamp(1.125rem,5vw,1.75rem)] leading-[1.2] break-words">
							{whoLabel(result.who)}
						</p>
					{/if}
					{#if a.outcomeBody[result.outcome]}
						<p class="max-w-[32ch] text-[1rem] leading-[1.4] text-white/85">
							{a.outcomeBody[result.outcome].replace('{time}', opensAt)}
						</p>
					{/if}
					<!-- A visit at a door that also hands out prizes: what they can collect. -->
					{#if result.unclaimed?.length}
						<p
							class="mt-2 max-w-[32ch] rounded-md bg-white/15 px-4 py-2 text-[1rem] leading-[1.4] text-white"
						>
							{a.unclaimed(owed(result))}
						</p>
					{/if}
					<span class="mt-6 text-[0.875rem] text-white/70">{admin.door.reset}</span>
				</button>
			{/if}
		</QrScanner>
	{/if}
</AdminShell>
