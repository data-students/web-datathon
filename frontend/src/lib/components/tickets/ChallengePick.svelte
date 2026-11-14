<script lang="ts">
	/**
	 * The team's challenge, chosen on Saturday morning: it decides which jury,
	 * and which room, the team presents to.
	 *
	 * Any member can choose it, and change it again, until it closes at lunch
	 * (or earlier, if staff close it) — a tap saves it straight away, as
	 * picking a VR hour does. After that, only staff change it.
	 *
	 * Rendered in its own card all weekend, so once it is chosen this is where
	 * the team keeps seeing — and, while still open, changing — which one, not
	 * only repeated in small print inside the presentation ticket.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { TicketsError, ticketsSource, type PitchView } from '$lib/tickets/source';
	import { SPONSORS, COLLABORATORS } from '$lib/config/site';
	import Icon from '$lib/components/landing/Icon.svelte';

	// A challenge whose name names a sponsor or collaborator shows that mark
	// instead of its name — no field of its own in the challenges collection.
	// Unlike a talk's `note` (SchedulePanel's sponsorMark, an exact match: one
	// talk, one sponsor), a challenge can be a joint one — "UPC Sostenible x
	// AED" — so this looks for the mark's name *inside* the challenge's, not
	// equal to it, after folding spacing and case away. A challenge that names
	// nobody with a mark here (or only AED, which has none — it's the
	// organiser, not a logo this site carries) falls back to its plain name,
	// rather than showing nothing.
	const MARKS = [...SPONSORS, ...COLLABORATORS];
	const fold = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
	const sponsorMark = (name: string) => {
		const folded = fold(name);
		return MARKS.find((mark) => folded.includes(fold(mark.name)));
	};
	// SPONSORS/COLLABORATORS' own heights are tuned for the logo wall's row,
	// next to other logos at that scale; here the mark stands alone at
	// roughly text height, so it is scaled down the same way SchedulePanel
	// does for the schedule's rows.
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
		if (id === challenge.current) return;
		busy = id;
		message = '';
		try {
			onpicked(await ticketsSource.pickChallenge(id));
		} catch (e) {
			const code = e instanceof TicketsError ? e.code : '';
			message =
				code === 'challenge-closed'
					? c.closedNow
					: code === 'challenge-full'
						? c.fullNow
						: t.portal.common.error;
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

{#snippet mark(name: string)}
	{@const found = sponsorMark(name)}
	{#if found}
		<img
			src={found.src}
			alt={name}
			style="height: {Math.round(found.h * MARK_SCALE)}px"
			class="w-auto"
		/>
	{:else}
		<span class="text-[0.9375rem] text-graphite">{name}</span>
	{/if}
{/snippet}

{#if challenge.open}
	<div class="flex flex-col gap-3">
		<p class="measure text-pretty text-graphite">
			{challenge.current ? c.chosenNote(closes) : c.intro}
		</p>
		{#if !challenge.current}
			<p class="measure text-pretty text-[0.875rem] text-slate">{c.until(closes)}</p>
		{/if}
		<div aria-live="polite">
			{#if message}
				<p class="text-graphite">{message}</p>
			{/if}
		</div>
		<ul class="flex flex-col divide-y divide-slate/25" aria-label={c.heading}>
			{#each challenge.options as option (option.id)}
				{@const selected = option.id === challenge.current}
				{@const full = option.full && !selected}
				<li>
					<button
						type="button"
						class="flex min-h-11 w-full items-center justify-between gap-4 py-2 text-left
							disabled:cursor-not-allowed {full ? 'opacity-50' : ''}"
						disabled={busy !== null || selected || full}
						aria-label="{selected ? c.chosen : full ? c.full : c.choose}: {option.name}"
						onclick={() => pick(option.id)}
					>
						{@render mark(option.name)}
						<span
							class="flex items-center gap-1.5 text-[0.875rem] {selected
								? 'text-teal-700'
								: full
									? 'text-slate'
									: 'text-graphite underline decoration-slate/50 underline-offset-4'}"
						>
							{#if selected}
								<Icon name="check" size="0.9rem" />
							{/if}
							{busy === option.id
								? t.portal.common.loading
								: selected
									? c.chosen
									: full
										? c.full
										: c.choose}
						</span>
					</button>
				</li>
			{/each}
		</ul>
	</div>
{:else if challenge.current}
	<!-- No sub-heading here: the Card above this already reads "El vostre
	     challenge" / "Your challenge" (same string as `c.heading`), so a
	     second one here would repeat it. -->
	<p class="flex items-center gap-2.5 text-[1.1rem] font-medium text-graphite">
		{@render mark(currentName ?? '')}
	</p>
	<p class="measure mt-1 text-pretty text-[0.875rem] text-slate">
		{c.finalNote}
	</p>
{:else}
	<p class="measure text-pretty text-graphite">{c.noneClosed}</p>
{/if}
