<script lang="ts">
	/**
	 * The team's ticket to present, on Sunday until the last call. A team
	 * without one does not present, so the closed state says plainly which side
	 * of that the team is on.
	 *
	 * The team's challenge heads it as a fixed fact: it was chosen on Saturday
	 * and only staff change it, so there is nothing to pick here.
	 *
	 * Any member asks for it, changes it or withdraws it; the card names who did
	 * it last, so the rest of the team is not left guessing. With the side rounds
	 * on it also asks for one side challenge at most and
	 * whether the sponsors' jury should see them. Every change carries what this
	 * screen showed, so two members answering at once never overwrite each other
	 * quietly: the second one is told, and sees the first one's answers.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { TicketsError, ticketsSource, type PitchView } from '$lib/tickets/source';
	import Pill from '$lib/components/landing/Pill.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	let {
		registration,
		challenge,
		onchanged
	}: {
		registration: NonNullable<PitchView['registration']>;
		/** The team's challenge, by name, or null while it has none. */
		challenge: string | null;
		onchanged: (view: PitchView) => void;
	} = $props();

	const t = $derived(locale.t);
	const r = $derived(t.portal.tickets.pitch.registration);
	const k = $derived(r.ticket);
	const rounds = $derived(registration.rounds);

	let busy = $state(false);
	let message = $state('');

	// The answers being edited, reset whenever the server's change.
	let side = $state('');
	let sponsor = $state(false);
	let evaluationName = $state('');
	$effect(() => {
		side = registration.request?.side ?? '';
		sponsor = registration.request?.sponsor ?? false;
		evaluationName = registration.evaluationTeamName;
	});
	const edited = $derived(
		side !== (registration.request?.side ?? '') ||
			sponsor !== (registration.request?.sponsor ?? false) ||
			(registration.needsEvaluationName &&
				evaluationName.trim() !== registration.evaluationTeamName)
	);

	async function change(register: boolean) {
		busy = true;
		message = '';
		try {
			onchanged(
				await ticketsSource.registerPitch({
					register,
					...(rounds ? { request: { side: side || null, sponsor } } : {}),
					...(registration.needsEvaluationName
						? { evaluationTeamName: evaluationName.trim() }
						: {}),
					expect: {
						registered: registration.registered,
						side: registration.request?.side ?? null,
						sponsor: registration.request?.sponsor ?? false,
						evaluationTeamName: registration.evaluationTeamName
					}
				})
			);
			if (register && registration.registered) message = k.saved;
		} catch (e) {
			const code = e instanceof TicketsError ? e.code : '';
			message =
				code === 'registration-closed'
					? r.closedNow
					: code === 'no-challenge'
						? r.noChallenge
						: code === 'challenge-locked'
							? r.challengeFixed
							: code === 'unknown-side'
								? k.unknownSide
								: code === 'evaluation-name-required'
									? r.evaluationNameRequired
									: code === 'changed'
										? k.changed
										: t.portal.common.error;
			// Another member got there first: show what they left.
			if (code === 'changed') onchanged(await ticketsSource.pitch());
		} finally {
			busy = false;
		}
	}

	const lang = $derived(locale.current === 'ca' ? 'ca-ES' : 'en-GB');
	const when = (iso: string) =>
		new Date(iso).toLocaleString(lang, {
			timeZone: 'Europe/Madrid',
			weekday: 'long',
			hour: '2-digit',
			minute: '2-digit'
		});
	// Closed before it opened, or after it closed: only the second one is final.
	const notYet = $derived(!registration.open && Date.now() < Date.parse(registration.opensAt));
	const sideName = $derived(
		registration.sides.find((s) => s.id === registration.request?.side)?.name ?? k.sideNone
	);
</script>

{#snippet evaluationNameField(editable: boolean)}
	<div class="flex flex-col gap-1.5">
		<label for="pitch-evaluation-name" class="text-[0.9375rem] font-medium text-graphite">
			{r.evaluationName}
		</label>
		<p id="pitch-evaluation-name-hint" class="text-[0.875rem] text-slate">
			{r.evaluationNameHint}
		</p>
		<input
			id="pitch-evaluation-name"
			type="text"
			required
			maxlength="120"
			disabled={!editable || busy}
			bind:value={evaluationName}
			aria-describedby="pitch-evaluation-name-hint"
			class="input w-full max-w-md"
		/>
	</div>
{/snippet}

{#snippet answers(editable: boolean)}
	<fieldset class="flex flex-col gap-1" disabled={!editable || busy}>
		<legend class="text-[0.9375rem] font-medium text-graphite">{k.side}</legend>
		<p id="pitch-side-hint" class="text-[0.875rem] text-slate">{k.sideHint}</p>
		{#each [{ id: '', name: k.sideNone }, ...registration.sides] as option (option.id)}
			<label class="flex min-h-11 items-center gap-3 text-[0.9375rem] text-graphite">
				<input
					type="radio"
					name="pitch-side"
					value={option.id}
					bind:group={side}
					aria-describedby="pitch-side-hint"
					class="size-4 accent-teal-700"
				/>
				{option.name}
			</label>
		{/each}
	</fieldset>
	<fieldset class="flex flex-col gap-1" disabled={!editable || busy}>
		<legend class="measure text-pretty text-[0.9375rem] font-medium text-graphite">
			{k.sponsor}
		</legend>
		{#each [true, false] as option (option)}
			<label class="flex min-h-11 items-center gap-3 text-[0.9375rem] text-graphite">
				<input
					type="radio"
					name="pitch-sponsor"
					value={option}
					checked={sponsor === option}
					onchange={() => (sponsor = option)}
					class="size-4 accent-teal-700"
				/>
				{option ? k.sponsorYes : k.sponsorNo}
			</label>
		{/each}
	</fieldset>
{/snippet}

<section aria-labelledby="pitch-signup" class="flex flex-col gap-3">
	<h3 id="pitch-signup" class="kicker text-slate">{rounds ? k.heading : r.heading}</h3>

	{#if challenge}
		<dl>
			<dt class="kicker text-slate">{r.challenge}</dt>
			<dd class="mt-1.5 text-[1.1rem] font-medium text-graphite">{challenge}</dd>
			<dd class="measure mt-1 text-pretty text-[0.875rem] text-slate">{r.challengeFixed}</dd>
		</dl>
	{/if}

	{#if registration.registered}
		<p class="flex items-start gap-2 text-graphite">
			<Icon name="check" size="1.1rem" class="mt-0.5 shrink-0 text-teal-700" />
			<span class="text-pretty"
				>{(rounds ? k.registered : r.registered)(registration.by ?? '')}</span
			>
		</p>
	{/if}

	{#if registration.open}
		{#if !registration.registered}
			<p class="measure text-pretty text-graphite">{rounds ? k.intro : r.intro}</p>
		{/if}
		<p class="measure text-pretty text-[0.875rem] text-slate">
			{r.until(when(registration.closesAt))}
		</p>
		{#if registration.needsEvaluationName}
			{@render evaluationNameField(true)}
		{/if}
		{#if rounds}
			{@render answers(true)}
		{/if}
		<div aria-live="polite">
			{#if message}
				<p class="text-graphite">{message}</p>
			{/if}
		</div>
		<div class="flex flex-wrap gap-3">
			{#if registration.registered}
				{#if rounds || registration.needsEvaluationName}
					<Pill variant="dark" onclick={() => change(true)} disabled={busy || !edited}>
						{busy ? t.portal.common.loading : k.save}
					</Pill>
				{/if}
				<Pill variant="outline" onclick={() => change(false)} disabled={busy}>
					{busy ? t.portal.common.loading : rounds ? k.withdraw : r.withdraw}
				</Pill>
			{:else}
				<Pill
					variant="dark"
					onclick={() => change(true)}
					disabled={busy || (registration.needsEvaluationName && !evaluationName.trim())}
				>
					{busy ? t.portal.common.loading : rounds ? k.request : r.register}
				</Pill>
			{/if}
		</div>
	{:else if notYet}
		<p class="measure text-pretty text-graphite">{rounds ? k.intro : r.intro}</p>
		<p class="measure text-pretty text-[0.875rem] text-slate">
			{r.opens(when(registration.opensAt))}
		</p>
	{:else if registration.registered}
		{#if rounds || registration.needsEvaluationName}
			<dl class="grid gap-3 sm:grid-cols-2">
				{#if registration.needsEvaluationName}
					<div>
						<dt class="kicker text-slate">{r.evaluationName}</dt>
						<dd class="mt-1.5 text-graphite">{registration.evaluationTeamName}</dd>
					</div>
				{/if}
				{#if rounds}
					<div>
						<dt class="kicker text-slate">{k.side}</dt>
						<dd class="mt-1.5 text-graphite">{sideName}</dd>
					</div>
					<div>
						<dt class="kicker text-slate">{k.sponsorLabel}</dt>
						<dd class="mt-1.5 text-graphite">
							{registration.request?.sponsor ? k.sponsorYes : k.sponsorNo}
						</dd>
					</div>
				{/if}
			</dl>
		{/if}
		<p class="measure text-pretty text-[0.875rem] text-slate">
			{rounds ? k.closedIn : r.closedIn}
		</p>
	{:else}
		<p class="measure text-pretty text-graphite">{rounds ? k.closedOut : r.closedOut}</p>
	{/if}
</section>
