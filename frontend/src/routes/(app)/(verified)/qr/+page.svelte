<script lang="ts">
	/**
	 * The pass a participant shows at the door.
	 *
	 * The comp draws the code twice: blurred behind a "generate" button, then
	 * sharp on a teal plate carrying the Datathon mark and the holder's name. The
	 * blurred state is not decoration — the token is a 15-minute JWT, so it is
	 * minted when it is asked for rather than on every page view, and the plate
	 * says how long it has left.
	 *
	 * The code is rendered here, in the browser. The previous build sent the token
	 * to api.qrserver.com to have the image drawn, which handed a third party a
	 * live credential for this event.
	 */
	import QRCode from 'qrcode';
	import { locale } from '$lib/i18n/index.svelte';
	import { participant } from '$lib/stores/participant.svelte';
	import { pb } from '$lib/utils/pocketbase';
	import { TICKETS_ENABLED } from '$lib/config/site';
	import PortalShell from '$lib/components/portal/PortalShell.svelte';
	import Card from '$lib/components/portal/Card.svelte';
	import Pill from '$lib/components/landing/Pill.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	const t = $derived(locale.t);
	const q = $derived(t.portal.qr);

	/** Matches the 15-minute expiry in backend/extensions/apis.go. */
	const TOKEN_MINUTES = 15;

	let image = $state('');
	let issuedAt = $state(0);
	let now = $state(Date.now());
	let busy = $state(false);
	let failed = $state(false);

	const minutesLeft = $derived(
		issuedAt ? Math.max(0, Math.ceil((issuedAt + TOKEN_MINUTES * 60_000 - now) / 60_000)) : 0
	);
	const expired = $derived(!!issuedAt && minutesLeft === 0);

	// Only ticks while a code is on screen, and only once a minute — the plate
	// shows minutes, so a second-by-second timer would be work nobody sees.
	$effect(() => {
		if (!image || expired) return;
		const id = setInterval(() => (now = Date.now()), 30_000);
		return () => clearInterval(id);
	});

	/**
	 * With Turns on, a code on screen renews itself a couple of minutes before
	 * it runs out, so nobody reaches a VR door or a jury holding an expired one.
	 * Only while the page is looked at: a pocketed phone asks for nothing, and
	 * catches up the moment it is shown again. The first code still waits for
	 * the button, so opening the page never mints one by itself.
	 */
	const RENEW_BEFORE_MINUTES = 2;
	const renews = TICKETS_ENABLED;

	$effect(() => {
		if (!renews || !issuedAt) return;
		const due = issuedAt + (TOKEN_MINUTES - RENEW_BEFORE_MINUTES) * 60_000;
		const renewIfDue = () => {
			if (document.visibilityState === 'visible' && Date.now() >= due && !busy) generate();
		};
		const id = setTimeout(renewIfDue, Math.max(0, due - Date.now()));
		document.addEventListener('visibilitychange', renewIfDue);
		return () => {
			clearTimeout(id);
			document.removeEventListener('visibilitychange', renewIfDue);
		};
	});

	async function generate() {
		busy = true;
		failed = false;
		try {
			const { token } = await pb.send<{ token: string }>('/api/attendance/qr-token', {});
			image = await QRCode.toDataURL(token, {
				errorCorrectionLevel: 'M',
				margin: 1,
				scale: 10,
				color: { dark: '#040a0bff', light: '#ffffffff' }
			});
			issuedAt = Date.now();
			now = Date.now();
		} catch {
			failed = true;
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head><title>{q.title} | Datathon FME</title></svelte:head>

<PortalShell title={q.title} name={participant.fullName}>
	<Card title={q.personal}>
		<div class="flex flex-wrap items-start justify-between gap-4">
			<div class="min-w-0">
				<p class="truncate text-[1.05rem] text-graphite">{participant.fullName}</p>
				<p class="truncate text-[0.9375rem] text-teal-700">{participant.user?.email}</p>
			</div>
			<span
				class="grid size-11 shrink-0 place-items-center rounded-full bg-teal-700/12 text-[0.95rem] font-medium text-teal-700"
				aria-hidden="true"
			>
				{participant.fullName.slice(0, 1).toUpperCase()}
			</span>
		</div>

		<p class="measure mt-5 text-slate">{q.body}</p>

		<div class="mt-8 flex flex-col items-center">
			{#if image && !expired}
				<!-- The comp's plate: the code on the brand gradient, named, so a
				     volunteer scanning a queue can see whose pass they are holding. -->
				<figure
					class="rounded-card w-full max-w-[26rem] bg-[linear-gradient(115deg,#0f9aa4_0%,#3fc0c8_45%,#b1def2_100%)] p-[clamp(1.25rem,4vw,2rem)] text-center"
				>
					<img
						src={image}
						alt={q.alt}
						class="mx-auto w-full max-w-[15rem] rounded-[10px] bg-white p-2"
						width="240"
						height="240"
					/>
					<figcaption class="mt-5">
						<span
							class="block text-[1.6rem] leading-none font-semibold tracking-[-0.03em] text-white"
						>
							Datathon
						</span>
						<span class="mt-1.5 block text-[0.875rem] text-white/85">
							{participant.fullName}
						</span>
					</figcaption>
				</figure>

				<p class="kicker mt-5 text-slate">{renews ? q.renews : q.expiresIn(minutesLeft)}</p>
			{:else}
				<!-- Nothing is minted yet, so nothing real is blurred: this is a
				     placeholder mark, and it is marked as one. -->
				<div
					class="grid size-[15rem] place-items-center rounded-[10px] bg-paper-sunk text-slate-soft"
					aria-hidden="true"
				>
					<Icon name="qr" size="5rem" />
				</div>

				{#if expired}
					<p class="mt-5 text-[0.9375rem] text-graphite">{q.expired}</p>
				{/if}
			{/if}

			{#if failed}
				<p role="alert" class="mt-5 text-[0.9375rem] text-graphite">{t.portal.common.error}</p>
			{/if}

			<div class="mt-6">
				<Pill variant="dark" onclick={generate} disabled={busy}>
					{#if busy}
						{t.portal.common.loading}
					{:else if failed}
						{t.portal.common.retry}
					{:else if image}
						{q.regenerate}
					{:else}
						{q.generate}
					{/if}
				</Pill>
			</div>
		</div>
	</Card>
</PortalShell>
