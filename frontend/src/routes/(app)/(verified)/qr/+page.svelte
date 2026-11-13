<script lang="ts">
	/**
	 * The pass a participant shows at the door, at every mission, at the VR and
	 * at the jury.
	 *
	 * A code lives a quarter of an hour (backend/extensions/apis.go). The page
	 * renews it before it runs out, and as soon as it is looked at again after
	 * the phone slept, so the code on screen is always one the scanners accept,
	 * while a screenshot passed to somebody else stops working.
	 *
	 * The code is rendered here, in the browser: the token is a credential for
	 * this event, so it never goes to a third-party image service.
	 */
	import { untrack } from 'svelte';
	import QRCode from 'qrcode';
	import { locale } from '$lib/i18n/index.svelte';
	import { participant } from '$lib/stores/participant.svelte';
	import { pb } from '$lib/utils/pocketbase';
	import PortalShell from '$lib/components/portal/PortalShell.svelte';
	import Card from '$lib/components/portal/Card.svelte';
	import Pill from '$lib/components/landing/Pill.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';
	import MissionsText from '$lib/components/missions/MissionsText.svelte';

	const t = $derived(locale.t);
	const q = $derived(t.portal.qr);

	let image = $state('');
	let busy = $state(false);
	let failed = $state(false);

	/** Renew this long before the code runs out, so a scan never meets a stale one. */
	const RENEW_BEFORE_MS = 2 * 60_000;
	/** How long a code lives: qrLifetime in backend/extensions/apis.go. */
	const QR_LIFETIME_MS = 15 * 60_000;
	let expires = 0;

	async function load() {
		if (busy) return;
		busy = true;
		failed = false;
		try {
			const issued = await pb.send<{ token: string; expires: string }>(
				'/api/attendance/qr-token',
				{}
			);
			image = await QRCode.toDataURL(issued.token, {
				errorCorrectionLevel: 'M',
				margin: 1,
				scale: 10,
				color: { dark: '#040a0bff', light: '#ffffffff' }
			});
			// Counted from now on this phone's own clock, not from the server's
			// `expires`: a phone whose clock is a quarter of an hour behind would
			// otherwise never think the code due, and show an expired one at the door.
			expires = Date.now() + QR_LIFETIME_MS;
		} catch {
			failed = true;
		} finally {
			busy = false;
		}
	}

	const renewIfDue = () => {
		if (document.visibilityState === 'visible' && Date.now() > expires - RENEW_BEFORE_MS) load();
	};

	$effect(() => {
		// untrack: load() reads `busy`, so calling it tracked made this effect
		// depend on it. Every finished request flipped `busy` back, re-ran the
		// effect and asked for another code: a new QR several times a second.
		untrack(load);
		const id = setInterval(renewIfDue, 30_000);
		document.addEventListener('visibilitychange', renewIfDue);
		return () => {
			clearInterval(id);
			document.removeEventListener('visibilitychange', renewIfDue);
		};
	});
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

		<p class="measure mt-5 text-slate"><MissionsText text={q.body} /></p>
		<!-- The lifetime is real (qrLifetime, 15 min) and the page renews it on its
		     own; the reload is the way out when a renewal could not get through. -->
		<p class="measure mt-2 text-[0.875rem] text-slate">{q.expiry}</p>

		<div class="mt-8 flex flex-col items-center">
			{#if image}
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
							class="block text-[1.6rem] leading-none font-semibold tracking-[-0.03em] text-night"
						>
							Datathon
						</span>
						<!-- Night, not white: the caption sits on the pale end of the
						     gradient, where white read at 1.8:1. -->
						<span class="mt-1.5 block text-[0.875rem] text-night/75">
							{participant.fullName}
						</span>
					</figcaption>
				</figure>
			{:else}
				<!-- Still loading (or failed): a placeholder mark, marked as one. -->
				<div
					class="grid size-[15rem] place-items-center rounded-[10px] bg-paper-sunk text-slate-soft"
					aria-hidden="true"
				>
					<Icon name="qr" size="5rem" />
				</div>
				{#if busy}
					<p class="mt-5 text-[0.9375rem] text-graphite" role="status">
						{t.portal.common.loading}
					</p>
				{/if}
			{/if}

			{#if failed}
				<p role="alert" class="mt-5 text-[0.9375rem] text-graphite">{t.portal.common.error}</p>
				<div class="mt-6">
					<Pill variant="dark" onclick={load} disabled={busy}>{t.portal.common.retry}</Pill>
				</div>
			{/if}
		</div>
	</Card>
</PortalShell>
