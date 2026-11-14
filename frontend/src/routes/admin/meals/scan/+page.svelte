<script lang="ts">
	/**
	 * The meals scanner: one meal, one purpose, a queue of phones.
	 *
	 * Same shape as the Data Missions scanner (`/admin/missions/scan`): the
	 * meal is chosen on `/admin/meals` and carried in the URL, so a phone
	 * handed to a volunteer cannot serve into the wrong meal by accident.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { admin } from '$lib/content/admin';
	import {
		MEAL_IDS,
		MEAL_OPENS_AT,
		mealsAdminSource,
		type MealId,
		type MealScanResult
	} from '$lib/meals/source';
	import AdminShell from '$lib/components/admin/AdminShell.svelte';
	import QrScanner from '$lib/components/admin/QrScanner.svelte';

	const a = admin.meals;

	/** How long a result holds the screen before the camera comes back. */
	const HOLD_MS = 2600;

	const rawMeal = page.url.searchParams.get('meal');
	const isMeal = (value: string | null): value is MealId =>
		(MEAL_IDS as readonly string[]).includes(value ?? '');
	const valid = isMeal(rawMeal);
	const meal: MealId = valid ? (rawMeal as MealId) : MEAL_IDS[0];

	// A hand-edited or stale URL goes back to the chooser rather than guessing.
	onMount(() => {
		if (!valid) goto('/admin/meals', { replaceState: true });
	});

	type Shown = MealScanResult | { outcome: 'offline'; who: string };

	let result = $state<Shown | null>(null);
	let tally = $state(0);
	let holding: ReturnType<typeof setTimeout> | null = null;
	let audio: AudioContext | null = null;

	const good = (o: Shown['outcome']) => o === 'recorded';
	const same = (o: Shown['outcome']) => o === 'already';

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
			show(await mealsAdminSource.scan(token.trim(), meal));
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

	const opensAt = new Date(MEAL_OPENS_AT[meal]).toLocaleString('en-GB', {
		timeZone: 'Europe/Madrid',
		weekday: 'short',
		hour: '2-digit',
		minute: '2-digit'
	});

	const skin = (o: Shown['outcome']) =>
		good(o) ? 'bg-success text-white' : same(o) ? 'bg-caution text-white' : 'bg-danger text-white';
</script>

<AdminShell title={a.title} bare>
	<!-- Which meal this phone is scanning into, always in view. -->
	<div
		class="flex flex-wrap items-center gap-x-4 gap-y-2 bg-night-raised px-4 py-3 text-white sm:px-6"
	>
		<p class="flex min-w-0 flex-1 flex-col text-[0.9375rem] leading-snug">
			<span class="font-medium">{a.items[meal]}</span>
		</p>
		<p class="text-[0.875rem] text-white/80">
			<span class="font-medium tabular-nums">{tally}</span>
			{a.scan.tally}
		</p>
		<a
			href="/admin/meals"
			class="-my-3 inline-flex min-h-11 items-center px-2 text-[0.875rem] text-white/85 underline underline-offset-2"
		>
			{a.scan.back}
		</a>
	</div>

	<p class="sr-only" aria-live="assertive">
		{#if result}{a.outcome[result.outcome]}{result.who ? `, ${result.who}` : ''}{/if}
	</p>

	{#if valid}
		<QrScanner paused={busy || !!result} aim={admin.door.aim} ondecode={decode}>
			{#if result}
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
							{result.who}
						</p>
					{/if}
					{#if a.outcomeBody[result.outcome]}
						<p class="max-w-[32ch] text-[1rem] leading-[1.4] text-white/85">
							{a.outcomeBody[result.outcome].replace('{time}', opensAt)}
						</p>
					{/if}
					<span class="mt-6 text-[0.875rem] text-white/70">{a.reset}</span>
				</button>
			{/if}
		</QrScanner>
	{/if}
</AdminShell>
