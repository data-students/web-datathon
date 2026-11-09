<script lang="ts">
	/**
	 * The one ask the landing makes, wherever it makes it.
	 *
	 * Open, it signs a visitor up — or, with `account`, takes somebody who already
	 * has an account to it. Closed, there is nothing to sign up to yet, so it says
	 * that and sends the visitor to where the opening will be announced, marked as
	 * leaving the site. Once the places are gone (`registration.waitlist`, the
	 * server's answer) every sign-up button asks the visitor onto the waitlist
	 * instead, whatever label the call site gave it: the banner saying the places
	 * are gone and a button below saying "sign up" would contradict each other.
	 * Deciding this once keeps every call site from re-deriving
	 * which state the event is in.
	 */
	import type { ComponentProps } from 'svelte';
	import { locale } from '$lib/i18n/index.svelte';
	import { REGISTRATION_OPEN, REGISTRATION_ANNOUNCEMENTS } from '$lib/config/site';
	import { isLoggedIn } from '$lib/stores/auth';
	import { registration } from '$lib/stores/registration.svelte';
	import Icon from './Icon.svelte';
	import Pill from './Pill.svelte';

	let {
		label,
		account = false,
		...pill
	}: {
		/** What the open button says. Defaults to the nav's sign-up label. */
		label?: string;
		/** Swap to the account screen for a visitor who is already signed in. */
		account?: boolean;
	} & Omit<ComponentProps<typeof Pill>, 'href' | 'children'> = $props();

	const t = $derived(locale.t);

	$effect(() => registration.ask());

	const openLabel = $derived(
		registration.waitlist
			? account
				? t.registration.waitlistShort
				: t.registration.waitlistNudge
			: (label ?? t.nav.register)
	);
</script>

{#if !REGISTRATION_OPEN}
	<Pill {...pill} href={REGISTRATION_ANNOUNCEMENTS} target="_blank" rel="noreferrer">
		{t.registration.soon}
		<Icon name="arrow-up-right" size="0.95em" />
		<span class="sr-only">{t.registration.soonHint}</span>
	</Pill>
{:else if account && $isLoggedIn}
	<Pill {...pill} href="/dashboard">{t.nav.dashboard}</Pill>
{:else}
	<Pill {...pill} href="/login">{openLabel}</Pill>
{/if}
