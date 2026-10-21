<script lang="ts">
	/**
	 * One mission, opened: where it stands for this participant, what it asks of
	 * them and what it gives. Rendered inside the page's own Card, which carries
	 * the mission's name as its heading.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import type { MissionState, MissionStatus } from '$lib/missions/missions';
	import { TICKETS_ENABLED } from '$lib/config/site';
	import Pill from '$lib/components/landing/Pill.svelte';
	import VrTicket from '$lib/components/tickets/VrTicket.svelte';

	let {
		mission,
		state,
		claimed
	}: { mission: MissionState; state: MissionStatus; claimed: boolean } = $props();

	const t = $derived(locale.t);
	const m = $derived(t.portal.missions);
	const d = $derived(m.detail);
	const copy = $derived(m.items[mission.id]);

	// Mission times are Barcelona times wherever the phone thinks it is.
	const opens = $derived.by(() => {
		const at = new Date(mission.scheduledAt);
		const lang = locale.current === 'ca' ? 'ca-ES' : 'en-GB';
		const zone = { timeZone: 'Europe/Madrid' } as const;
		return {
			day: at.toLocaleDateString(lang, { ...zone, weekday: 'long' }),
			time: at.toLocaleTimeString(lang, { ...zone, hour: '2-digit', minute: '2-digit' })
		};
	});

	const unlockedBy = $derived(mission.from.map((id) => m.items[id].name).join(d.or));

	// The VR runs on turns: once unlocked, the way in is asking for one rather
	// than walking up with the QR. Done, its prize is collected like any other.
	const vrTurn = $derived(
		TICKETS_ENABLED && mission.id === 'vr' && state !== 'locked' && state !== 'done'
	);

	const explanation = $derived(
		state === 'done'
			? claimed
				? d.claimed
				: d.done
			: state === 'open'
				? vrTurn
					? t.portal.tickets.vr.open
					: d.open
				: state === 'scheduled'
					? d.scheduled(opens.day, opens.time)
					: state === 'inactive'
						? d.inactive
						: d.locked(unlockedBy)
	);
</script>

<div class="flex flex-col gap-7">
	<p class="measure text-pretty text-graphite">{explanation}</p>

	<div>
		<h3 class="kicker text-slate">{d.what}</h3>
		<p class="measure text-pretty mt-2 text-graphite">{copy.desc}</p>
	</div>

	<div>
		<h3 class="kicker text-slate">{d.prize}</h3>
		<p class="mt-2 flex flex-wrap items-center gap-2 text-graphite">
			{copy.prize}
			{#if mission.bonus}
				<span class="kicker rounded-full border border-teal-700/45 px-2.5 py-1 text-graphite">
					{m.bonus}
				</span>
			{/if}
		</p>
	</div>

	{#if vrTurn}
		<VrTicket />
	{:else if state === 'open' || (state === 'done' && !claimed)}
		<div>
			<Pill href="/qr" variant="dark">{d.qr}</Pill>
		</div>
	{/if}
</div>
