<script lang="ts">
	/**
	 * The black slab: what the event is, then the three questions everyone asks
	 * before deciding — where, when, who.
	 *
	 * Each answer gets a real artefact rather than an icon. The map is a genuine
	 * OpenStreetMap crop of the Campus Sud block (`VenueMap`). The calendar is
	 * computed from the confirmed dates, not drawn, so it cannot drift from them.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { EVENT, VENUE, REGISTRATION_OPEN, REGISTRATION_ANNOUNCEMENTS } from '$lib/config/site';
	import { CALENDAR_PATH } from '$lib/calendar';
	import { registration } from '$lib/stores/registration.svelte';
	import Icon from './Icon.svelte';
	import VenueMap from './VenueMap.svelte';

	const t = $derived(locale.t);

	$effect(() => registration.ask());

	/** Monday-first month grid, with the neighbouring months' days dimmed. */
	function monthGrid(year: number, month: number) {
		const first = new Date(Date.UTC(year, month, 1));
		const lead = (first.getUTCDay() + 6) % 7; // Sunday is 0; we want Monday first
		const cells: { day: number; inMonth: boolean }[] = [];
		const prevLength = new Date(Date.UTC(year, month, 0)).getUTCDate();
		for (let i = lead; i > 0; i--) cells.push({ day: prevLength - i + 1, inMonth: false });
		const length = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
		for (let d = 1; d <= length; d++) cells.push({ day: d, inMonth: true });
		for (let d = 1; cells.length % 7 !== 0; d++) cells.push({ day: d, inMonth: false });
		return cells;
	}

	const cells = monthGrid(EVENT.year, EVENT.month);
	const isEventDay = (c: { day: number; inMonth: boolean }) =>
		c.inMonth && (EVENT.days as readonly number[]).includes(c.day);
</script>

<section class="px-[clamp(0.75rem,1.6vw,1.5rem)]">
	<div
		class="on-night mx-auto max-w-[var(--shell)] rounded-[clamp(1.25rem,2.6vw,2.5rem)] bg-night px-[clamp(1.5rem,6.4vw,6rem)] py-[clamp(2.75rem,6vw,5rem)] text-white"
	>
		<!-- No visible label: the lead says what this slab is. The heading stays for
		     screen readers, so the where/when/who headings below keep a parent. -->
		<h2 class="sr-only">{t.factsheet.kicker}</h2>

		<!-- Centred on the slab's axis, the same one the where/when/who columns below
		     are centred on: flush left, a one-column block left the right half empty. -->
		<div class="flex flex-col items-center gap-8 text-center">
			<p
				class="text-cooling max-w-[52rem] text-[clamp(1.35rem,3vw,2.75rem)] leading-[1.14] font-normal tracking-[-0.028em] text-balance"
			>
				{t.factsheet.lead}
			</p>

			<div class="flex max-w-[34rem] flex-col items-center gap-4">
				<p class="text-[0.9375rem] leading-[1.55] text-white/55">
					{!REGISTRATION_OPEN
						? t.factsheet.asideSoon
						: registration.waitlist
							? t.factsheet.asideWaitlist
							: t.factsheet.aside}
				</p>
				<a
					href={REGISTRATION_OPEN ? '/login' : REGISTRATION_ANNOUNCEMENTS}
					target={REGISTRATION_OPEN ? undefined : '_blank'}
					rel={REGISTRATION_OPEN ? undefined : 'noreferrer'}
					class="inline-flex items-center gap-1.5 text-[0.875rem] font-medium text-white transition-colors hover:text-teal-500"
				>
					{!REGISTRATION_OPEN
						? t.factsheet.asideSoonCta
						: registration.waitlist
							? t.registration.waitlistNudge
							: t.factsheet.asideCta}
					<Icon name="arrow-up-right" size="0.9rem" />
				</a>
			</div>
		</div>

		<div class="mt-12 grid gap-10 sm:mt-16 md:grid-cols-3 md:gap-0 md:divide-x md:divide-white/12">
			<!-- Where -->
			<div class="flex flex-col items-center px-0 text-center md:px-6">
				<h3 class="text-[0.9375rem] font-semibold">{t.factsheet.where.title}</h3>
				<a
					href={VENUE.mapUrl}
					target="_blank"
					rel="noreferrer"
					class="group relative mt-6 block aspect-[250/260] w-full max-w-[15.6rem] overflow-hidden rounded-tile ring-1 ring-white/12"
				>
					<VenueMap alt={t.factsheet.where.mapAlt} />
				</a>
				<p class="mt-6 max-w-[16rem] text-[0.875rem] leading-[1.45] text-white/80">
					{t.factsheet.where.primary}
				</p>
				<p class="mt-4 text-[0.875rem] text-white/50">{t.factsheet.where.secondary}</p>
			</div>

			<!-- When -->
			<div class="flex flex-col items-center px-0 text-center md:px-6">
				<h3 class="text-[0.9375rem] font-semibold">{t.factsheet.when.title}</h3>
				<!-- The calendar is the way to save the date: it opens the event file, which a
				     phone hands straight to its calendar app. A full page load, not the
				     client router, because the file is not a page. -->
				<a
					href={CALENDAR_PATH}
					data-sveltekit-reload
					aria-label={t.factsheet.when.addToCalendar}
					title={t.factsheet.when.addToCalendar}
					class="group mt-6 block w-full max-w-[15.6rem] rounded-tile bg-night-raised p-4 text-left ring-1 ring-white/12 transition-shadow duration-300 hover:ring-white/35"
				>
					<p class="mb-3 flex items-center justify-between text-[0.875rem] font-medium">
						{t.factsheet.when.monthLabel}
						<span
							class="text-white/45 transition-colors duration-300 group-hover:text-teal-500"
							aria-hidden="true"><Icon name="download" size="0.95rem" /></span
						>
					</p>
					<!-- 0.75rem is the project's 11px floor (see .kicker in app.css); it was
					     0.625rem (10px), unreadable at this size. The dimmed states (the
					     weekday row and days outside the month) were below 4.5:1 against
					     this card's `night-raised` background — raised just enough to pass
					     while staying visibly lighter than the in-month days. The event-day
					     mark used the same blue as the map pin, which only reached 4.0:1
					     with white on it; darkened one step to clear 4.5:1. -->
					<div class="grid grid-cols-7 gap-y-1 text-center text-[0.75rem] tabular-nums">
						{#each t.factsheet.when.weekdays as day (day)}
							<abbr class="pb-1 text-white/50 no-underline">{day}</abbr>
						{/each}
						{#each cells as cell, i (i)}
							{#if isEventDay(cell)}
								<span
									class="mx-auto grid size-[1.4rem] place-items-center rounded-full bg-[#1f5fd6] font-medium text-white"
									aria-label={t.factsheet.when.selectedLabel(String(cell.day))}
								>
									{String(cell.day).padStart(2, '0')}
								</span>
							{:else}
								<span
									class="mx-auto grid size-[1.4rem] place-items-center {cell.inMonth
										? 'text-white/70'
										: 'text-white/50'}"
								>
									{String(cell.day).padStart(2, '0')}
								</span>
							{/if}
						{/each}
					</div>
				</a>
				<p class="mt-6 max-w-[16rem] text-[0.875rem] leading-[1.45] text-white/80">
					{t.factsheet.when.primary}
				</p>
				<p class="mt-4 text-[0.875rem] text-white/50">{t.factsheet.when.secondary}</p>
			</div>

			<!-- Who -->
			<div class="flex flex-col items-center px-0 text-center md:px-6">
				<h3 class="text-[0.9375rem] font-semibold">{t.factsheet.who.title}</h3>
				<div
					class="mt-6 grid aspect-[250/260] w-full max-w-[15.6rem] place-items-center rounded-tile bg-night-raised ring-1 ring-white/12"
				>
					<svg
						viewBox="0 0 120 120"
						class="w-[62%]"
						fill="none"
						stroke="url(#globe-ramp)"
						stroke-width="2.4"
						aria-hidden="true"
					>
						<defs>
							<linearGradient id="globe-ramp" x1="0" y1="0" x2="1" y2="1">
								<stop offset="0" stop-color="#2f7bf6" />
								<stop offset="0.55" stop-color="#0cbcc2" />
								<stop offset="1" stop-color="#b1def2" />
							</linearGradient>
						</defs>
						<circle cx="60" cy="60" r="46" />
						<ellipse cx="60" cy="60" rx="18" ry="46" />
						<ellipse cx="60" cy="60" rx="36" ry="46" />
						<path d="M14 60h92M22 36h76M22 84h76" />
						<path d="M60 14v92" />
					</svg>
				</div>
				<p class="mt-6 max-w-[16rem] text-[0.875rem] leading-[1.45] text-white/80">
					{t.factsheet.who.primary}
				</p>
				<p class="mt-4 text-[0.875rem] text-white/50">{t.factsheet.who.secondary}</p>
			</div>
		</div>
	</div>
</section>
