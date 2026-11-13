<script lang="ts">
	/**
	 * The floating nav pill.
	 *
	 * The comp only ever shows it over the black hero, so the treatment for the
	 * rest of the page is decided here: it stays the same dark pill and simply
	 * gains opacity once it is over white, rather than becoming a second design.
	 * The unscrolled opacity was 60%, which over a white page (the legal pages
	 * have no hero to sit on) composites to a mid-grey that only gave the white
	 * link text 3.2:1. 80% keeps the same glass pill and clears 4.5:1 there,
	 * and is visually unchanged over the dark hero where it already passed.
	 *
	 * Below `lg` the link row does not fit, so it moves into a sheet. The pill
	 * itself, the wordmark and the primary action never move.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { locale } from '$lib/i18n/index.svelte';
	import { ANCHORS, landingSection } from '$lib/config/site';
	import Icon from './Icon.svelte';
	import LocaleSwitch from './LocaleSwitch.svelte';
	import Pill from './Pill.svelte';
	import RegisterCta from './RegisterCta.svelte';
	import PlacesBanner from './PlacesBanner.svelte';

	let scrolled = $state(false);
	let open = $state(false);
	let sheet = $state<HTMLDivElement | null>(null);

	const t = $derived(locale.t);
	const links = $derived([
		{ href: landingSection('sponsors'), label: t.nav.sponsors },
		{ href: landingSection('schedule'), label: t.nav.schedule },
		{ href: landingSection('about'), label: t.nav.about },
		{ href: landingSection('contribute'), label: t.nav.contribute },
		{ href: landingSection('volunteers'), label: t.nav.volunteers },
		{ href: landingSection('faq'), label: t.nav.faq },
		{ href: landingSection('contact'), label: t.nav.contact }
	]);

	onMount(() => {
		const onScroll = () => (scrolled = window.scrollY > 24);
		onScroll();
		window.addEventListener('scroll', onScroll, { passive: true });
		return () => window.removeEventListener('scroll', onScroll);
	});

	// The sheet is a dialog in everything but name: escape closes it, and the page
	// behind it must not scroll while it is open.
	$effect(() => {
		if (!open) return;
		const onKey = (e: KeyboardEvent) => e.key === 'Escape' && (open = false);
		document.addEventListener('keydown', onKey);
		document.body.style.overflow = 'hidden';
		sheet?.focus();
		return () => {
			document.removeEventListener('keydown', onKey);
			document.body.style.overflow = '';
		};
	});

	/**
	 * The nav's magnifier is the FAQ search; there is nothing else to search. The
	 * nav also sits on the legal pages, where the FAQ is a page away.
	 */
	async function toFaq() {
		open = false;
		if (!document.getElementById(ANCHORS.faq)) await goto(landingSection('faq'));
		document.getElementById(ANCHORS.faq)?.scrollIntoView({ behavior: 'smooth' });
		window.setTimeout(
			() => document.getElementById('faq-search')?.focus({ preventScroll: true }),
			620
		);
	}
</script>

<header class="on-night pointer-events-none fixed inset-x-0 top-0 z-50">
	<PlacesBanner />
	<div class="px-[var(--gutter)] pt-4 sm:pt-6">
		<nav
			aria-label={t.nav.home}
			class="pointer-events-auto mx-auto flex h-14 max-w-[calc(var(--shell)-2*var(--gutter))] items-center gap-2 rounded-full px-3 pr-2 backdrop-blur-xl transition-[background-color,box-shadow] duration-300 sm:h-[4.375rem] sm:px-6 sm:pr-3 {scrolled
				? 'bg-[#080d0ee6] shadow-[0_18px_50px_-28px_rgba(0,0,0,0.9)]'
				: 'bg-[#121616cc]'}"
		>
			<a
				href={landingSection('top')}
				class="mr-1 shrink-0 rounded-full px-1 text-[0.9375rem] font-semibold tracking-[-0.02em] text-white sm:mr-4 sm:text-lg xl:text-xl"
			>
				Datathon&nbsp;FME
			</a>

			<ul class="hidden min-w-0 flex-1 items-center gap-1 lg:flex">
				{#each links as link (link.href)}
					<li>
						<a
							href={link.href}
							class="rounded-full px-3 py-2 text-[0.8125rem] text-white/70 transition-colors hover:text-white xl:text-[0.875rem]"
						>
							{link.label}
						</a>
					</li>
				{/each}
			</ul>

			<div class="ml-auto flex items-center gap-1 sm:gap-2">
				<button
					type="button"
					onclick={toFaq}
					aria-label={t.nav.searchLabel}
					class="hidden size-9 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white sm:inline-flex"
				>
					<Icon name="search" size="1.15rem" />
				</button>

				<LocaleSwitch class="mr-1 hidden sm:inline-flex" />

				<RegisterCta variant="light" size="sm" account />

				<button
					type="button"
					onclick={() => (open = !open)}
					aria-expanded={open}
					aria-label={open ? t.nav.closeMenu : t.nav.openMenu}
					class="inline-flex size-10 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 lg:hidden"
				>
					<Icon name={open ? 'close' : 'menu'} size="1.35rem" />
				</button>
			</div>
		</nav>
	</div>
</header>

{#if open}
	<div
		bind:this={sheet}
		tabindex="-1"
		class="on-night fixed inset-0 z-40 overflow-y-auto bg-night/97 px-[var(--gutter)] pt-28 pb-16 backdrop-blur-xl outline-none lg:hidden"
	>
		<ul class="mx-auto flex max-w-md flex-col">
			{#each links as link (link.href)}
				<li class="border-b border-white/10">
					<a
						href={link.href}
						onclick={() => (open = false)}
						class="block py-4 text-2xl font-medium tracking-[-0.02em] text-white"
					>
						{link.label}
					</a>
				</li>
			{/each}
		</ul>

		<div class="mx-auto mt-8 flex max-w-md flex-col gap-3">
			<RegisterCta variant="light" account class="w-full" />
			<Pill variant="outline-light" onclick={() => locale.toggle()} class="w-full">
				{locale.otherLabel}
			</Pill>
		</div>
	</div>
{/if}
