<script lang="ts">
	/**
	 * The participant's door, built to `.templates/Expert Sign up.png`.
	 *
	 * The comp's own composition: "Inscriu-te!" in the cooling gradient, one
	 * paragraph saying why no password is being asked for, the providers stacked
	 * beneath it, the event filling the right half. Paper ground, so the black
	 * staff door is unmistakably not this one.
	 *
	 * Which ways in exist is decided by the server, not mirrored here: the page
	 * renders whatever `listAuthMethods` reports. That is also how the
	 * development password form appears and disappears — `PB_DEV_SEED` opens it
	 * server-side and the page finds it already open, so there is no frontend
	 * flag anybody has to remember to take out before shipping. It is drawn as
	 * what it is: a bypass, marked, below the real doors, never dressed as one of
	 * them.
	 *
	 * The comp draws the provider buttons as stock OAuth rectangles with English
	 * labels inside otherwise Catalan copy — the tell of a placeholder dropped in
	 * from a kit. They are built in this product's own control instead (`Pill`,
	 * `outline`), which is what every other control on this screen already is,
	 * the email and password boxes below included.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import type { AuthMethodsList } from 'pocketbase';
	import { pb } from '$lib/utils/pocketbase';
	import { PopupClosedError, signInWithProvider } from '$lib/utils/oauth';
	import { isUser } from '$lib/stores/auth';
	import { locale } from '$lib/i18n/index.svelte';
	import AuthShell from '$lib/components/auth/AuthShell.svelte';
	import ProviderMark from '$lib/components/auth/ProviderMark.svelte';
	import Pill from '$lib/components/landing/Pill.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';
	import students from '$lib/assets/photos/students-hacking.jpg';

	// `isUser`, not `isLoggedIn`: the portal behind /dashboard admits participants
	// only, so sending a signed-in staff member there had its guard bounce them
	// straight back here, for ever.
	if ($isUser) goto('/dashboard');

	const t = $derived(locale.t);
	const l = $derived(t.portal.login);

	let methods = $state<AuthMethodsList | null>(null);
	let loading = $state(true);
	let error = $state('');

	let email = $state('');
	let password = $state('');
	let submitting = $state(false);

	const providers = $derived(methods?.oauth2.enabled ? methods.oauth2.providers : []);
	const passwordEnabled = $derived(methods?.password.enabled ?? false);

	onMount(async () => {
		try {
			methods = await pb.collection('users').listAuthMethods();
		} catch {
			error = l.unreachable;
		} finally {
			loading = false;
		}
	});

	async function loginWithProvider(provider: string) {
		error = '';
		submitting = true;
		try {
			await signInWithProvider(provider);
			goto('/dashboard');
		} catch (cause) {
			// Closing the window is a choice, not a fault: say so and leave the
			// buttons ready for another go.
			if (cause instanceof PopupClosedError) {
				error = l.closed;
				return;
			}
			// A sign-in that will not complete is the one failure nobody can work
			// around, and `catch {}` threw away the only thing that said why: the
			// provider's own complaint — a mismatched redirect, a rejected client
			// secret — never reached the console, so the screen said "try again"
			// and trying again could not possibly help.
			console.error(`OAuth2 sign-in with ${provider} failed`, cause);
			const detail = (cause as { message?: string })?.message ?? '';
			error = detail ? `${l.failed} (${detail})` : l.failed;
		} finally {
			submitting = false;
		}
	}

	async function loginWithPassword(event: SubmitEvent) {
		event.preventDefault();
		error = '';
		submitting = true;
		try {
			await pb.collection('users').authWithPassword(email, password);
			goto('/dashboard');
		} catch {
			error = l.wrongPassword;
		} finally {
			submitting = false;
		}
	}
</script>

<svelte:head><title>{l.title} | Datathon FME</title></svelte:head>

<AuthShell title={l.title} lead={l.lead}>
	{#snippet aside()}
		<img
			src={students}
			alt={l.photoAlt}
			class="absolute inset-0 h-full w-full object-cover object-[62%_center]"
			width="1700"
			height="1367"
		/>
	{/snippet}

	{#if loading}
		<!-- Holds a line of height where the buttons will land, so the column does
		     not jump under the pointer the instant the server answers. -->
		<p class="py-3 text-center text-[0.9375rem] text-slate" role="status">{l.loading}</p>
	{:else}
		{#each providers as provider (provider.name)}
			<Pill
				variant="outline"
				class="w-full"
				disabled={submitting}
				onclick={() => loginWithProvider(provider.name)}
			>
				<ProviderMark name={provider.name} />
				{l.withProvider(provider.displayName)}
			</Pill>
		{/each}

		{#if methods && !providers.length && !passwordEnabled}
			<!-- Only once the server has answered. Without `methods` this is an
			     unreachable server, which the alert below already says, and two
			     sentences for one failure is the page arguing with itself. -->
			<p class="rounded-tile bg-paper-sunk p-5 text-left text-[0.9375rem] text-graphite">
				{l.none}
			</p>
		{/if}

		{#if passwordEnabled}
			<!-- Announced as what it is. A password box on a site that signs in with
			     Google otherwise looks like a phishing form. -->
			<section class="rounded-tile mt-5 border border-dashed border-black/15 p-5 text-left">
				<h2 class="kicker flex items-center gap-2 text-slate">
					<Icon name="shield-off" size="1rem" />
					{l.devTitle}
				</h2>
				<p class="mt-3 text-[0.875rem] leading-snug text-slate">{l.devNote}</p>

				<form class="mt-5 flex flex-col gap-4" onsubmit={loginWithPassword}>
					<div class="flex flex-col gap-2">
						<label for="login-email" class="text-[0.9375rem] text-graphite">{l.email}</label>
						<input
							id="login-email"
							type="email"
							autocomplete="username"
							required
							bind:value={email}
							class="input w-full"
						/>
					</div>

					<div class="flex flex-col gap-2">
						<label for="login-password" class="text-[0.9375rem] text-graphite">{l.password}</label>
						<input
							id="login-password"
							type="password"
							autocomplete="current-password"
							required
							bind:value={password}
							class="input w-full"
						/>
					</div>

					<Pill type="submit" variant="dark" class="w-full" disabled={submitting}>
						{submitting ? l.submitting : l.submit}
					</Pill>
				</form>
			</section>
		{/if}
	{/if}

	{#if error}
		<p role="alert" class="text-center text-[0.9375rem] text-danger">{error}</p>
	{/if}
</AuthShell>
