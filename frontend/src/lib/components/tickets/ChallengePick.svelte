<script lang="ts">
	/**
	 * The team's challenge, chosen on Saturday morning: it decides which jury,
	 * and which room, the team presents to.
	 *
	 * Only while the team has none: any member chooses it, once, until it
	 * closes at lunch (or earlier, if staff close it). Once chosen it is fixed;
	 * only staff change it. A tap saves it straight away, as picking a VR hour
	 * does.
	 *
	 * Rendered in its own card all weekend, so once it is chosen this is where
	 * the team keeps seeing which one — not only repeated in small print inside
	 * the presentation ticket.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { TicketsError, ticketsSource, type PitchView } from '$lib/tickets/source';
	import { SPONSORS } from '$lib/config/site';

	// A challenge named exactly after a sponsor shows that sponsor's mark next
	// to it — no field of its own: staff only have to name the challenge after
	// the sponsor in the challenges collection, the same way a talk's `note`
	// already does it in the schedule (SchedulePanel's sponsorMark). A
	// challenge with any other name shows no mark, rather than guessing.
	const sponsorMark = (name: string) => SPONSORS.find((sponsor) => sponsor.name === name);
	// SPONSORS' own heights are tuned for the logo wall's row, next to other
	// logos at that scale; here the mark sits beside 15px text, so it is
	// scaled down the same way SchedulePanel does for the schedule's rows.
	const MARK_SCALE = 0.6;

	let {
		challenge,
		onpicked
	}: {
		challenge: NonNullable<PitchView['challenge']>;
		onpicked: (view: PitchView) => void;
	} = $props();

	const t = $derived(locale.t);
	const c = $derived(t.portal.tickets.pitch.challenge);

	let busy = $state<string | null>(null);
	let message = $state('');

	async function pick(id: string) {
		busy = id;
		message = '';
		try {
			// Chosen: the card shows it in the ticket from now on.
			onpicked(await ticketsSource.pickChallenge(id));
		} catch (e) {
			const code = e instanceof TicketsError ? e.code : '';
			message =
				code === 'challenge-closed'
					? c.closedNow
					: code === 'challenge-locked'
						? c.locked
						: t.portal.common.error;
			// Another member chose first: show theirs.
			if (code === 'challenge-locked') onpicked(await ticketsSource.pitch());
		} finally {
			busy = null;
		}
	}

	const lang = $derived(locale.current === 'ca' ? 'ca-ES' : 'en-GB');
	const closes = $derived(
		new Date(challenge.closesAt).toLocaleString(lang, {
			timeZone: 'Europe/Madrid',
			weekday: 'long',
			hour: '2-digit',
			minute: '2-digit'
		})
	);
	// Once chosen, `current` is the challenge's id; the name is what the team
	// reads. Not found (it would mean a challenge was deleted) falls back to
	// nothing rather than throwing.
	const currentName = $derived(challenge.options.find((o) => o.id === challenge.current)?.name);
</script>

{#if challenge.current}
	{@const mark = currentName ? sponsorMark(currentName) : undefined}
	<dl>
		<dt class="kicker text-slate">{c.heading}</dt>
		<dd class="mt-1.5 flex items-center gap-2.5 text-[1.1rem] font-medium text-graphite">
			{#if mark}
				<img
					src={mark.src}
					alt=""
					style="height: {Math.round(mark.h * MARK_SCALE)}px"
					class="w-auto"
				/>
			{/if}
			{currentName}
		</dd>
		<dd class="measure mt-1 text-pretty text-[0.875rem] text-slate">
			{t.portal.tickets.pitch.registration.challengeFixed}
		</dd>
	</dl>
{:else if challenge.open}
	<div class="flex flex-col gap-3">
		<p class="measure text-pretty text-graphite">{c.intro}</p>
		<p class="measure text-pretty text-[0.875rem] text-slate">{c.until(closes)}</p>
		<div aria-live="polite">
			{#if message}
				<p class="text-graphite">{message}</p>
			{/if}
		</div>
		<ul class="flex flex-col divide-y divide-slate/25" aria-label={c.heading}>
			{#each challenge.options as option (option.id)}
				{@const mark = sponsorMark(option.name)}
				<li>
					<button
						type="button"
						class="flex min-h-11 w-full items-center justify-between gap-4 py-2 text-left
							disabled:cursor-not-allowed"
						disabled={busy !== null}
						aria-label="{c.choose}: {option.name}"
						onclick={() => pick(option.id)}
					>
						<span class="flex items-center gap-2.5 text-[0.9375rem] text-graphite">
							{#if mark}
								<img
									src={mark.src}
									alt=""
									style="height: {Math.round(mark.h * MARK_SCALE)}px"
									class="w-auto"
								/>
							{/if}
							{option.name}
						</span>
						<span
							class="text-[0.875rem] text-graphite underline decoration-slate/50 underline-offset-4"
						>
							{busy === option.id ? t.portal.common.loading : c.choose}
						</span>
					</button>
				</li>
			{/each}
		</ul>
	</div>
{:else}
	<p class="measure text-pretty text-graphite">{c.noneClosed}</p>
{/if}
