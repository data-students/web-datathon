<script lang="ts">
	/**
	 * The team's final presentation, as a card on the team page.
	 *
	 * Once staff publish the order: when the team is on — the jury and room, how
	 * many teams are still to go before it in that jury, and whether that jury is
	 * keeping to time. Everyone who presents shows their own QR; afterwards the
	 * card says whether this participant's has been recorded, and "pendent de
	 * confirmació" while the turn was let through without any scan.
	 *
	 * Only numbers about other teams, never their names. One team left, and none,
	 * are said loudly and announced to a screen reader: those are the two moments
	 * the team has to move.
	 *
	 * Times run on the server's clock, as in the VR turn.
	 *
	 * With the side rounds on, a team can also have a second turn — its side
	 * challenge's round, or moved up by the AED jury — shown below the first one,
	 * the same way, in its own room.
	 *
	 * Two cards, not one: choosing the challenge and presenting used to share a
	 * card, which read as one long form when they are really two separate
	 * moments a day apart (Saturday morning vs. Sunday). They still share this
	 * component's one fetch and poll, so there is one `view` behind both.
	 */
	import { untrack } from 'svelte';
	import { locale } from '$lib/i18n/index.svelte';
	import { ticketsSource, type PitchTurnView, type PitchView } from '$lib/tickets/source';
	import Card from '$lib/components/portal/Card.svelte';
	import Pill from '$lib/components/landing/Pill.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';
	import ChallengePick from './ChallengePick.svelte';
	import PitchSignup from './PitchSignup.svelte';
	import MissionsText from '$lib/components/missions/MissionsText.svelte';

	let { id, challengeId }: { id?: string; challengeId?: string } = $props();

	const t = $derived(locale.t);
	const p = $derived(t.portal.tickets.pitch);

	let view = $state<PitchView | null>(null);
	let failed = $state(false);
	let offset = 0;
	let nowMs = $state(Date.now());

	function take(next: PitchView) {
		view = next;
		offset = Date.parse(next.serverNow) - Date.now();
		nowMs = Date.now() + offset;
	}

	async function load() {
		try {
			take(await ticketsSource.pitch());
			failed = false;
		} catch {
			// A missed poll keeps what is on screen; only a first load fails.
			if (!view) failed = true;
		}
	}

	/**
	 * The queue moves on a jury's scanner, so the card has to go and look: every
	 * 10 s once two teams or fewer are ahead, so "you're up" is prompt, and every
	 * minute otherwise — with 450 phones open on Sunday, that is what keeps the
	 * server's load low. The email covers "one team left".
	 */
	function nextLook(): number {
		const turns = [view?.turn, ...(view?.extra ?? [])];
		return turns.some((turn) => turn && turn.status === 'pending' && turn.ahead <= 2)
			? 10_000
			: 60_000;
	}

	$effect(() => {
		load();
		let stopped = false;
		let poll: ReturnType<typeof setTimeout>;
		const later = () => {
			// Untracked: the delay follows the view, but must not restart this effect.
			poll = setTimeout(async () => {
				// Never from a hidden tab; catching up when shown again, below.
				if (document.visibilityState === 'visible') await load();
				if (!stopped) later();
			}, untrack(nextLook));
		};
		later();
		const clock = setInterval(() => (nowMs = Date.now() + offset), 30_000);
		const onVisible = () => {
			if (document.visibilityState === 'visible') load();
		};
		document.addEventListener('visibilitychange', onVisible);
		return () => {
			stopped = true;
			clearTimeout(poll);
			clearInterval(clock);
			document.removeEventListener('visibilitychange', onVisible);
		};
	});

	/* ---- Turn ---- */

	const lang = $derived(locale.current === 'ca' ? 'ca-ES' : 'en-GB');
	const time = (iso: string) =>
		new Date(iso).toLocaleTimeString(lang, {
			timeZone: 'Europe/Madrid',
			hour: '2-digit',
			minute: '2-digit'
		});
	const day = (iso: string) =>
		new Date(iso).toLocaleDateString(lang, { timeZone: 'Europe/Madrid', weekday: 'long' });

	const turn = $derived(view?.turn ?? null);
	const challengeName = $derived(
		view?.challenge?.options.find((o) => o.id === view?.challenge?.current)?.name ?? null
	);
	const lateBy = (turn: PitchTurnView) =>
		turn.estimatedAt
			? Math.round((Date.parse(turn.estimatedAt) - Date.parse(turn.scheduledAt)) / 60_000)
			: 0;
</script>

{#snippet turnBlock(turn: PitchTurnView)}
	<div class="flex flex-col gap-4">
		<p class="text-[1.35rem] leading-snug font-medium text-graphite">
			{p.jury(turn.juryLabel, turn.room)}
		</p>

		{#if turn.status === 'done'}
			<p class="measure text-pretty text-graphite">
				{turn.unconfirmed ? p.unconfirmed : p.done}
			</p>
			<p class="flex items-start gap-2 text-graphite">
				{#if turn.meScanned}
					<Icon name="check" size="1.1rem" class="mt-0.5 shrink-0 text-teal-700" />
				{/if}
				<span class="text-pretty">{turn.meScanned ? p.meScanned : p.meMissing}</span>
			</p>
			{#if !turn.meScanned}
				<div>
					<Pill href="/qr" variant="outline">{p.qr}</Pill>
				</div>
			{/if}
		{:else if turn.status === 'skipped'}
			<p class="text-graphite">{p.skipped}</p>
		{:else}
			<!-- One team left and none: the two moments to move. Polite, so a
			     screen reader finishes what it is reading first. -->
			<div aria-live="polite">
				{#if turn.ahead === 0}
					<!-- The one moment that gets a filled band, the same as the VR turn. -->
					<div class="rounded-tile bg-teal-300 px-5 py-4 text-night">
						<p class="text-[1.35rem] leading-tight font-semibold">{p.now}</p>
						<p class="mt-1.5 text-pretty text-[0.9375rem]">{p.show}</p>
					</div>
				{:else if turn.ahead === 1}
					<p class="flex items-start gap-2.5 text-[1.1rem] leading-snug font-medium text-graphite">
						<Icon name="arrow-right" size="1.25rem" class="mt-0.5 shrink-0 text-teal-700" />
						<span class="text-pretty">{p.one}</span>
					</p>
				{:else}
					<p class="text-graphite">{p.ahead(turn.ahead)}</p>
				{/if}
			</div>

			<dl class="grid gap-5 sm:grid-cols-2">
				<div>
					<dt class="kicker text-slate">{p.planned}</dt>
					<dd class="mt-1.5 text-[1.05rem] text-graphite first-letter:uppercase">
						{day(turn.scheduledAt)}, {time(turn.scheduledAt)}
					</dd>
				</div>
				<!-- Once it is their turn, "you're up" is the time; an estimate adds nothing. -->
				{#if turn.estimatedAt && turn.ahead > 0}
					<div>
						<dt class="kicker text-slate">{p.expected}</dt>
						<dd class="mt-1.5 text-[1.05rem] text-graphite first-letter:uppercase">
							{day(turn.estimatedAt)}, {time(turn.estimatedAt)}
							<span class="block text-[0.875rem] {turn.onTime ? 'text-slate' : 'text-graphite'}">
								{turn.onTime ? p.onTime : p.late(lateBy(turn))}
							</span>
						</dd>
					</div>
				{/if}
			</dl>

			<p class="measure text-pretty text-graphite"><MissionsText text={p.everyone} /></p>
			<div>
				<Pill href="/qr" variant={turn.active ? 'dark' : 'outline'}>{p.qr}</Pill>
			</div>
		{/if}
	</div>
{/snippet}

{#if failed}
	<Card {id} title={p.title}>
		<div class="flex flex-col items-start gap-4">
			<p role="alert" class="text-graphite">{t.portal.common.error}</p>
			<Pill variant="dark" onclick={load}>{t.portal.common.retry}</Pill>
		</div>
	</Card>
{:else if !view}
	<Card {id} title={p.title}>
		<p class="text-slate">{t.portal.common.loading}</p>
	</Card>
{:else}
	<Card {id} title={p.title}>
		<div class="flex flex-col gap-7">
			<!-- The challenge choice lives here too now, not in a card of its own:
			     it is the first thing "Submissions" asks for, same as the side
			     challenges and the repo link below it. Stays up all weekend:
			     chosen, it is a fact worth keeping in view, not a form to tuck
			     away once it is filled in. -->
			{#if view.challenge}
				<section aria-labelledby="pitch-challenge" id={challengeId} class="flex flex-col gap-3">
					<h3 id="pitch-challenge" class="kicker text-slate">
						{t.portal.tickets.pitch.challenge.heading}
					</h3>
					<ChallengePick challenge={view.challenge} onpicked={take} />
				</section>
			{/if}
			<!-- The turn next: once it exists it is what the team opens this for. -->
			{#if !view.published}
				{#if view.registration}
					<PitchSignup
						registration={view.registration}
						challenge={challengeName}
						onchanged={take}
					/>
				{/if}
				<p class="measure text-pretty text-graphite">{p.unpublished}</p>
				<p class="measure text-pretty text-graphite"><MissionsText text={p.everyone} /></p>
			{:else}
				{#if turn}
					{@render turnBlock(turn)}
				{:else}
					<p class="measure text-pretty text-graphite">{p.noTurn}</p>
				{/if}
				{#each view.extra as second (second.jury)}
					<section
						aria-labelledby="pitch-extra-{second.jury}"
						class="flex flex-col gap-4 border-t border-slate/25 pt-6"
					>
						<h3 id="pitch-extra-{second.jury}" class="kicker text-slate">
							{p.extra[second.kind]}
						</h3>
						{#if second.status === 'pending'}
							<p class="measure text-pretty text-graphite">{p.extra.lead}</p>
						{/if}
						{@render turnBlock(second)}
					</section>
				{/each}
			{/if}
		</div>
	</Card>
{/if}
