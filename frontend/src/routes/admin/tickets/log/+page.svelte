<script lang="ts">
	/**
	 * Every manual change to a turn: who, when, what and why, newest first.
	 *
	 * Read-only by design — the server writes a row in the same step as the
	 * change it describes, and nobody can edit or delete one. This is what gets
	 * read when somebody asks afterwards why they were let in, moved or skipped.
	 */
	import { onMount } from 'svelte';
	import { admin } from '$lib/content/admin';
	import { ticketsAdminSource, type AuditEntry } from '$lib/tickets/source';
	import AdminShell from '$lib/components/admin/AdminShell.svelte';
	import TicketsTabs from '$lib/components/admin/TicketsTabs.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	const a = admin.tickets;
	const l = a.log;
	// The server stores an empty reason as this placeholder (auditNoReason in
	// backend/extensions/tickets.go, the column is required); the mock stores
	// nothing. Both read the same here.
	const NO_REASON = '(sense motiu)';

	let entries = $state<AuditEntry[]>([]);
	let loading = $state(true);
	let failed = $state(false);

	async function load() {
		loading = true;
		failed = false;
		try {
			entries = await ticketsAdminSource.audit();
		} catch {
			failed = true;
		} finally {
			loading = false;
		}
	}

	onMount(load);

	const when = (iso: string) =>
		new Date(iso).toLocaleString('en-GB', {
			timeZone: 'Europe/Madrid',
			weekday: 'short',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit'
		});

	/** The staff wording for an action, where there is one; the raw name otherwise. */
	// VR and presentations share some action names ("auto", "force_on") with
	// different meanings, so the wording is picked by what was changed.
	const vrNames: Record<string, string> = {
		...a.vr.actions,
		slot_on: `Slot: ${a.vr.manual.on}`,
		slot_off: `Slot: ${a.vr.manual.off}`,
		slot_auto: `Slot: ${a.vr.manual.auto}`,
		shift_slots: a.vr.shift.submit,
		queue_open: a.vr.queue.reopen,
		queue_close: a.vr.queue.close,
		...a.scores.logNames
	};
	const pitchNames: Record<string, string> = {
		...a.pitch.actions,
		publish: a.pitch.publish,
		save_juries: a.pitch.juries.save,
		rebalance: a.pitch.juries.rebalance,
		...a.pitch.logNames
	};
	const actionName = (entry: AuditEntry) =>
		(entry.targetType.startsWith('pitch') ? pitchNames : vrNames)[entry.action] ?? entry.action;
</script>

<AdminShell title={a.title}>
	{#snippet actions()}
		<button
			type="button"
			onclick={load}
			disabled={loading}
			class="rounded-md border border-border-subtle px-3 py-2.5 sm:py-1.5 text-[0.875rem] transition-colors duration-150 hover:border-ink/25 hover:bg-surface disabled:opacity-50"
		>
			{a.refresh}
		</button>
	{/snippet}

	<TicketsTabs />

	{#if ticketsAdminSource.mock}
		<p
			class="mb-5 flex items-center gap-3 rounded-md border border-caution/30 bg-caution/5 px-4 py-3 text-[0.875rem] text-caution"
		>
			<Icon name="alert" size="1.1rem" />
			{a.mock}
		</p>
	{/if}

	{#if failed}
		<p
			class="mb-5 flex flex-wrap items-center gap-3 rounded-md border border-danger/30 bg-danger/5 px-4 py-3 text-[0.875rem] text-danger"
			role="alert"
		>
			<Icon name="alert" size="1.1rem" />
			{a.loadFailed}
			<button type="button" onclick={load} class="underline underline-offset-2">{a.retry}</button>
		</p>
	{/if}

	<section class="rounded-lg border border-border-subtle bg-surface-raised p-5 sm:p-6">
		<h2 class="text-[1.125rem] font-medium">{l.title}</h2>
		<p class="mt-1 text-[0.9375rem] text-ink-muted">{l.lead}</p>

		{#if !entries.length && !loading}
			<p class="mt-5 text-[0.9375rem] text-ink-muted">{l.empty}</p>
		{:else}
			<!-- A table on a wide screen; on a phone each row stacks its cells. -->
			<table class="mt-5 w-full text-left text-[0.875rem]">
				<thead class="sr-only sm:not-sr-only">
					<tr class="border-b border-border-subtle text-ink-muted">
						<th scope="col" class="py-2 pr-4 font-normal">{l.when}</th>
						<th scope="col" class="py-2 pr-4 font-normal">{l.who}</th>
						<th scope="col" class="py-2 pr-4 font-normal">{l.what}</th>
						<th scope="col" class="py-2 pr-4 font-normal">{l.target}</th>
						<th scope="col" class="py-2 font-normal">{l.why}</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-border-subtle">
					{#each entries as entry, i (i)}
						<tr class="flex flex-col gap-0.5 py-3 sm:table-row">
							<td class="text-ink-muted tabular-nums sm:py-3 sm:pr-4 sm:whitespace-nowrap">
								{when(entry.at)}
							</td>
							<td class="sm:py-3 sm:pr-4">{entry.actor || a.pitch.automatic}</td>
							<td class="font-medium sm:py-3 sm:pr-4">{actionName(entry)}</td>
							<!-- The name staff know; the raw id only when there is nothing better. -->
							{#if entry.targetLabel}
								<td class="sm:py-3 sm:pr-4">{entry.targetLabel}</td>
							{:else}
								<td class="font-mono text-[0.8125rem] break-all text-ink-muted sm:py-3 sm:pr-4">
									{entry.targetId === '*' ? '—' : entry.targetId}
								</td>
							{/if}
							<td class="sm:py-3">
								{#if entry.reason && entry.reason !== NO_REASON}{entry.reason}{:else}<span
										class="text-ink-muted">{l.noReason}</span
									>{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	</section>
</AdminShell>
