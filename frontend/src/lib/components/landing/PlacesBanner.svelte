<script lang="ts">
	/**
	 * The strip across the very top of the public site that says how places
	 * stand, and never how many — the count is ours to watch.
	 *
	 * While the last places are going (`FEW_PLACES_LEFT`) it says so and offers
	 * the sign-up; once the backend has gone to the waitlist it says that
	 * instead. Which of the two is the server's answer (`registration`), so the
	 * strip waits for it rather than say the wrong thing first.
	 *
	 * It sits on the brand's own teal: urgent by position, not by alarm, so the
	 * first thing on the page still belongs to the page.
	 *
	 * It is for people who could still sign up: somebody whose form is already
	 * in has nothing to hurry for. Dismissing it holds for the visit.
	 */
	import { onMount } from 'svelte';
	import { fly } from 'svelte/transition';
	import { locale } from '$lib/i18n/index.svelte';
	import { FEW_PLACES_LEFT, REGISTRATION_OPEN } from '$lib/config/site';
	import { registration } from '$lib/stores/registration.svelte';
	import { user } from '$lib/stores/auth';
	import { UsersStatusOptions, type UsersResponse } from '$lib/utils/pocketbase-types';
	import Icon from './Icon.svelte';

	const DISMISSED = 'places-banner-dismissed';
	let dismissed = $state(false);

	onMount(() => {
		try {
			dismissed = sessionStorage.getItem(DISMISSED) === '1';
		} catch {
			// Storage can be blocked; the strip then simply comes back next page.
		}
		registration.ask();
	});

	function dismiss() {
		dismissed = true;
		try {
			sessionStorage.setItem(DISMISSED, '1');
		} catch {
			// As above: nothing to remember it in, nothing lost.
		}
	}

	const t = $derived(locale.t.registration);

	/** Signed out, or signed in without a form sent: somebody who can still act. */
	const canStillApply = $derived(
		!$user ||
			($user.collectionName === 'users' &&
				(($user as UsersResponse).status ?? UsersStatusOptions.DRAFT) === UsersStatusOptions.DRAFT)
	);

	const copy = $derived(
		registration.waitlist === null
			? null
			: registration.waitlist
				? { lead: t.waitlist, cta: t.waitlistNudge }
				: FEW_PLACES_LEFT
					? { lead: t.fewLeft, cta: t.fewLeftNudge }
					: null
	);

	const href = $derived($user ? '/profile' : '/login');
</script>

{#if REGISTRATION_OPEN && copy && canStillApply && !dismissed}
	<div
		role="status"
		transition:fly={{ y: -40, duration: 500 }}
		class="pointer-events-auto relative flex min-h-10 items-center justify-center px-12 py-2 text-[0.8125rem] leading-snug sm:text-[0.875rem] bg-teal-700 text-white"
	>
		<p class="flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-center">
			<strong class="font-semibold tracking-[-0.005em]">{copy.lead}</strong>
			<a
				{href}
				class="inline-flex items-center gap-1 font-medium underline decoration-1 underline-offset-[3px] transition-colors decoration-white/50 hover:decoration-white"
			>
				{copy.cta}
				<Icon name="arrow-right" size="0.95em" />
			</a>
		</p>
		<button
			type="button"
			onclick={dismiss}
			aria-label={t.dismiss}
			class="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-full transition-colors sm:right-4 text-white/75 hover:bg-white/15 hover:text-white"
		>
			<Icon name="close" size="1rem" />
		</button>
	</div>
{/if}
