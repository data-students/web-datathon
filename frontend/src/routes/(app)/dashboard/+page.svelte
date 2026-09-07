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
	import { phaseActions, phaseNumber, phaseProgress, PHASES } from '$lib/config/participant';
	import { VENUE } from '$lib/config/site';
	import { UsersStatusOptions } from '$lib/utils/pocketbase-types';
	import HeroCanvas from '$lib/components/landing/HeroCanvas.svelte';
	import SponsorWall from '$lib/components/landing/SponsorWall.svelte';
	import SiteFooter from '$lib/components/landing/SiteFooter.svelte';
	import PortalNav from '$lib/components/portal/PortalNav.svelte';
	import Badge from '$lib/components/portal/Badge.svelte';
	import Pill from '$lib/components/landing/Pill.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	const t = $derived(locale.t);
	const d = $derived(t.portal);

	const phase = $derived(participant.phase);
	const copy = $derived(d.phases[phase]);
	const actions = $derived(phaseActions[phase]);
	const name = $derived(participant.firstName);
	const verified = $derived(participant.status === UsersStatusOptions.VERIFIED);
</script>

<svelte:head>
	<title>{name ? d.greeting(name) : t.meta.title} — Datathon FME</title>
</svelte:head>

<!-- 1. The terrain, and who you are on it -->
<section
	class="on-night relative isolate flex min-h-[46rem] flex-col overflow-hidden bg-night text-white lg:min-h-[100svh]"
>
	<HeroCanvas label={t.hero.artAlt} />

	<!-- The wordmark and the greeting need a floor to sit on; the terrain is
	     brightest at the top left, which is exactly where the hint card goes. -->
	<div
		class="pointer-events-none absolute inset-0 -z-0 bg-[linear-gradient(180deg,rgba(4,10,11,0.55)_0%,rgba(4,10,11,0.05)_38%,rgba(4,10,11,0.75)_100%)]"
		aria-hidden="true"
	></div>

	<PortalNav tone="night" name={participant.fullName} />

	<div class="shell relative z-10 pt-6">
		<p class="rounded-tile max-w-sm bg-night/45 p-4 backdrop-blur-md">
			<span class="kicker block text-teal-500">{copy.step}</span>
			<span class="mt-2 block text-[0.9375rem] leading-snug text-white/85">{copy.hint}</span>
		</p>
	</div>

	<div
		class="shell relative z-10 flex flex-1 flex-col items-center justify-center py-12 text-center sm:py-16"
	>
		<Badge icon={verified ? 'shield-check' : 'shield-off'} tone="neutral">
			{verified ? d.account.verified : d.account.unverified}
		</Badge>

		<h1
			class="mt-7 text-[clamp(2.75rem,11vw,7rem)] leading-[0.95] font-semibold tracking-[-0.045em]"
		>
			{name ? d.greeting(name) : d.greetingAnonymous}
		</h1>

		{#if participant.team?.record.name}
			<p class="kicker mt-4 text-teal-500">{d.teamLine(participant.team.record.name)}</p>
		{/if}

		<p class="mt-5 max-w-xl text-[clamp(1rem,2.2vw,1.25rem)] text-white/85 text-balance">
			{copy.lead}
		</p>

		<div class="mt-8 flex flex-wrap justify-center gap-3">
			{#each actions as action, index (action.href)}
				<Pill href={action.href} variant={index === 0 ? 'light' : 'outline-light'}>
					{d.actions[action.label]}
				</Pill>
			{/each}
		</div>
	</div>
</section>

<!-- 2. Where you are in the competition -->
<section class="on-night bg-night text-white">
	<div class="shell py-[clamp(3rem,6vw,5.5rem)] text-center">
		<p
			class="text-cooling mx-auto max-w-4xl text-[clamp(1.5rem,4.4vw,3.4rem)] leading-[1.08] font-normal tracking-[-0.035em] text-balance"
		>
			{copy.statement}
		</p>
	</div>

	<div class="shell pb-[clamp(3rem,6vw,5rem)]">
		<p class="kicker text-white/55">{d.phases.label}</p>
		<p class="mt-2 text-[0.9375rem] text-white/70">{d.phases.position(name)}</p>

		<div class="mt-5 flex flex-wrap items-end justify-between gap-6">
			<p class="flex items-baseline gap-4">
				<span
					class="text-[clamp(2.25rem,6vw,3.5rem)] leading-none font-semibold tracking-[-0.05em] text-teal-500 tabular-nums"
				>
					{String(phaseNumber(phase)).padStart(2, '0')}
				</span>
				<span class="text-[clamp(1.1rem,2.6vw,1.6rem)] tracking-[-0.02em]">{copy.step}</span>
			</p>

			<div class="flex flex-wrap gap-2">
				{#each actions as action, index (action.href)}
					<Pill href={action.href} size="sm" variant={index === 0 ? 'light' : 'outline-light'}>
						{d.actions[action.label]}
					</Pill>
				{/each}
			</div>
		</div>

		<div
			class="mt-8 h-[5px] w-full overflow-hidden rounded-full bg-white/15"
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

	<SponsorWall tone="night" />
</section>

<!-- 3. Practical things -->
<section class="bg-paper py-[clamp(3.5rem,8vw,7rem)]">
	<div class="shell grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
		<div>
			<h2
				class="text-cooling text-[clamp(1.75rem,3.4vw,3rem)] leading-[1.05] font-medium tracking-[-0.03em]"
			>
				{d.logistics.title}
			</h2>
			<div class="mt-7">
				<Pill href={actions[0].href} variant="outline" size="sm">
					{d.actions[actions[0].label]}
				</Pill>
			</div>
		</div>
		<p class="measure text-[0.9375rem] leading-relaxed text-slate">{d.logistics.intro}</p>
	</div>

	<div class="shell mt-[clamp(2.5rem,6vw,4.5rem)] grid gap-4 sm:grid-cols-2">
		<!-- Real destination: the venue opens in the visitor's own map app. -->
		<a
			href={VENUE.mapUrl}
			target="_blank"
			rel="noreferrer"
			class="rounded-card group relative flex min-h-[15rem] flex-col justify-end overflow-hidden bg-night p-6 text-white transition-transform duration-300 ease-out-expo hover:-translate-y-0.5"
		>
			<span
				class="absolute inset-0 bg-[radial-gradient(120%_90%_at_75%_15%,rgba(12,188,194,0.35)_0%,rgba(4,10,11,0)_60%)]"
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

		<!-- No programme has been published, so this states the weekend's shape
		     and says so, rather than offering a download that does not exist. -->
		<div class="rounded-card flex min-h-[15rem] flex-col justify-end bg-paper-sunk p-6">
			<p class="text-[1.5rem] tracking-[-0.02em] text-graphite">{d.logistics.schedule.title}</p>
			<p class="measure mt-2 text-[0.875rem] text-slate">{d.logistics.schedule.body}</p>
			<p class="kicker mt-5 flex items-center gap-2 text-slate">
				<span class="size-1.5 rounded-full bg-teal-700" aria-hidden="true"></span>
				{d.logistics.schedule.pending}
			</p>
		</div>
	</div>

	<div class="shell mt-[clamp(4rem,10vw,8rem)] text-center">
		<p class="kicker text-slate">{d.closing.kicker}</p>
		<p
			class="text-cooling mx-auto mt-6 max-w-3xl text-[clamp(1.5rem,4vw,3rem)] leading-[1.08] font-normal tracking-[-0.035em] text-balance"
		>
			{d.closing.statement}
		</p>
		<div class="mt-8 flex flex-wrap justify-center gap-3">
			{#each actions as action, index (action.href)}
				<Pill href={action.href} variant={index === 0 ? 'outline' : 'dark'} size="sm">
					{d.actions[action.label]}
				</Pill>
			{/each}
		</div>
	</div>
</section>

<SiteFooter />
