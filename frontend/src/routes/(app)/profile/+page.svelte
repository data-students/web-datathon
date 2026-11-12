<script lang="ts">
	/**
	 * The registration form and the profile editor: the same questions, so the
	 * same screen, in the two shapes the comps draw.
	 *
	 * DRAFT gets the wizard — five steps, a bar, one job, no sidebar. Everyone
	 * else gets the editor — every section stacked, anchored from the sidebar,
	 * one Save. The difference is presentation only: the field list, the
	 * conditional rules and the saving all come from the same three modules, and
	 * `extensions/application.go` remains the authority on completeness.
	 */
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { locale } from '$lib/i18n/index.svelte';
	import { participant } from '$lib/stores/participant.svelte';
	import { registration } from '$lib/stores/registration.svelte';
	import {
		emptyFileMap,
		fieldProblems,
		isTimeout,
		missingFields,
		consentLocked,
		saveProfile,
		submitApplication,
		toFormValues
	} from '$lib/application';
	import {
		isFieldActive,
		isFieldRequired,
		registrationForm,
		wizardSteps,
		type FormSection,
		type FormValues
	} from '$lib/config/registration';
	import { plainLabel } from '$lib/labels';
	import { UsersStatusOptions } from '$lib/utils/pocketbase-types';
	import PortalShell from '$lib/components/portal/PortalShell.svelte';
	import Card from '$lib/components/portal/Card.svelte';
	import FormField from '$lib/components/FormField.svelte';
	import Pill from '$lib/components/landing/Pill.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';
	import TeamPanel from '$lib/components/portal/TeamPanel.svelte';

	const t = $derived(locale.t);
	const p = $derived(t.portal.profile);
	const formCopy = $derived(t.portal.form);

	const isDraft = $derived(participant.status === UsersStatusOptions.DRAFT);

	// Asked here so the last step knows, before the press, where the form goes.
	// The server decides it either way; this only makes the button say so.
	$effect(() => {
		if (isDraft) registration.ask();
	});
	const toWaitlist = $derived(isDraft && registration.waitlist === true);

	/**
	 * The wizard's steps come from `wizardSteps`. `consents` is not one of them —
	 * it is the tail of the last step, which is where the comp puts the privacy
	 * tick — and the team step asks nothing of the form: it is the team panel.
	 */
	const steps = wizardSteps;
	const consents = $derived(registrationForm.find((section) => section.id === 'consents'));

	let values = $state<FormValues>({});
	let files = $state(emptyFileMap());
	let step = $state(0);
	const current = $derived(steps[step]);
	let busy = $state(false);
	let notice = $state('');
	let error = $state('');
	let showMissing = $state(false);

	// The profile arrives with the layout's load, which may land after this page
	// mounts; re-seeding on identity keeps the form in step without clobbering
	// what is being typed.
	let seededFor = $state<string | null>(null);
	$effect(() => {
		const id = participant.profile?.id ?? (participant.loading ? null : 'none');
		if (!id || seededFor === id) return;
		values = toFormValues(participant.profile, participant.user);
		files = emptyFileMap();
		seededFor = id;
	});

	// Seeding replaces every answer, so nothing can be typed until it has run.
	// On a slow connection the form used to appear first, and the profile landing
	// wiped whatever had been filled in by then, seen only at the very end.
	const seeded = $derived(seededFor !== null);

	/**
	 * The answers as the *rules* see them, which is not quite what the controls
	 * are bound to: an upload chosen but not yet saved lives in `files`, and a
	 * rule that only reads `values` cannot see it.
	 *
	 * That gap is what hid `consent_cv_sponsors`. It appears `when` there is a
	 * CV, so attaching one and being asked for the consent has to be the same
	 * moment — otherwise the applicant submits, the server sees the file it has
	 * just been sent, and refuses them for a permission the form never offered.
	 *
	 * Merging here rather than relying on each control to mirror its own state
	 * means a question added later cannot reintroduce the same hole.
	 */
	const ruleValues = $derived({
		...values,
		...Object.fromEntries(
			Object.entries(files)
				.filter(([, pending]) => pending)
				.map(([name, pending]) => [name, (pending as File).name])
		)
	});

	const missing = $derived(missingFields(ruleValues));
	const missingNames = $derived(new Set(missing.map((field) => field.name)));

	// {#key step} rebuilds the card on every move, which drops focus to the
	// document: a keyboard or screen-reader user lands back at the top nav and
	// has to walk in again. The heading takes focus instead, and the step is
	// announced, so the change is perceivable without seeing the bar move.
	let heading = $state<HTMLElement | null>(null);
	let missingBox = $state<HTMLElement | null>(null);

	/** Which step holds a field. Consents are appended to the last one. */
	function stepOf(name: string): number {
		const index = steps.findIndex(({ section }) =>
			section?.fields.some((entry) => entry.name === name)
		);
		return index === -1 ? steps.length - 1 : index;
	}

	/**
	 * Naming a missing answer is not the same as getting back to it. Walking three
	 * steps back from memory is where long forms lose people.
	 */
	async function goToField(name: string) {
		const target = stepOf(name);
		if (target !== step) {
			step = target;
			await tick();
		}
		const element = document.getElementById(`field-${name}`);
		element?.focus();
		element?.scrollIntoView({ block: 'center', behavior: 'smooth' });
	}

	const sectionsFor = $derived(
		registrationForm.map((section) => ({
			id: section.id,
			label: formCopy.sections[section.id as keyof typeof formCopy.sections]
		}))
	);

	/**
	 * How a question is named in the list of what is still unanswered. The
	 * consent labels carry placeholders for the documents they link to, and this
	 * list wants the words, not the links.
	 */
	const nameOf = (name: string) =>
		plainLabel(formCopy.fields[name as keyof typeof formCopy.fields].label, formCopy.policy);

	/**
	 * The same naming for a field the *server* complained about, which may be a
	 * column this form does not ask for — `degree_field`, say, which is derived.
	 * Those keep their own name rather than crashing the error message.
	 */
	const serverNameOf = (name: string) => (name in formCopy.fields ? nameOf(name) : name);

	/**
	 * What went wrong, in terms the applicant can act on.
	 *
	 * PocketBase answers a rejected save with "Failed to update record." and
	 * puts the reason per field under `data`. Reading only the message left a
	 * finished form failing with nothing to go on, which is how a wrong link
	 * became an unexplained dead end at the last step.
	 */
	function describeFailure(cause: unknown): string {
		if (isTimeout(cause)) return formCopy.timedOut;

		const problems = fieldProblems(cause);
		if (problems.length) {
			const named = problems
				.map((problem) => `${serverNameOf(problem.field)}: ${problem.message}`)
				.join('; ');
			return `${formCopy.rejected} ${named}`;
		}
		return cause instanceof Error && cause.message ? cause.message : t.portal.common.error;
	}

	const visibleFields = (section: FormSection) =>
		section.fields.filter((field) => isFieldActive(field, ruleValues));

	async function persist(): Promise<boolean> {
		busy = true;
		error = '';
		notice = '';
		try {
			await saveProfile(participant.user!.id, participant.profile?.id ?? null, values, files);
			await participant.refresh();
			files = emptyFileMap();
			return true;
		} catch (cause) {
			error = describeFailure(cause);
			return false;
		} finally {
			busy = false;
		}
	}

	async function onSave() {
		if (await persist()) notice = p.saved;
	}

	async function onSubmit() {
		showMissing = true;

		// The list of what is still blank renders *above* the button that was just
		// pressed, so on a long last step it appeared off-screen and the press
		// looked like it had done nothing at all. Say so where the press happened.
		if (missing.length) {
			await tick();
			missingBox?.focus();
			missingBox?.scrollIntoView({ block: 'center', behavior: 'smooth' });
			return;
		}

		if (!(await persist())) return;

		busy = true;
		try {
			await submitApplication();
			await participant.refresh();
			await goto('/dashboard');
		} catch (cause) {
			error = describeFailure(cause);
		} finally {
			busy = false;
		}
	}

	// Saving between steps means a half-filled form survives a closed tab. The
	// server accepts an incomplete profile; only submitting is gated.
	async function nextStep() {
		await persist();
		step = Math.min(step + 1, steps.length - 1);
		await settleStep();
	}

	async function previousStep() {
		step = Math.max(step - 1, 0);
		await settleStep();
	}

	async function settleStep() {
		window.scrollTo({ top: 0, behavior: 'smooth' });
		await tick();
		heading?.focus();
	}
</script>

<svelte:head>
	<title>{isDraft ? p.createTitle : p.title} | Datathon FME</title>
</svelte:head>

{#snippet stepNav()}
	<!-- Said before the press, beside the button it renames: nobody should
	     learn from the dashboard that the form they just sent is on a list. -->
	{#if toWaitlist && step === steps.length - 1}
		<p class="mt-9 flex items-start gap-2.5 text-[0.875rem] leading-[1.5] text-slate">
			<Icon name="hourglass" size="1.05rem" class="mt-0.5 shrink-0 text-graphite" />
			<span class="max-w-[60ch]">{p.waitlistNotice}</span>
		</p>
	{/if}
	<div
		class="flex flex-wrap items-center gap-3 {toWaitlist && step === steps.length - 1
			? 'mt-5'
			: 'mt-9'}"
	>
		{#if step > 0}
			<Pill variant="outline" onclick={previousStep} disabled={busy}>{p.back}</Pill>
		{/if}

		{#if step < steps.length - 1}
			<Pill variant="dark" onclick={nextStep} disabled={busy}>{p.next}</Pill>
		{:else}
			<Pill variant="dark" onclick={onSubmit} disabled={busy}>
				{busy ? p.submitting : toWaitlist ? p.submitWaitlist : p.submit}
			</Pill>
			{#if missing.length}
				<span class="text-[0.875rem] text-slate">{p.incomplete(missing.length)}</span>
			{/if}
		{/if}
	</div>
{/snippet}

{#if isDraft}
	<PortalShell title={p.createTitle} name={participant.fullName} sidebar={false}>
		{#snippet lead()}
			<p class="kicker mt-4 text-white" aria-live="polite">
				{p.stepOf(step + 1, steps.length)}
			</p>
			<!-- The comp's rule under the title. It is the only progress indicator
			     on the screen, so it is the accessible one too. -->
			<div
				class="mt-3 h-[3px] w-full overflow-hidden rounded-full bg-white/30"
				role="progressbar"
				aria-valuenow={step + 1}
				aria-valuemin="1"
				aria-valuemax={steps.length}
				aria-label={p.createTitle}
			>
				<div
					class="h-full rounded-full bg-white transition-[width] duration-500 ease-out-expo"
					style="width: {((step + 1) / steps.length) * 100}%"
				></div>
			</div>
		{/snippet}

		{#if !seeded}
			<p role="status" class="text-white">{t.portal.common.loading}</p>
		{:else}
			{#key step}
				{#if current.section}
					<Card
						title={formCopy.sections[current.id as keyof typeof formCopy.sections]}
						bind:heading
					>
						<div class="flex flex-col gap-7">
							{#each visibleFields(current.section) as field (field.name)}
								<FormField
									{field}
									bind:value={values[field.name]}
									bind:file={files[field.name]}
									invalid={showMissing && missingNames.has(field.name)}
									required={isFieldRequired(field, ruleValues)}
									profile={participant.profile}
								/>
							{/each}

							{#if step === steps.length - 1 && consents}
								<div class="mt-2 flex flex-col gap-4 border-t border-black/8 pt-7">
									{#each visibleFields(consents) as field (field.name)}
										<FormField
											{field}
											bind:value={values[field.name]}
											bind:file={files[field.name]}
											invalid={showMissing && missingNames.has(field.name)}
											required={isFieldRequired(field, ruleValues)}
											profile={participant.profile}
										/>
									{/each}
								</div>
							{/if}
						</div>

						{#if error}
							<p role="alert" class="mt-7 text-[0.9375rem] text-danger">{error}</p>
						{/if}

						{#if showMissing && missing.length && step === steps.length - 1}
							<div
								bind:this={missingBox}
								tabindex="-1"
								class="rounded-tile mt-7 bg-paper-sunk p-5 focus:outline-none"
								role="alert"
							>
								<p class="text-[0.9375rem] text-graphite">{p.missingIntro}</p>
								<ul class="mt-2 flex flex-col gap-1.5 text-[0.9375rem]">
									{#each missing as field (field.name)}
										<li>
											<button
												type="button"
												onclick={() => goToField(field.name)}
												class="text-left text-danger underline underline-offset-2"
											>
												{nameOf(field.name)}
											</button>
										</li>
									{/each}
								</ul>
							</div>
						{/if}

						{@render stepNav()}
					</Card>
				{:else}
					<!-- The team step: the same panel as the team screen, so a group can
				     form while applying. Optional — the application sends without it. -->
					<Card
						title={formCopy.sections[current.id as keyof typeof formCopy.sections]}
						bind:heading
					>
						<p class="measure text-slate">{p.teamIntro}</p>
					</Card>
					<TeamPanel />
					{@render stepNav()}
				{/if}
			{/key}
		{/if}
	</PortalShell>
{:else}
	<PortalShell title={p.title} name={participant.fullName} sections={sectionsFor}>
		{#if !seeded}
			<p role="status" class="text-white">{t.portal.common.loading}</p>
		{:else}
			{#each registrationForm as section (section.id)}
				<Card
					id={section.id}
					title={formCopy.sections[section.id as keyof typeof formCopy.sections]}
				>
					<div class="flex flex-col gap-7">
						{#each visibleFields(section) as field (field.name)}
							<FormField
								{field}
								bind:value={values[field.name]}
								bind:file={files[field.name]}
								required={isFieldRequired(field, ruleValues)}
								profile={participant.profile}
								locked={consentLocked(field, participant.profile, participant.status)}
							/>
						{/each}
					</div>
				</Card>
			{/each}

			<!-- Sticky, because the editor is five cards long and the save must not be
		     something you scroll to find. -->
			<div
				class="rounded-card sticky bottom-4 flex flex-wrap items-center gap-4 border border-black/[0.06] bg-white/90 px-6 py-4 shadow-[0_10px_30px_-18px_rgba(4,10,11,0.4)] backdrop-blur-md"
			>
				<Pill variant="dark" onclick={onSave} disabled={busy}>
					{busy ? p.saving : p.save}
				</Pill>
				{#if notice}
					<span role="status" class="text-[0.9375rem] text-teal-700">{notice}</span>
				{/if}
				{#if error}
					<span role="alert" class="text-[0.9375rem] text-danger">{error}</span>
				{/if}
			</div>
		{/if}
	</PortalShell>
{/if}
