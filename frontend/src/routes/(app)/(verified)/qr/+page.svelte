<script lang="ts">
	/**
	 * The pass a participant shows at the door, at every mission and at the jury.
	 *
	 * The code is the same all weekend: a signed id with no expiry, so it never
	 * has to be renewed, and a code already on screen keeps working. What
	 * keeps it safe is on the server (backend/extensions/apis.go and missions.go):
	 * the signature, one record per person and activity, and the name the staff
	 * read back on every scan.
	 *
	 * The code is rendered here, in the browser. The previous build sent the token
	 * to api.qrserver.com to have the image drawn, which handed a third party a
	 * credential for this event.
	 */
	import QRCode from 'qrcode';
	import { locale } from '$lib/i18n/index.svelte';
	import { participant } from '$lib/stores/participant.svelte';
	import { pb } from '$lib/utils/pocketbase';
	import PortalShell from '$lib/components/portal/PortalShell.svelte';
	import Card from '$lib/components/portal/Card.svelte';
	import Pill from '$lib/components/landing/Pill.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	const t = $derived(locale.t);
	const q = $derived(t.portal.qr);

	let image = $state('');
	let busy = $state(false);
	let failed = $state(false);

	async function load() {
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
		} catch {
			failed = true;
		} finally {
			busy = false;
		}
	}

	// Nothing to mint any more, so the code is simply there when the page opens.
	$effect(() => {
		load();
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

		<p class="measure mt-5 text-slate">{q.body}</p>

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
							class="block text-[1.6rem] leading-none font-semibold tracking-[-0.03em] text-white"
						>
							Datathon
						</span>
						<span class="mt-1.5 block text-[0.875rem] text-white/85">
							{participant.fullName}
						</span>
					</figcaption>
				</figure>

				<p class="kicker mt-5 text-slate">{q.always}</p>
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
