<script lang="ts">
	/**
	 * The participant sign-in.
	 *
	 * Which ways in exist is decided by the server, so this page renders what the
	 * collection actually allows instead of mirroring the rule locally. Password
	 * login is only ever on in development — `PB_DEV_SEED` opens it and setting
	 * that back to false closes it again — so there is no frontend flag anybody
	 * has to remember to remove before shipping.
	 *
	 * The comps do not cover this screen. It inherits the portal's language
	 * rather than inventing one.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import type { AuthMethodsList } from 'pocketbase';
	import { pb } from '$lib/utils/pocketbase';
	import { isLoggedIn } from '$lib/stores/auth';
	import { locale } from '$lib/i18n/index.svelte';
	import Card from '$lib/components/portal/Card.svelte';
	import Pill from '$lib/components/landing/Pill.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	if ($isLoggedIn) goto('/dashboard');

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
			await pb.collection('users').authWithOAuth2({ provider });
			goto('/dashboard');
		} catch {
			error = l.failed;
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

<svelte:head><title>{l.title} — Datathon FME</title></svelte:head>

<div class="relative min-h-screen">
	<div
		class="absolute inset-x-0 top-0 -z-10 h-[520px] bg-[linear-gradient(180deg,#2f97a3_0px,#4bb0bc_90px,#9adae1_230px,#e4f7f8_350px,#ffffff_460px)]"
		aria-hidden="true"
	></div>

	<header class="shell flex items-center justify-between pt-7 pb-9">
		<a href="/" class="text-[1.0625rem] font-semibold tracking-[-0.02em] text-white">Datathon</a>
		<button
			type="button"
			onclick={() => locale.toggle()}
			class="kicker text-white/75 transition-colors hover:text-white"
		>
			{locale.currentLabel}
		</button>
	</header>

	<!-- The column lives on an inner wrapper: `.shell` sets its own max-width and
	     beats a Tailwind max-w-* on the same element. -->
	<main class="shell pb-[clamp(4rem,10vw,8rem)]">
		<div class="mx-auto w-full max-w-xl">
			<Card title={l.title}>
			<p class="measure text-slate">{l.lead}</p>

			{#if loading}
				<p class="mt-8 text-[0.9375rem] text-slate">{l.loading}</p>
			{:else}
				{#if providers.length}
					<div class="mt-8 flex flex-col gap-3">
						{#each providers as provider (provider.name)}
							<Pill
								variant="dark"
								disabled={submitting}
								onclick={() => loginWithProvider(provider.name)}
							>
								{l.withProvider(provider.displayName)}
							</Pill>
						{/each}
					</div>
				{/if}

				{#if passwordEnabled}
					<!-- Announced as what it is. A password box on a site that signs in
					     with Google otherwise looks like a phishing form. -->
					<section
						class="rounded-tile mt-8 border border-dashed border-black/15 p-5"
					>
						<h3 class="kicker flex items-center gap-2 text-slate">
							<Icon name="shield-off" size="1rem" />
							{l.devTitle}
						</h3>
						<p class="mt-3 text-[0.875rem] text-slate">{l.devNote}</p>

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
								<label for="login-password" class="text-[0.9375rem] text-graphite">
									{l.password}
								</label>
								<input
									id="login-password"
									type="password"
									autocomplete="current-password"
									required
									bind:value={password}
									class="input w-full"
								/>
							</div>

							<div>
								<Pill type="submit" variant="dark" disabled={submitting}>
									{submitting ? l.submitting : l.submit}
								</Pill>
							</div>
						</form>
					</section>
				{/if}

				{#if !providers.length && !passwordEnabled}
					<p class="rounded-tile mt-8 bg-paper-sunk p-5 text-[0.9375rem] text-graphite">
						{l.none}
					</p>
				{/if}
			{/if}

			{#if error}
				<p role="alert" class="mt-6 text-[0.9375rem] text-graphite">{error}</p>
			{/if}

			<p class="mt-9">
				<a
					href="/"
					class="inline-flex items-center gap-2 text-[0.9375rem] text-teal-700 hover:underline"
				>
					<Icon name="arrow-right" size="0.95rem" class="rotate-180" />
					{l.back}
				</a>
			</p>
			</Card>
		</div>
	</main>
</div>
