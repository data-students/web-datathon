<script lang="ts">
	/**
	 * The staff door: the participant's composition, on the other ground.
	 *
	 * Same frame as `/login` so the two read as one system, and black rather than
	 * paper so nobody can mistake which one they are standing at. The photograph
	 * is replaced by Cerdà's plan — the house material for a surface that is not
	 * the landing — and the sponsor wall is gone, because a wall of logos
	 * persuades visitors to come and the three people opening this door already
	 * did.
	 *
	 * Staff sign in with a code mailed to them, never a password, so the screen
	 * has two states rather than a form: ask for the address, then ask for what
	 * arrived. The second step says which address it went to, because an OTP
	 * typed against the wrong account fails with no explanation.
	 *
	 * PocketBase hands back an OTP id for an email it has never seen too, so
	 * that this screen can't be used to find out who is staff — which means
	 * this screen itself can't tell admins and volunteers apart at the email
	 * step either. It requests an OTP from both collections and, at the code
	 * step, tries the admin one first and falls back to the volunteer one.
	 *
	 * The copy lives in the dictionary rather than in this markup. Staff tooling
	 * is English-only today, and PRODUCT.md is explicit that this is a temporary
	 * state and that new staff work must not harden English strings into the
	 * page; keyed copy is what makes the later pass an edit rather than a
	 * rewrite.
	 */
	import { goto } from '$app/navigation';
	import { pb } from '$lib/utils/pocketbase';
	import { isAdmin, isStaff, isVolunteer } from '$lib/stores/auth';
	import { locale } from '$lib/i18n/index.svelte';
	import AuthShell from '$lib/components/auth/AuthShell.svelte';
	import PlanDrawing from '$lib/components/landing/PlanDrawing.svelte';
	import Pill from '$lib/components/landing/Pill.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	if ($isStaff) goto($isVolunteer ? '/admin/attendance' : '/admin/dashboard');

	const t = $derived(locale.t);
	const l = $derived(t.portal.adminLogin);

	let email = $state('');
	let otp = $state('');
	let adminOtpId = $state('');
	let volunteerOtpId = $state('');
	let step = $state<'email' | 'otp'>('email');
	let busy = $state(false);
	let error = $state('');

	/** Focused when the step changes, so the code box is where the cursor lands. */
	let codeBox = $state<HTMLInputElement | null>(null);

	async function requestOTP(event: SubmitEvent) {
		event.preventDefault();
		busy = true;
		error = '';
		try {
			const [admin, volunteer] = await Promise.all([
				pb.collection('admins').requestOTP(email),
				pb.collection('volunteers').requestOTP(email)
			]);
			adminOtpId = admin.otpId;
			volunteerOtpId = volunteer.otpId;
			step = 'otp';
			// The step swaps the form under the pointer; put the cursor in the one
			// box that now matters rather than leaving focus on a replaced button.
			queueMicrotask(() => codeBox?.focus());
		} catch {
			error = l.sendFailed;
		} finally {
			busy = false;
		}
	}

	async function verifyOTP(event: SubmitEvent) {
		event.preventDefault();
		busy = true;
		error = '';
		try {
			try {
				await pb.collection('admins').authWithOTP(adminOtpId, otp);
			} catch {
				await pb.collection('volunteers').authWithOTP(volunteerOtpId, otp);
			}
			goto($isAdmin ? '/admin/dashboard' : '/admin/attendance');
		} catch {
			error = l.codeFailed;
		} finally {
			busy = false;
		}
	}

	function restart() {
		step = 'email';
		otp = '';
		adminOtpId = '';
		volunteerOtpId = '';
		error = '';
	}
</script>

<svelte:head><title>{l.title} | Datathon FME</title></svelte:head>

<AuthShell tone="night" title={l.title} lead={step === 'email' ? l.lead : l.sent(email)}>
	{#snippet aside()}
		<!-- Dissolving to the left, so the drawing thins into the copy column
		     rather than meeting it at a ruled edge down the middle of the page. -->
		<PlanDrawing fade="to right" class="text-teal-500/70" />
	{/snippet}

	{#if step === 'email'}
		<form class="flex flex-col gap-4 text-left" onsubmit={requestOTP}>
			<div class="flex flex-col gap-2">
				<label for="admin-email" class="text-[0.9375rem] text-white/75">{l.email}</label>
				<input
					id="admin-email"
					type="email"
					autocomplete="email"
					required
					bind:value={email}
					class="input input-night w-full"
				/>
			</div>

			<Pill type="submit" variant="light" class="w-full" disabled={busy}>
				{busy ? l.sending : l.send}
			</Pill>
		</form>
	{:else}
		<form class="flex flex-col gap-4 text-left" onsubmit={verifyOTP}>
			<div class="flex flex-col gap-2">
				<label for="admin-code" class="text-[0.9375rem] text-white/75">{l.code}</label>
				<input
					id="admin-code"
					bind:this={codeBox}
					type="text"
					inputmode="numeric"
					autocomplete="one-time-code"
					required
					bind:value={otp}
					class="input input-night w-full text-center font-mono tracking-[0.4em]"
				/>
			</div>

			<Pill type="submit" variant="light" class="w-full" disabled={busy}>
				{busy ? l.verifying : l.verify}
			</Pill>

			<button
				type="button"
				onclick={restart}
				class="inline-flex items-center justify-center gap-2 text-[0.9375rem] text-teal-500 transition-colors hover:text-teal-300"
			>
				<Icon name="arrow-right" size="0.95rem" class="rotate-180" />
				{l.changeEmail}
			</button>
		</form>
	{/if}

	{#if error}
		<p role="alert" class="text-center text-[0.9375rem] text-danger-night">{error}</p>
	{/if}

	<p class="mt-2 text-center">
		<a
			href="/login"
			class="text-[0.9375rem] text-white/55 underline-offset-4 transition-colors hover:text-white"
		>
			{l.participantDoor}
		</a>
	</p>
</AuthShell>
