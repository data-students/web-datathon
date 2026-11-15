<script lang="ts">
	/**
	 * The team's ticket to present, on Sunday until the last call. A team
	 * without one does not present, so the closed state says plainly which side
	 * of that the team is on.
	 *
	 * The team's challenge heads it as a fixed fact: it was chosen on Saturday
	 * (or, while sign-up is open, changed again from the card above this one —
	 * see ChallengePick) and only staff change it otherwise.
	 *
	 * Any member changes any of this; the card names who did it last, so the
	 * rest of the team is not left guessing. With the side rounds on, every
	 * checkbox here saves the moment it is ticked — the same way ChallengePick
	 * does — so there is nothing to "ask for": whoever leaves everything
	 * unticked is simply not presenting. Opting for a side challenge also
	 * counts as wanting to present, even if "Voldreu presentar" itself was
	 * never touched. Every change carries what this screen showed, so two
	 * members answering at once never overwrite each other quietly: the second
	 * one is told, and sees the first one's answers.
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
	const maxSides = 2;

	let busy = $state(false);
	let message = $state('');

	// The side-rounds answers, applied straight away; reset whenever the
	// server's change (another member, or this one's own save coming back).
	let sides = $state<string[]>([]);
	$effect(() => {
		sides = registration.request?.sides ?? [];
	});

	// Checking Tinybird also needs the exact repo to grade — shown the moment
	// it is ticked, from what is on screen, not only once the server's own
	// answer says so: otherwise the first save fails with nowhere to fix it.
	const showEvalName = $derived(
		registration.needsEvaluationName ||
			sides.some((id) => registration.sides.find((s) => s.id === id)?.name.toLowerCase().includes('tinybird'))
	);

	// Free text, so these keep their own explicit save rather than firing on
	// every keystroke.
	let evaluationName = $state('');
	let repoUrl = $state('');
	$effect(() => {
		evaluationName = registration.evaluationTeamName;
		repoUrl = registration.repoUrl;
	});
	const textEdited = $derived(
		(showEvalName && evaluationName.trim() !== registration.evaluationTeamName) ||
			repoUrl.trim() !== registration.repoUrl
	);

	function sidesNeedEvalName(ids: string[]) {
		return ids.some((id) =>
			registration.sides.find((s) => s.id === id)?.name.toLowerCase().includes('tinybird')
		);
	}

	async function submitRounds(nextRegistered: boolean, nextSides: string[]) {
		busy = true;
		message = '';
		try {
			onchanged(
				await ticketsSource.registerPitch({
					register: nextRegistered,
					request: { sides: nextSides },
					...(registration.needsEvaluationName || sidesNeedEvalName(nextSides)
						? { evaluationTeamName: evaluationName.trim() }
						: {}),
					expect: {
						registered: registration.registered,
						sides: registration.request?.sides ?? [],
						evaluationTeamName: registration.evaluationTeamName,
						repoUrl: registration.repoUrl
					}
				})
			);
		} catch (e) {
			message = errorMessage(e);
			if (e instanceof TicketsError && e.code === 'changed') onchanged(await ticketsSource.pitch());
		} finally {
			busy = false;
		}
	}

	function togglePresenting(checked: boolean) {
		submitRounds(checked, checked ? sides : []);
	}

	function toggleSide(id: string, checked: boolean) {
		const next = checked ? [...sides, id].slice(0, maxSides) : sides.filter((s) => s !== id);
		// Shown straight away, even before the save comes back: Tinybird
		// needing the evaluation name has to appear the moment it is ticked,
		// not only once the server confirms it.
		sides = next;
		// Opting for a side challenge is, on its own, asking to present.
		submitRounds(checked ? true : registration.registered, next);
	}

	async function change(register: boolean) {
		busy = true;
		message = '';
		try {
			onchanged(
				await ticketsSource.registerPitch({
					register,
					...(registration.needsEvaluationName
						? { evaluationTeamName: evaluationName.trim() }
						: {}),
					repoUrl: repoUrl.trim(),
					expect: {
						registered: registration.registered,
						sides: [],
						evaluationTeamName: registration.evaluationTeamName,
						repoUrl: registration.repoUrl
					}
				})
			);
			if (register && registration.registered) message = k.saved;
		} catch (e) {
			message = errorMessage(e);
			if (e instanceof TicketsError && e.code === 'changed') onchanged(await ticketsSource.pitch());
		} finally {
			busy = false;
		}
	}

	async function saveText() {
		busy = true;
		message = '';
		try {
			onchanged(
				await ticketsSource.registerPitch({
					register: registration.registered,
					...(rounds ? { request: { sides } } : {}),
					evaluationTeamName: evaluationName.trim(),
					repoUrl: repoUrl.trim(),
					expect: {
						registered: registration.registered,
						sides: registration.request?.sides ?? [],
						evaluationTeamName: registration.evaluationTeamName,
						repoUrl: registration.repoUrl
					}
				})
			);
			message = k.saved;
		} catch (e) {
			message = errorMessage(e);
			if (e instanceof TicketsError && e.code === 'changed') onchanged(await ticketsSource.pitch());
		} finally {
			busy = false;
		}
	}

	function errorMessage(e: unknown) {
		const code = e instanceof TicketsError ? e.code : '';
		return code === 'registration-closed'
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
	const sideNames = $derived(
		registration.sides
			.filter((s) => (registration.request?.sides ?? []).includes(s.id))
			.map((s) => s.name)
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

{#snippet roundsAnswers(editable: boolean)}
	<fieldset class="flex flex-col gap-1" disabled={!editable || busy}>
		<legend class="text-[0.9375rem] font-medium text-graphite">{k.presenting}</legend>
		<label class="flex min-h-11 items-center gap-3 text-[0.9375rem] text-graphite">
			<input
				type="checkbox"
				checked={registration.registered}
				onchange={(e) => togglePresenting((e.currentTarget as HTMLInputElement).checked)}
				class="size-4 accent-teal-700"
			/>
			{k.presentingCheckbox}
		</label>
	</fieldset>
	<fieldset class="flex flex-col gap-1" disabled={!editable || busy}>
		<legend class="text-[0.9375rem] font-medium text-graphite">{k.side}</legend>
		<p id="pitch-side-hint" class="text-[0.875rem] text-slate">{k.sideHint}</p>
		{#each registration.sides as option (option.id)}
			{@const checked = sides.includes(option.id)}
			<label class="flex min-h-11 items-center gap-3 text-[0.9375rem] text-graphite">
				<input
					type="checkbox"
					{checked}
					disabled={!editable || busy || (!checked && sides.length >= maxSides)}
					onchange={(e) => toggleSide(option.id, (e.currentTarget as HTMLInputElement).checked)}
					aria-describedby="pitch-side-hint"
					class="size-4 accent-teal-700"
				/>
				{option.name}
			</label>
		{/each}
		<p class="text-[0.8125rem] text-slate">{k.sideTinybirdNote}</p>
	</fieldset>
{/snippet}

{#snippet repoUrlField(editable: boolean)}
	<div class="flex flex-col gap-1.5">
		<label for="pitch-repo-url" class="text-[0.9375rem] font-medium text-graphite">
			{k.repoUrl}
		</label>
		<p id="pitch-repo-url-hint" class="text-[0.875rem] text-slate">{k.repoUrlHint}</p>
		<input
			id="pitch-repo-url"
			type="url"
			maxlength="300"
			disabled={!editable || busy}
			bind:value={repoUrl}
			aria-describedby="pitch-repo-url-hint"
			class="input w-full max-w-md"
		/>
	</div>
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
		{#if showEvalName}
			{@render evaluationNameField(true)}
		{/if}
		{#if rounds}
			{@render roundsAnswers(true)}
		{/if}
		{@render repoUrlField(true)}
		<div aria-live="polite">
			{#if message}
				<p class="text-graphite">{message}</p>
			{/if}
		</div>
		<div class="flex flex-wrap gap-3">
			{#if rounds}
				<Pill variant="dark" onclick={saveText} disabled={busy || !textEdited}>
					{busy ? t.portal.common.loading : k.save}
				</Pill>
			{:else if registration.registered}
				<Pill variant="dark" onclick={saveText} disabled={busy || !textEdited}>
					{busy ? t.portal.common.loading : k.save}
				</Pill>
				<Pill variant="outline" onclick={() => change(false)} disabled={busy}>
					{busy ? t.portal.common.loading : r.withdraw}
				</Pill>
			{:else}
				<Pill
					variant="dark"
					onclick={() => change(true)}
					disabled={busy || (showEvalName && !evaluationName.trim())}
				>
					{busy ? t.portal.common.loading : r.register}
				</Pill>
			{/if}
		</div>
	{:else if notYet}
		<p class="measure text-pretty text-graphite">{rounds ? k.intro : r.intro}</p>
		<p class="measure text-pretty text-[0.875rem] text-slate">
			{r.opens(when(registration.opensAt))}
		</p>
	{:else if registration.registered}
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
					<dd class="mt-1.5 text-graphite">
						{sideNames.length ? sideNames.join(', ') : k.sideNone}
					</dd>
				</div>
			{/if}
			<div>
				<dt class="kicker text-slate">{k.repoUrl}</dt>
				<dd class="mt-1.5 text-graphite">{registration.repoUrl || k.sideNone}</dd>
			</div>
		</dl>
		<p class="measure text-pretty text-[0.875rem] text-slate">
			{rounds ? k.closedIn : r.closedIn}
		</p>
	{:else}
		<p class="measure text-pretty text-graphite">{rounds ? k.closedOut : r.closedOut}</p>
	{/if}
</section>
