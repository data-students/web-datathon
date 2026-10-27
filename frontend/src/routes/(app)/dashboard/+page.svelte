<script lang="ts">
	/**
	 * The participant's own front page — the comp's "Landing 01", in its five
	 * states.
	 *
	 * Every state is the same page. The phase decides one greeting line, one
	 * statement, one step and two buttons; nothing appears or disappears, so a
	 * participant who comes back a week later reads the same layout with a
	 * different answer in it. The phase itself is derived in
	 * `$lib/config/participant.ts` and nowhere else.
	 *
	 * The comp puts two hint cards in the hero, one for verification and one for
	 * the next action. They say the same thing as the badge and the buttons
	 * beside them, so there is one.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { participant } from '$lib/stores/participant.svelte';
<<<<<<< Updated upstream
	import {
		canWithdraw,
		hasWithdrawn,
		isWaitlisted,
		phaseActions,
		phaseNumber,
		phaseProgress,
		PHASES
	} from '$lib/config/participant';
	import { EMAILS, VENUE } from '$lib/config/site';
	import { withdrawApplication } from '$lib/application';
=======
	import { phaseActions, phaseNumber, phaseProgress, PHASES } from '$lib/config/participant';
	import { VENUE, landingSection } from '$lib/config/site';
>>>>>>> Stashed changes
	import { UsersStatusOptions } from '$lib/utils/pocketbase-types';
	import HeroCanvas from '$lib/components/landing/HeroCanvas.svelte';
	import SiteFooter from '$lib/components/landing/SiteFooter.svelte';
	import PortalNav from '$lib/components/portal/PortalNav.svelte';
	import Badge from '$lib/components/portal/Badge.svelte';
	import Pill from '$lib/components/landing/Pill.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';
	import VenueMap from '$lib/components/landing/VenueMap.svelte';

	const t = $derived(locale.t);
	const d = $derived(t.portal);

	const phase = $derived(participant.phase);
	// The waitlist stands where review does on the bar, in its own words.
	const copy = $derived(isWaitlisted(participant.status) ? d.phases.WAITLIST : d.phases[phase]);
	const actions = $derived(phaseActions[phase]);
	const name = $derived(participant.firstName);

	const verified = $derived(participant.status === UsersStatusOptions.VERIFIED);
	const withdrawn = $derived(hasWithdrawn(participant.status));

	/* Giving up the place: one quiet link, one confirmation, then it is done. */
	let confirming = $state(false);
	let withdrawing = $state(false);
	let withdrawError = $state('');
	let confirmButton = $state<HTMLButtonElement | null>(null);

	$effect(() => {
		if (confirming) confirmButton?.focus();
	});

	async function withdraw() {
		withdrawing = true;
		withdrawError = '';
		try {
			await withdrawApplication();
			await participant.refresh();
			confirming = false;
		} catch {
			withdrawError = d.withdraw.failed.replace('{email}', EMAILS.registrations);
		} finally {
			withdrawing = false;
		}
	}
</script>

<svelte:head>
	<title>{name ? d.greeting(name) : t.meta.title} | Datathon FME</title>
</svelte:head>

<!-- 1. Where you are, in one screen -->
<section
	class="on-night relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-night text-white"
>
	<HeroCanvas label={t.hero.artAlt} />

	<!-- The nav and the greeting need a floor to sit on: the terrain is at its
	     brightest exactly where they sit. -->
	<div
		class="pointer-events-none absolute inset-0 -z-0 bg-[linear-gradient(180deg,rgba(4,10,11,0.55)_0%,rgba(4,10,11,0.05)_38%,rgba(4,10,11,0.75)_100%)]"
		aria-hidden="true"
	></div>

	<PortalNav tone="night" name={participant.fullName} />

	<!--
		Everything that answers "where am I and what do I do next" now sits in the
		first screen, which is what it is for. The phase used to open a second
		section below the fold, so the answer was one scroll away from the question.

		The actions appear once. They used to be repeated four times down this page
		— hero, phase, logistics heading and close — which is the same offer made
		four times rather than a page with four things on it.
	-->
	<div
		class="shell relative z-10 flex flex-1 flex-col items-center justify-center py-10 text-center sm:py-12"
	>
		<Badge icon={verified ? 'shield-check' : 'shield-off'} tone="neutral">
			{verified ? d.account.verified : withdrawn ? d.account.withdrawn : d.account.unverified}
		</Badge>

		<!-- The only heading on the site whose text is data rather than copy. A
		     long name has to wrap and, failing that, break: at this scale one
		     unbreakable word runs off both edges of the screen. -->
		<h1 class="type-hero mt-6 max-w-full [overflow-wrap:anywhere] text-balance">
			{name ? d.greeting(name) : d.greetingAnonymous}
		</h1>

		{#if participant.team?.record.name}
			<!-- `type-hero` sets leading below 1, so the descenders reach past the line
			     box and a 16px gap reads as almost none. -->
			<p class="kicker mt-6 text-teal-500">{d.teamLine(participant.team.record.name)}</p>
		{/if}

		{#if withdrawn}
			<!-- Nothing left to do, so nothing is offered: no phase, no buttons. -->
			<p class="text-cooling type-section mt-6 max-w-3xl text-balance">{d.withdraw.done}</p>
		{:else}
			<p class="text-cooling type-section mt-6 max-w-3xl text-balance">
				{copy.statement}
			</p>

			<div class="mt-10 w-full max-w-xl">
				<p class="kicker text-white/55">{d.phases.label}</p>

				<p class="mt-3 flex flex-wrap items-baseline justify-center gap-x-4 gap-y-1">
					<span
						class="text-[clamp(2rem,5vw,3rem)] leading-none font-normal tracking-[-0.05em] text-teal-500 tabular-nums"
					>
						{String(phaseNumber(phase)).padStart(2, '0')}
					</span>
					<span class="text-[clamp(1.05rem,2.4vw,1.5rem)] tracking-[-0.02em]">{copy.step}</span>
				</p>

				<div
					class="mt-6 h-[5px] w-full overflow-hidden rounded-full bg-white/15"
					role="progressbar"
					aria-valuenow={phaseNumber(phase)}
					aria-valuemin="1"
					aria-valuemax={PHASES.length}
					aria-label={d.phases.label}
				>
					<div
						class="h-full rounded-full bg-[linear-gradient(90deg,#b1def2_0%,#0cbcc2_100%)] transition-[width] duration-700 ease-out-expo"
						style="width: {phaseProgress(phase) * 100}%"
					></div>
				</div>
			</div>

			<div class="mt-9 flex flex-wrap justify-center gap-3">
				{#each actions as action, index (action.href)}
					<Pill href={action.href} variant={index === 0 ? 'light' : 'outline-light'}>
						{d.actions[action.label]}
					</Pill>
				{/each}
			</div>

			{#if canWithdraw(participant.status)}
				<div class="mt-8 max-w-md text-[0.875rem]" aria-live="polite">
					{#if confirming}
						<div
							class="rounded-card border border-white/15 bg-night/70 p-5 text-left backdrop-blur-md"
							role="group"
							aria-labelledby="withdraw-title"
						>
							<p id="withdraw-title" class="text-[1rem] font-medium text-white">
								{d.withdraw.title}
							</p>
							<p class="mt-2 leading-[1.5] text-white/70">{d.withdraw.body}</p>
							{#if withdrawError}
								<p class="mt-3 text-danger-night" role="alert">{withdrawError}</p>
							{/if}
							<div class="mt-4 flex flex-wrap gap-2.5">
								<button
									bind:this={confirmButton}
									type="button"
									onclick={withdraw}
									disabled={withdrawing}
									class="inline-flex h-10 items-center rounded-full bg-danger-night px-5 font-medium text-night transition-opacity hover:opacity-90 disabled:opacity-50"
								>
									{withdrawing ? d.withdraw.busy : d.withdraw.confirm}
								</button>
								<Pill
									variant="outline-light"
									size="sm"
									onclick={() => (confirming = false)}
									disabled={withdrawing}
								>
									{d.withdraw.cancel}
								</Pill>
							</div>
						</div>
					{:else}
						<p class="text-white/55">
							{d.withdraw.ask}
							<button
								type="button"
								onclick={() => (confirming = true)}
								class="ml-1 text-white/80 underline decoration-white/35 underline-offset-[3px] transition-colors hover:text-white hover:decoration-white"
							>
								{d.withdraw.link}
							</button>
						</p>
					{/if}
				</div>
			{/if}
		{/if}
	</div>
</section>

<!-- 2. Practical things -->
<section class="bg-paper py-[clamp(3.5rem,8vw,7rem)]">
	<div class="shell grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
		<div>
			<h2 class="text-cooling type-section">
				{d.logistics.title}
			</h2>
		</div>
		<p class="measure text-[0.9375rem] leading-relaxed text-slate">{d.logistics.intro}</p>
	</div>

	<div class="shell mt-[clamp(2.5rem,6vw,4.5rem)] grid gap-4 sm:grid-cols-2">
		<!-- Real destination: the venue opens in the visitor's own map app. The
		     same map as the landing's "On?" tile, darkened from the bottom so the
		     words sit on it rather than on the streets. -->
		<a
			href={VENUE.mapUrl}
			target="_blank"
			rel="noreferrer"
			class="rounded-card group relative flex min-h-[15rem] flex-col justify-end overflow-hidden bg-night p-6 text-white transition-transform duration-300 ease-out-expo hover:-translate-y-0.5"
		>
			<VenueMap alt={t.factsheet.where.mapAlt} />
			<span
				class="pointer-events-none absolute inset-0 bg-gradient-to-t from-night/90 via-night/35 via-45% to-transparent to-75%"
				aria-hidden="true"
			></span>
			<span class="relative flex items-start justify-between gap-4">
				<span>
					<span class="block text-[1.5rem] tracking-[-0.02em]">{d.logistics.map.title}</span>
					<span class="mt-2 block text-[0.875rem] text-white/75">{d.logistics.map.body}</span>
					<span class="block text-[0.875rem] text-white/75">{VENUE.street}</span>
				</span>
				<span
					class="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-white/45 px-3.5 text-[0.8125rem] transition-colors group-hover:bg-white group-hover:text-night"
				>
					{d.logistics.map.action}
					<Icon name="arrow-up-right" size="0.9rem" />
				</span>
			</span>
		</a>

		<!-- The programme lives on the landing page; there is no file to download. -->
		<a
			href={landingSection('schedule')}
			class="group rounded-card flex min-h-[15rem] flex-col justify-end bg-paper-sunk p-6"
		>
			<p class="text-[1.5rem] tracking-[-0.02em] text-graphite">{d.logistics.schedule.title}</p>
			<p class="measure mt-2 text-[0.875rem] text-slate">{d.logistics.schedule.body}</p>
			<span class="kicker mt-5 flex items-center gap-2 text-slate group-hover:text-graphite">
				{d.logistics.schedule.action}
				<Icon name="arrow-right" size="0.9rem" />
			</span>
		</a>
	</div>

	<div class="shell mt-[clamp(4rem,10vw,8rem)] text-center">
		<p class="kicker text-slate">{d.closing.kicker}</p>
		<p
			class="text-cooling mx-auto mt-6 max-w-3xl text-[clamp(1.5rem,4vw,3rem)] leading-[1.08] font-normal tracking-[-0.035em] text-balance"
		>
			{d.closing.statement}
		</p>
	</div>
</section>

<SiteFooter />
