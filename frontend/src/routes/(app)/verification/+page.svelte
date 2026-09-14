<script lang="ts">
	/**
	 * Where a participant reads what the organisers have decided about them.
	 *
	 * One card, four states, driven entirely by `users.status`. The comps cover
	 * three of them; REJECTED is ours, because leaving a rejected applicant on a
	 * screen that says "being verified" for ever is not an option.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { participant } from '$lib/stores/participant.svelte';
	import { EMAILS } from '$lib/config/site';
	import { UsersStatusOptions, ProfilesUniversityOptions } from '$lib/utils/pocketbase-types';
	import { pb } from '$lib/utils/pocketbase';
	import PortalShell from '$lib/components/portal/PortalShell.svelte';
	import Card from '$lib/components/portal/Card.svelte';
	import Badge from '$lib/components/portal/Badge.svelte';
	import Pill from '$lib/components/landing/Pill.svelte';

	const t = $derived(locale.t);
	const v = $derived(t.portal.verification);
	const status = $derived(participant.status);
	const profile = $derived(participant.profile);

	const state = $derived(
		status === UsersStatusOptions.VERIFIED
			? 'verified'
			: status === UsersStatusOptions.PENDING
				? 'pending'
				: status === UsersStatusOptions.REJECTED
					? 'rejected'
					: 'draft'
	);

	const copy = $derived(v[state]);

	/** The three facts the comp prints under a verified profile. */
	const facts = $derived([
		{ label: v.fields.degree, value: profile?.degree_raw },
		{
			label: v.fields.university,
			value:
				profile?.university === ProfilesUniversityOptions.OTHER
					? profile?.university_other
					: profile?.university
		},
		{ label: v.fields.course, value: profile?.study_year }
	]);

	const photoUrl = $derived(
		profile?.photo ? pb.files.getURL(profile, profile.photo, { thumb: '160x160' }) : ''
	);
</script>

<svelte:head><title>{v.title} | Datathon FME</title></svelte:head>

<PortalShell title={v.title} name={participant.fullName}>
	<Card title={copy.title}>
		{#snippet aside()}
			{#if state === 'verified'}
				<Badge icon="shield-check" tone="good">{t.portal.account.verified}</Badge>
			{/if}
		{/snippet}

		<p class="measure text-slate">{copy.body}</p>

		{#if state !== 'verified'}
			<div class="mt-6">
				<Badge icon={state === 'rejected' ? 'shield-off' : 'shield-off'} tone="warn">
					{state === 'rejected' ? t.portal.account.rejected : t.portal.account.unverified}
				</Badge>
			</div>
		{:else}
			<div class="mt-8 flex items-center gap-4">
				{#if photoUrl}
					<img
						src={photoUrl}
						alt=""
						class="size-16 rounded-full object-cover"
						width="64"
						height="64"
					/>
				{:else}
					<span
						class="grid size-16 place-items-center rounded-full bg-teal-700/12 text-[1.35rem] font-medium text-teal-700"
						aria-hidden="true"
					>
						{participant.fullName.slice(0, 1).toUpperCase()}
					</span>
				{/if}

				<div class="min-w-0">
					<p class="truncate text-[1.05rem] text-graphite">{participant.fullName}</p>
					<a
						href="mailto:{participant.user?.email}"
						class="truncate text-[0.9375rem] text-teal-700 underline decoration-teal-700/35 hover:decoration-teal-700"
					>
						{participant.user?.email}
					</a>
				</div>
			</div>

			<dl class="mt-8 grid gap-6 sm:grid-cols-3">
				{#each facts as fact (fact.label)}
					<div>
						<dt class="text-[0.9375rem] text-graphite">{fact.label}</dt>
						<dd class="mt-1 text-[0.9375rem] text-slate">{fact.value || '-'}</dd>
					</div>
				{/each}
			</dl>
		{/if}

		<p class="mt-9 text-[0.9375rem] text-graphite">{copy.cta}</p>

		<div class="mt-3">
			{#if state === 'rejected'}
				<Pill href="mailto:{EMAILS.registrations}" variant="outline" size="sm">
					{EMAILS.registrations}
				</Pill>
			{:else}
				<Pill href="/profile" variant="outline" size="sm">
					{state === 'draft' ? t.portal.actions.createProfile : t.portal.actions.editProfile}
				</Pill>
			{/if}
		</div>
	</Card>
</PortalShell>
