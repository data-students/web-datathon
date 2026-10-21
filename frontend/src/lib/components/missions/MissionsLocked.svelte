<script lang="ts">
	/**
	 * What Data Missions shows to a signed-in participant without a confirmed
	 * place: what the game is, why it is shut, and the one step that opens it.
	 *
	 * The three cases are told apart because the remedy differs. A draft can do
	 * something about it today; somebody under review can only wait, and is told
	 * so rather than handed a button that leads nowhere new; a rejected applicant
	 * gets no call to action at all. ACCEPTED and DECLINED read as review, for the
	 * same reason the dashboard does (see `awaitingDecision`).
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { awaitingDecision } from '$lib/config/participant';
	import { UsersStatusOptions } from '$lib/utils/pocketbase-types';
	import Card from '$lib/components/portal/Card.svelte';
	import Pill from '$lib/components/landing/Pill.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	let { status }: { status: string | undefined } = $props();

	const t = $derived(locale.t);
	const l = $derived(t.portal.missions.locked);

	const reason = $derived(
		status === UsersStatusOptions.REJECTED
			? 'rejected'
			: awaitingDecision(status)
				? 'review'
				: 'draft'
	);
</script>

<!-- A turned-down applicant is told plainly, without "yet" and without the
     pitch for prizes they cannot win. -->
<Card title={reason === 'rejected' ? l.titleRejected : l.title}>
	<div class="flex flex-col gap-6 sm:flex-row sm:items-start">
		<span
			class="grid size-14 shrink-0 place-items-center rounded-full bg-paper-sunk text-slate"
			aria-hidden="true"
		>
			<Icon name="lock" size="1.6rem" />
		</span>

		<div class="flex flex-col gap-4">
			{#if reason === 'rejected'}
				<p class="measure text-pretty text-graphite">{l.rejected}</p>
			{:else}
				<p class="measure text-pretty text-graphite">{l.intro}</p>
				<p class="measure text-pretty text-slate">{l[reason]}</p>
			{/if}

			{#if reason === 'draft'}
				<div class="mt-2">
					<Pill href="/profile" variant="dark">{t.portal.actions.createProfile}</Pill>
				</div>
			{/if}
		</div>
	</div>
</Card>
