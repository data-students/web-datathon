<script lang="ts">
	/**
	 * The pre-event reminder, offered from the overview.
	 *
	 * One mail to everyone with a place (`reminder.go`). The server stamps each
	 * person as their copy goes, so the button only ever offers the people who
	 * have not had it: pressing it again after somebody new is verified sends to
	 * them alone. The send itself is followed in the corner, like a pile.
	 *
	 * The backend only offers the send while `REMINDER_ENABLED` is on; off, its
	 * route answers 404 and this card is not drawn at all.
	 */
	import { admin } from '$lib/content/admin';
	import { reminderCounts, sending, startReminder } from '$lib/dispatch.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	const r = admin.reminder;

	let counts = $state<{ pending: number; sent: number } | null>(null);
	/** False once the server says the reminder is switched off. */
	let available = $state(true);
	let confirming = $state(false);
	let busy = $state(false);
	let error = $state('');

	async function load() {
		try {
			counts = await reminderCounts();
		} catch (e) {
			if ((e as { status?: number })?.status === 404) available = false;
			else error = r.loadFailed;
		}
	}

	$effect(() => {
		load();
	});

	// A send that ends changes the counts.
	let seen = sending.finished;
	$effect(() => {
		if (sending.finished === seen) return;
		seen = sending.finished;
		load();
	});

	async function send() {
		busy = true;
		error = '';
		try {
			await startReminder();
			confirming = false;
		} catch (e) {
			const refused = (e as { status?: number })?.status === 409;
			error = refused ? admin.pool.busy : r.failed;
		} finally {
			busy = false;
		}
	}

	const running = $derived(!!sending.job?.running);
</script>

{#if available}
	<section
		class="rounded-lg border border-border-subtle bg-surface-raised p-5 sm:p-6"
		aria-labelledby="overview-reminder"
	>
		<h2 id="overview-reminder" class="flex items-center gap-2 text-[1.125rem] font-medium">
			<Icon name="mail" size="1.05rem" class="text-teal-700" />
			{r.title}
		</h2>
		<p class="mt-2 text-[0.875rem] leading-snug text-ink-muted">{r.body}</p>

		{#if counts}
			<p class="mt-4 text-[0.8125rem] text-ink-muted tabular-nums">
				{r.counts(counts.sent, counts.sent + counts.pending)}
			</p>

			{#if !counts.pending}
				<p class="mt-3 text-[0.875rem]">{r.allSent}</p>
			{:else if confirming}
				<p class="mt-4 text-[0.875rem] leading-snug">{r.confirm(counts.pending)}</p>
				<div class="mt-3 flex gap-2">
					<button
						type="button"
						onclick={send}
						disabled={busy || running}
						class="rounded-md border border-teal-700 bg-teal-700 px-3.5 py-2 text-[0.875rem] font-medium text-white transition-colors duration-150 hover:bg-teal-600 disabled:opacity-50"
					>
						{r.confirmSend}
					</button>
					<button
						type="button"
						onclick={() => (confirming = false)}
						class="rounded-md border border-border-subtle px-3.5 py-2 text-[0.875rem] transition-colors duration-150 hover:bg-surface"
					>
						{admin.pool.cancel}
					</button>
				</div>
			{:else}
				<button
					type="button"
					onclick={() => (confirming = true)}
					disabled={running}
					class="mt-4 flex w-full items-center justify-center gap-2 rounded-md border border-ink bg-ink px-4 py-2.5 text-[0.9375rem] text-white transition-colors duration-150 hover:bg-graphite disabled:opacity-50"
				>
					{r.send(counts.pending)}
				</button>
			{/if}
		{/if}

		{#if error}
			<p class="mt-3 text-[0.8125rem] text-danger" role="alert">{error}</p>
		{/if}
	</section>
{/if}
