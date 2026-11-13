<script lang="ts">
	/**
	 * The frame the three staff screens sit in.
	 *
	 * Staff work is not participant work, and the shell says so before anything
	 * else does: a near-black bar across the top, the product's own `night`, so
	 * nobody confuses the back office with the portal they just came from. Below
	 * it the ground is the quiet `surface` the tool tokens were made for — one
	 * accent, no wash, no gradient. The participant surfaces are the brand; this
	 * is the instrument.
	 *
	 * Routes come from `adminNav`, so adding a staff screen is one entry there.
	 */
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { adminNav } from '$lib/config/navigation';
	import { admin } from '$lib/content/admin';
	import { logout } from '$lib/utils/pocketbase';
	import { isVolunteer } from '$lib/stores/auth';
	import Icon from '$lib/components/landing/Icon.svelte';
	import Corner from './Corner.svelte';

	const nav = $derived(adminNav($isVolunteer));

	let bar = $state<HTMLElement | null>(null);

	/**
	 * A phone cannot fit three staff routes, so the bar scrolls — and a bar that
	 * scrolls has to open on the screen you are actually on, or the current tab
	 * sits half off the edge and reads as a rendering fault.
	 */
	$effect(() => {
		bar?.querySelector('[aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
	});
	// Centring still leaves a neighbour cut mid-word ("ndance"). On a phone the
	// bar's edges fade instead, so a cut tab reads as "more this way"; the
	// padding keeps the first and last tabs clear of the fade at either end.

	let {
		title,
		/** Trailing controls on the title row — counts, filters, a refresh. */
		actions,
		/** Set when the screen owns the whole viewport, like the scanner. */
		bare = false,
		children
	}: {
		title: string;
		actions?: Snippet;
		bare?: boolean;
		children: Snippet;
	} = $props();
</script>

<div class="flex min-h-screen flex-col bg-surface text-ink">
	<header class="sticky top-0 z-30 bg-night text-white/70">
		<div class="mx-auto flex h-14 w-full max-w-[80rem] items-center gap-1 px-4 sm:px-6">
			<span class="mr-3 shrink-0 text-[0.9375rem] font-medium text-white">
				{admin.nav.label}
			</span>

			<nav
				bind:this={bar}
				aria-label={admin.nav.label}
				class="-mx-1 flex min-w-0 flex-1 gap-0.5 overflow-x-auto px-1 max-sm:-mx-3 max-sm:scroll-px-4 max-sm:px-4 max-sm:[mask-image:linear-gradient(to_right,transparent,black_1rem,black_calc(100%-1rem),transparent)]"
			>
				{#each nav as item (item.href)}
					{@const current =
						page.url.pathname === item.href || page.url.pathname.startsWith(`${item.href}/`)}
					<a
						href={item.href}
						aria-current={current ? 'page' : undefined}
						class="shrink-0 rounded-md px-3 py-1.5 text-[0.875rem] max-sm:inline-flex max-sm:min-h-11 max-sm:items-center whitespace-nowrap transition-colors duration-150 hover:bg-white/10 hover:text-white aria-[current]:bg-white aria-[current]:text-night"
					>
						{item.label}
					</a>
				{/each}
			</nav>

			<button
				type="button"
				onclick={() => logout('/admin-login')}
				class="ml-2 flex shrink-0 items-center gap-2 rounded-md px-2.5 py-1.5 max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center text-[0.875rem] transition-colors duration-150 hover:bg-white/10 hover:text-white"
			>
				<Icon name="log-out" size="1rem" />
				<span class="hidden sm:inline">{admin.nav.signOut}</span>
			</button>
		</div>
	</header>

	<Corner />

	{#if bare}
		{@render children()}
	{:else}
		<div class="mx-auto w-full max-w-[80rem] flex-1 px-4 py-7 sm:px-6">
			<div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
				<h1 class="text-[1.5rem] leading-tight font-medium tracking-[-0.02em]">{title}</h1>
				{#if actions}
					<div class="flex flex-wrap items-center gap-2">{@render actions()}</div>
				{/if}
			</div>

			<div class="mt-6">{@render children()}</div>
		</div>
	{/if}
</div>
