<script lang="ts">
	/**
	 * The game itself, for a participant with a confirmed place.
	 *
	 * Kept apart from the route so that nobody else ever mounts it: the page
	 * only renders this once it has checked the status, and the data is fetched
	 * from here, so a locked visitor never asks for any of it.
	 *
	 * Three cards: progress, the map with the same missions listed as buttons,
	 * and the mission currently open. One mission is always open — the next one
	 * worth doing — so the screen answers "what now?" before anything is clicked.
	 */
	import { tick } from 'svelte';
	import { locale } from '$lib/i18n/index.svelte';
	import {
		attendedTalk,
		doneCount,
		status,
		withSettings,
		type MissionId,
		type MissionSetting,
		type MissionStatus
	} from '$lib/missions/missions';
	import { missionsSource, type MissionProgress as Progress } from '$lib/missions/source';
	import Card from '$lib/components/portal/Card.svelte';
	import Pill from '$lib/components/landing/Pill.svelte';
	import MockNotice from '$lib/components/portal/MockNotice.svelte';
	import EixampleMap from './EixampleMap.svelte';
	import MissionDetail from './MissionDetail.svelte';
	import MissionIcon from './MissionIcon.svelte';
	import MissionProgress from './MissionProgress.svelte';
	import StateMark from './StateMark.svelte';

	const t = $derived(locale.t);
	const m = $derived(t.portal.missions);

	let progress = $state<Progress | null>(null);
	let settings = $state<MissionSetting[]>([]);
	let reminders = $state(false);
	let failed = $state(false);

	async function load() {
		failed = false;
		try {
			const [mine, current, subscribed] = await Promise.all([
				missionsSource.myProgress(),
				missionsSource.settings(),
				missionsSource.reminders()
			]);
			progress = mine;
			settings = current;
			reminders = subscribed;
		} catch {
			failed = true;
		}
	}

	$effect(() => {
		load();
		// A scan happens on a staff phone, so the participant's screen has to go
		// and look. Once a minute is quick enough to see a mission tick over
		// while still standing at it. A hidden tab asks for nothing — hundreds of
		// pocketed phones polling the venue wifi helps nobody — and catches up the
		// moment it is looked at again.
		const id = setInterval(() => {
			if (document.visibilityState === 'visible') load();
		}, 60_000);
		const onVisible = () => {
			if (document.visibilityState === 'visible') load();
		};
		document.addEventListener('visibilitychange', onVisible);
		return () => {
			clearInterval(id);
			document.removeEventListener('visibilitychange', onVisible);
		};
	});

	let savingReminders = $state(false);
	let remindersFailed = $state(false);

	/** Opt-in, off until ticked; unticking deletes the subscription outright. */
	async function toggleReminders(event: Event) {
		const on = (event.currentTarget as HTMLInputElement).checked;
		savingReminders = true;
		remindersFailed = false;
		try {
			await missionsSource.setReminders(on);
			reminders = on;
		} catch {
			remindersFailed = true;
		} finally {
			savingReminders = false;
		}
	}

	// Missions open on the clock, so the states have to move without a reload.
	// Half a minute is finer than any schedule and costs nothing.
	let now = $state(new Date());
	$effect(() => {
		const id = setInterval(() => (now = new Date()), 30_000);
		return () => clearInterval(id);
	});

	const missions = $derived(withSettings(settings));
	const done = $derived(new Set(progress?.done ?? []));
	const statusOf = (id: MissionId): MissionStatus =>
		status(missions.find((x) => x.id === id) ?? missions[0], done, now);

	/** The one worth doing next: open now, then soonest, then anything left. */
	const next = $derived(
		missions.find((x) => statusOf(x.id) === 'open') ??
			missions.find((x) => statusOf(x.id) === 'scheduled') ??
			missions.find((x) => !done.has(x.id) && statusOf(x.id) !== 'inactive') ??
			missions[0]
	);

	let chosen = $state<MissionId | null>(null);
	const selectedId = $derived(chosen ?? next.id);
	const selected = $derived(missions.find((x) => x.id === selectedId) ?? next);
	const selectedState = $derived(statusOf(selected.id));

	let heading = $state<HTMLElement | null>(null);

	/**
	 * Opening a mission moves focus to its card, so a keyboard or screen reader
	 * user lands on what they asked for. The page only scrolls if that card is
	 * off screen.
	 */
	async function open(id: MissionId) {
		chosen = id;
		await tick();
		heading?.focus({ preventScroll: true });
		const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
		heading?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
	}
</script>

{#if missionsSource.mock}
	<MockNotice text={m.mockNotice} />
{/if}

{#if failed}
	<Card title={m.title}>
		<p role="alert" class="text-graphite">{t.portal.common.error}</p>
		<div class="mt-5">
			<Pill variant="dark" onclick={load}>{t.portal.common.retry}</Pill>
		</div>
	</Card>
{:else if !progress}
	<p class="text-graphite" role="status">{t.portal.common.loading}</p>
{:else}
	<Card title={m.progress.title}>
		<MissionProgress
			done={doneCount(done)}
			total={missions.length}
			talk={attendedTalk(done)}
			prize={progress.prize}
		/>

		<div class="mt-8 border-t border-black/8 pt-6">
			<label class="flex items-start gap-3 text-graphite">
				<input
					type="checkbox"
					checked={reminders}
					disabled={savingReminders}
					onchange={toggleReminders}
					class="mt-1 size-4 shrink-0 accent-teal-700"
				/>
				<span>
					{m.reminders.label}
					<span class="mt-1 block text-[0.875rem] text-slate">{m.reminders.hint}</span>
				</span>
			</label>
			{#if remindersFailed}
				<p role="alert" class="mt-3 text-[0.875rem] text-danger">{m.reminders.failed}</p>
			{/if}
		</div>
	</Card>

	<Card title={m.mapTitle}>
		<p class="measure text-pretty text-graphite">{m.slogan.lead}</p>
		<p class="kicker mt-2 text-slate">{m.slogan.steps}</p>
		<EixampleMap {missions} {done} {now} {selectedId} onselect={open} />

		<h3 class="kicker mt-9 text-slate">{m.listTitle}</h3>
		<!-- grid-cols-1, not the implicit auto column: that one sizes to the
		     longest unwrapped name and pushed the rows out of the card at 360 px. -->
		<ul class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
			{#each missions as mission (mission.id)}
				{@const s = statusOf(mission.id)}
				<li>
					<button
						type="button"
						onclick={() => open(mission.id)}
						aria-pressed={selectedId === mission.id}
						class="rounded-tile flex w-full items-center gap-3 border border-black/10 px-4 py-3 text-left transition-colors hover:bg-paper-sunk aria-pressed:border-graphite aria-pressed:bg-paper-sunk"
					>
						<MissionIcon symbol={mission.symbol} size="1.25rem" class="shrink-0 text-graphite" />
						<span class="font-mono text-[0.8125rem] text-graphite/75">{mission.code}</span>
						<!-- Wraps rather than truncates: at 360 px "Presentació final" lost its
						     second word to an ellipsis, and the name is the point of the row. -->
						<span class="min-w-0 flex-1 leading-snug text-pretty text-graphite"
							>{m.items[mission.id].name}</span
						>
						<!-- graphite/75, not slate: slate is 4.0:1 on the selected row's paper-sunk. -->
						<span
							class="flex shrink-0 items-center gap-1.5 text-[0.8125rem] {s === 'done'
								? 'font-medium text-success'
								: 'text-graphite/75'}"
						>
							<StateMark state={s} size="0.875rem" />
							{m.status[s]}
						</span>
					</button>
				</li>
			{/each}
		</ul>
	</Card>

	<Card title={m.items[selected.id].name} bind:heading>
		{#snippet aside()}
			<span class="kicker flex items-center gap-2 text-slate">
				<StateMark state={selectedState} size="0.875rem" />
				{m.detail.kicker(selected.code)} · {m.status[selectedState]}
			</span>
		{/snippet}
		<MissionDetail mission={selected} state={selectedState} />
	</Card>
{/if}
