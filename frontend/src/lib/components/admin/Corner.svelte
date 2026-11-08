<script lang="ts">
	/**
	 * The staff shell's corner: what is going on in the background, and the
	 * confirmation of what was just done.
	 *
	 * Bottom right, above the review screen's vote bar, so it never sits over
	 * the record being read or the button about to be pressed. A pile being
	 * sent shows its progress here on every staff page until it is done, then
	 * its result until dismissed; the confirmation below it fades on its own.
	 */
	import { admin } from '$lib/content/admin';
	import { sending, watchDispatch } from '$lib/dispatch.svelte';
	import { dismiss, notice } from '$lib/stores/notice.svelte';
	import { UsersStatusOptions } from '$lib/utils/pocketbase-types';
	import Icon from '$lib/components/landing/Icon.svelte';

	const p = admin.pool.progress;

	$effect(() => {
		watchDispatch();
	});

	const job = $derived(sending.dismissed ? null : sending.job);
	const share = $derived(job && job.total ? (job.sent + job.failed) / job.total : 0);
	// Only a pile of refusals reads in red; acceptances and announcements are teal.
	const accepting = $derived(job?.pile !== UsersStatusOptions.DECLINED);
</script>

<div
	class="pointer-events-none fixed right-4 bottom-24 z-40 flex w-[min(22rem,calc(100vw-2rem))] flex-col items-end gap-2"
>
	{#if job}
		<section
			class="pointer-events-auto w-full rounded-[10px] border border-border-subtle bg-surface-raised px-4 py-3 shadow-[0_12px_32px_-14px_rgba(4,10,11,0.35)]"
			role="status"
			aria-live="polite"
		>
			<div class="flex items-baseline justify-between gap-3 text-[0.875rem]">
				<span class="inline-flex items-center gap-2 font-medium">
					{#if job.running}
						<Icon name="mail" size="0.95rem" class={accepting ? 'text-teal-700' : 'text-danger'} />
						{p.running[job.pile]}
					{:else}
						<Icon name="check" size="0.95rem" class="text-teal-700" />
						{p.done[job.pile]}
					{/if}
				</span>
				<span class="text-ink-muted tabular-nums">{p.count(job.sent, job.total)}</span>
			</div>

			<div
				class="mt-2.5 h-1.5 overflow-hidden rounded-full bg-paper-sunk"
				role="progressbar"
				aria-valuemin="0"
				aria-valuemax={job.total}
				aria-valuenow={job.sent + job.failed}
				aria-label={p.running[job.pile]}
			>
				<div
					class="h-full rounded-full transition-[width] duration-700 ease-out-expo {accepting
						? 'bg-teal-700'
						: 'bg-danger'}"
					style="width: {share * 100}%"
				></div>
			</div>

			{#if job.running}
				<p class="mt-2 text-[0.75rem] text-ink-muted">{p.keepWorking}</p>
			{:else}
				<div class="mt-2 flex items-start justify-between gap-3">
					<p class="text-[0.75rem] {job.failed ? 'text-caution' : 'text-ink-muted'}">
						{#if job.held}{p.held(job.failed)}{:else if job.failed}{p.notSent(job.failed)}{/if}
					</p>
					<button
						type="button"
						onclick={() => (sending.dismissed = true)}
						class="shrink-0 rounded px-1.5 py-0.5 text-[0.75rem] text-ink-muted transition-colors duration-150 hover:bg-surface hover:text-ink"
					>
						{p.dismiss}
					</button>
				</div>
			{/if}
		</section>
	{/if}

	{#if notice.text}
		{#key notice.id}
			<div
				role="status"
				class="pointer-events-auto flex max-w-full items-center gap-3.5 rounded-full bg-night py-2 pl-4.5 {notice.undo
					? 'pr-2'
					: 'pr-4.5'} text-[0.875rem] text-white shadow-[0_10px_30px_-10px_rgba(4,10,11,0.5)]"
			>
				<span class="min-w-0">{notice.text}</span>
				{#if notice.undo}
					<button
						type="button"
						onclick={() => {
							const undo = notice.undo;
							dismiss();
							undo?.();
						}}
						class="shrink-0 rounded-full bg-white/12 px-3 py-1 text-[0.8125rem] transition-colors duration-150 hover:bg-white/20"
					>
						{admin.queue.undo}
					</button>
				{/if}
			</div>
		{/key}
	{/if}
</div>
