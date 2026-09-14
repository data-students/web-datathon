<script lang="ts">
	/**
	 * The frame every inner participant screen sits in.
	 *
	 * The comps open each of them the same way: a teal wash at the top that has
	 * dissolved into paper by the time the first card starts, the nav and the page
	 * title riding on that wash, then a two-column body — a sidebar of grouped
	 * panels beside a stack of cards — and the site footer closing it.
	 *
	 * `sections` are the in-page anchors the sidebar lists. Below `md` the sidebar
	 * is not a drawer: it becomes the comp's scrolling chip row directly under the
	 * title, which is where a thumb can reach it.
	 */
	import type { Snippet } from 'svelte';
	import { locale } from '$lib/i18n/index.svelte';
	import { participantNav } from '$lib/config/navigation';
	import { isVerified } from '$lib/stores/auth';
	import { logout } from '$lib/utils/pocketbase';
	import Icon from '$lib/components/landing/Icon.svelte';
	import PortalNav from './PortalNav.svelte';
	import SiteFooter from '$lib/components/landing/SiteFooter.svelte';

	export interface Section {
		id: string;
		label: string;
	}

	let {
		title,
		name = '',
		sections = [],
		sidebar = true,
		lead,
		children
	}: {
		title: string;
		name?: string;
		/** In-page anchors. The cards stay stacked; these jump between them. */
		sections?: readonly Section[];
		/**
		 * The first-run wizard drops it, as the comp does: that screen has one
		 * job and every other door is a way to leave it half-finished.
		 */
		sidebar?: boolean;
		/** Optional band under the title — the wizard's step counter and bar. */
		lead?: Snippet;
		children: Snippet;
	} = $props();

	const t = $derived(locale.t);

	/**
	 * Which card the reader is actually looking at. An anchor list that does not
	 * follow the scroll is a list of links, not a position indicator — and on the
	 * Equip screen, where five cards stack, position is the useful part.
	 */
	let active = $state('');

	$effect(() => {
		if (sections.length < 2) return;

		const targets = sections
			.map((section) => document.getElementById(section.id))
			.filter((node): node is HTMLElement => !!node);

		if (!targets.length) return;

		const observer = new IntersectionObserver(
			(entries) => {
				const visible = entries
					.filter((entry) => entry.isIntersecting)
					.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
				if (visible) active = visible.target.id;
			},
			// Only the band under the sticky sidebar counts as "here".
			{ rootMargin: '-12% 0px -70% 0px', threshold: 0 }
		);

		targets.forEach((node) => observer.observe(node));
		return () => observer.disconnect();
	});

	const profileItems = $derived(
		participantNav.filter(
			(item) => item.group === 'profile' && (item.requires !== 'verified' || $isVerified)
		)
	);
</script>

<div class="relative min-h-screen">
	<!-- The wash. Mirrors the footer's dissolve, so a screen opens and closes on
	     the same gradient — including the part DESIGN.md is explicit about: the
	     footer is "finished by 180px so every word in it sits on solid teal".
	     This one used to start dissolving at 90px and reach #9adae1 by 230px,
	     which is exactly where the title and the step counter sit; white on that
	     measured 2.37:1 and 1.67:1. It now holds a deep teal past the header and
	     dissolves below it, so the type keeps the ground it was drawn for. -->
	<div
		class="absolute inset-x-0 top-0 -z-10 h-[520px] bg-[linear-gradient(180deg,#1b7a76_0px,#1f8288_300px,#4bb0bc_380px,#9adae1_440px,#e4f7f8_490px,#ffffff_520px)]"
		aria-hidden="true"
	></div>

	<PortalNav {name} />

	<header class="shell pt-9 pb-7">
		<h1
			class="text-[clamp(1.9rem,4.5vw,3rem)] leading-[1.05] font-medium tracking-[-0.035em] text-white"
		>
			{title}
		</h1>

		{#if lead}{@render lead()}{/if}

		{#if sidebar && sections.length > 1}
			<!-- The comp's chip row. It jumps between the stacked cards; it does
			     not hide any of them. -->
			<div class="relative mt-5 md:hidden">
				<div class="scroll-row flex gap-2 overflow-x-auto pb-1">
					{#each sections as section (section.id)}
						<a
							href="#{section.id}"
							aria-current={active === section.id ? 'true' : undefined}
							class="shrink-0 rounded-full border border-white/60 px-4 py-2 text-[0.8125rem] whitespace-nowrap text-white no-underline transition-colors aria-[current]:border-transparent aria-[current]:bg-white aria-[current]:text-teal-700"
						>
							{section.label}
						</a>
					{/each}
				</div>
			</div>
		{/if}
	</header>

	<div
		class="shell grid gap-7 pb-[clamp(3rem,8vw,6rem)] md:gap-8 {sidebar
			? 'md:grid-cols-[13.5rem_1fr]'
			: ''}"
	>
		<!-- Sidebar. Sticky so a long form does not leave the participant without
		     a way out of the screen. -->
		{#if sidebar}
			<aside class="hidden md:block">
				<div class="sticky top-6 flex flex-col gap-3">
					<nav
						class="rounded-tile bg-white/45 p-4 backdrop-blur-sm"
						aria-label={t.portal.nav.groups.profile}
					>
						<h2 class="kicker text-graphite/60">{t.portal.nav.groups.profile}</h2>

						{#if name}
							<p class="mt-3.5 flex items-center gap-2.5 text-[0.875rem] text-graphite">
								<span
									class="grid size-7 place-items-center rounded-full bg-teal-700/15 text-[0.75rem] font-medium text-teal-700"
									aria-hidden="true"
								>
									{name.slice(0, 1).toUpperCase()}
								</span>
								<span class="truncate">{name}</span>
							</p>
						{/if}

						<ul class="mt-3 flex flex-col gap-2.5">
							{#each profileItems as item (item.href)}
								<li>
									<a
										href={item.href}
										class="flex items-center gap-2.5 text-[0.875rem] text-graphite/85 transition-colors hover:text-teal-700"
									>
										<Icon name={item.icon} size="1rem" />
										{t.portal.nav[item.label]}
									</a>
								</li>
							{/each}
						</ul>
					</nav>

					{#if sections.length > 1}
						<nav class="rounded-tile bg-white/45 p-4 backdrop-blur-sm" aria-label={title}>
							<h2 class="kicker text-graphite/60">{t.portal.nav.groups.account}</h2>
							<ul class="mt-3 flex flex-col gap-1">
								{#each sections as section (section.id)}
									<li>
										<a
											href="#{section.id}"
											aria-current={active === section.id ? 'true' : undefined}
											class="-mx-2 block rounded-md px-2 py-1.5 text-[0.875rem] text-graphite/85 no-underline transition-colors hover:text-teal-700 aria-[current]:bg-white aria-[current]:font-medium aria-[current]:text-graphite"
										>
											{section.label}
										</a>
									</li>
								{/each}
							</ul>
						</nav>
					{/if}

					<div class="rounded-tile bg-white/45 p-4 backdrop-blur-sm">
						<h2 class="kicker text-graphite/60">{t.portal.nav.groups.settings}</h2>
						<button
							type="button"
							onclick={() => logout()}
							class="mt-3 flex items-center gap-2.5 text-[0.875rem] text-graphite/85 transition-colors hover:text-teal-700"
						>
							<Icon name="log-out" size="1rem" />
							{t.portal.nav.logout}
						</button>
					</div>
				</div>
			</aside>
		{/if}

		<!-- `.shell` already caps the width, and it beats a Tailwind max-w-* on the
		     same element, so the wizard's narrower column lives here. -->
		<main class="flex min-w-0 flex-col gap-6 {sidebar ? '' : 'mx-auto w-full max-w-2xl'}">
			{@render children()}
		</main>
	</div>

	<SiteFooter />
</div>

<style>
	/* The chip row keeps the design's own scrollbar rather than the platform's. */
	.scroll-row {
		scrollbar-width: thin;
		scrollbar-color: rgba(255, 255, 255, 0.5) transparent;
	}

	.scroll-row::-webkit-scrollbar {
		height: 4px;
	}

	.scroll-row::-webkit-scrollbar-thumb {
		background: rgba(255, 255, 255, 0.5);
		border-radius: 999px;
	}
</style>
