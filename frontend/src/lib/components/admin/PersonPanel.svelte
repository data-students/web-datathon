<script lang="ts">
	/**
	 * One person's record, opened beside whatever list they were found in.
	 *
	 * The list stays where it is, with its filters and its scroll, so looking
	 * somebody up never costs the place you were at, and another row can be
	 * pressed without closing this first. There is no vote here: that belongs to
	 * the review screen, one link away. What it does offer is what a record can
	 * need outside the queue: admitting somebody off the waitlist, and recording
	 * that somebody who wrote in has given up their place.
	 *
	 * `Applicant` does the reading, so there is still one reader of an application.
	 */
	import { admin } from '$lib/content/admin';
	import { isUnsent, nameOf, type Person } from '$lib/config/review';
	import { admitFromWaitlist, withdrawOnBehalf } from '$lib/review';
	import { say } from '$lib/stores/notice.svelte';
	import { UsersStatusOptions } from '$lib/utils/pocketbase-types';
	import Icon from '$lib/components/landing/Icon.svelte';
	import Applicant from './Applicant.svelte';
	import CvSheet from './CvSheet.svelte';
	import TeamRow from './TeamRow.svelte';
	import VoteNotes from './VoteNotes.svelte';

	let {
		person,
		byId,
		position = null,
		onclose,
		onopen,
		onmove,
		onupdate,
		onwithdrawn
	}: {
		/** Who is open, or null when the panel is closed. */
		person: Person | null;
		byId: Map<string, Person>;
		/** Where they are in the list behind, if the panel can walk through it. */
		position?: { at: number; total: number } | null;
		onclose: () => void;
		onopen: (userId: string) => void;
		onmove?: (by: number) => void;
		onupdate: (person: Person) => void;
		/** A withdrawal changes more than this record: their team may have a new leader. */
		onwithdrawn: () => void;
	} = $props();

	let cvOpen = $state(false);
	let busy = $state(false);
	let error = $state('');
	let closeButton = $state<HTMLButtonElement | null>(null);
	let scroller = $state<HTMLElement | null>(null);

	const shownId = $derived(person?.user.id ?? null);
	let returnTo: HTMLElement | null = null;

	// Focus comes in when the panel opens and goes back to the row when it closes.
	$effect(() => {
		if (!closeButton) return;
		returnTo = document.activeElement as HTMLElement | null;
		closeButton.focus();
		return () => returnTo?.focus();
	});

	// A different person starts from the top, with nothing left over from the last.
	$effect(() => {
		if (!shownId) return;
		scroller?.scrollTo({ top: 0 });
		cvOpen = false;
		error = '';
	});

	async function admit(target: Person) {
		busy = true;
		error = '';
		try {
			onupdate(await admitFromWaitlist(target));
			say(admin.queue.admitted(nameOf(target)));
		} catch (e) {
			error = e instanceof Error ? e.message : admin.queue.admitFailed;
		} finally {
			busy = false;
		}
	}

	/** Everything that still holds, or is waiting for, a place: `canWithdraw` in withdraw.go. */
	const WITHDRAWABLE: string[] = [
		UsersStatusOptions.WAITLIST,
		UsersStatusOptions.PENDING,
		UsersStatusOptions.ACCEPTED,
		UsersStatusOptions.DECLINED,
		UsersStatusOptions.VERIFIED
	];

	async function withdraw(target: Person) {
		if (!confirm(admin.panel.confirmWithdraw(nameOf(target)))) return;
		busy = true;
		error = '';
		try {
			await withdrawOnBehalf(target);
			say(admin.panel.withdrew(nameOf(target)));
			onwithdrawn();
		} catch (e) {
			error = e instanceof Error ? e.message : admin.panel.withdrawFailed;
		} finally {
			busy = false;
		}
	}

	const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
	const withdrawnNote = $derived(
		person?.user.withdrawn_at
			? admin.panel.withdrawnOn(
					day.format(new Date(person.user.withdrawn_at)),
					admin.status[person.user.withdrawn_from as keyof typeof admin.status] ??
						person.user.withdrawn_from ??
						'',
					person.user.withdrawn_by ?? ''
				)
			: ''
	);

	function onKey(event: KeyboardEvent) {
		if (!person) return;
		if (event.key === 'Escape') {
			if (cvOpen) cvOpen = false;
			else onclose();
			event.preventDefault();
			return;
		}
		const target = event.target as HTMLElement | null;
		if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
		if (event.metaKey || event.ctrlKey || event.altKey) return;

		const key = event.key.toLowerCase();
		if (onmove && (key === 'arrowdown' || key === 'j')) onmove(1);
		else if (onmove && (key === 'arrowup' || key === 'k')) onmove(-1);
		else if (key === 'c' && person.profile?.cv) cvOpen = !cvOpen;
		else if (/^[1-4]$/.test(key) && person.team) {
			const id = [person.team.leader, ...(person.team.team_members ?? [])][Number(key) - 1];
			if (id) onopen(id);
		} else return;
		event.preventDefault();
	}

	const iconButton =
		'grid size-9 place-items-center rounded-md border border-border-subtle transition-colors duration-150 hover:border-ink/25 hover:bg-surface disabled:opacity-40';
</script>

<svelte:window onkeydown={onKey} />

{#if person}
	<aside
		aria-label={admin.panel.label}
		class="panel fixed top-14 right-0 bottom-0 z-20 flex w-full flex-col border-l border-border-subtle bg-surface shadow-[-24px_0_48px_-24px_rgba(4,10,11,0.25)] md:w-[min(46rem,62vw)]"
	>
		<div
			class="flex flex-wrap items-center gap-2 border-b border-border-subtle bg-surface-raised px-4 py-2.5"
		>
			<button
				bind:this={closeButton}
				type="button"
				onclick={onclose}
				class="inline-flex h-9 items-center gap-2 rounded-md border border-border-subtle px-2.5 text-[0.84375rem] transition-colors duration-150 hover:border-ink/25 hover:bg-surface"
			>
				<Icon name="close" size="0.9rem" />
				{admin.panel.close}
				<kbd class="rounded border border-current px-1 font-mono text-[0.625rem] text-ink-muted">
					Esc
				</kbd>
			</button>

			{#if onmove && position}
				<div class="flex items-center gap-1">
					<button
						type="button"
						onclick={() => onmove(-1)}
						disabled={position.at <= 1}
						aria-label={admin.panel.prev}
						class={iconButton}
					>
						<Icon name="chevron-down" size="1rem" class="rotate-180" />
					</button>
					<button
						type="button"
						onclick={() => onmove(1)}
						disabled={position.at >= position.total}
						aria-label={admin.panel.next}
						class={iconButton}
					>
						<Icon name="chevron-down" size="1rem" />
					</button>
					<span class="ml-1.5 text-[0.8125rem] text-ink-muted tabular-nums">
						{admin.panel.position(position.at, position.total)}
					</span>
				</div>
			{/if}

			<div class="ml-auto flex items-center gap-2">
				{#if WITHDRAWABLE.includes(person.user.status ?? '')}
					<button
						type="button"
						disabled={busy}
						onclick={() => person && withdraw(person)}
						class="inline-flex h-9 items-center rounded-md border border-border-subtle px-3 text-[0.84375rem] text-danger transition-colors duration-150 hover:border-danger/40 hover:bg-danger/5 disabled:opacity-50"
					>
						{admin.panel.withdraw}
					</button>
				{/if}
				{#if person.user.status === UsersStatusOptions.WAITLIST}
					<button
						type="button"
						disabled={busy}
						onclick={() => person && admit(person)}
						class="inline-flex h-9 items-center gap-2 rounded-md border border-ink bg-ink px-3 text-[0.84375rem] text-white transition-colors duration-150 hover:bg-graphite disabled:opacity-50"
					>
						<Icon name="hourglass" size="0.95rem" />
						{admin.queue.admit}
					</button>
				{:else if isUnsent(person.user.status)}
					<a
						href="/admin/review?id={person.user.id}"
						class="inline-flex h-9 items-center gap-2 rounded-md border border-border-subtle px-3 text-[0.84375rem] transition-colors duration-150 hover:border-ink/25 hover:bg-surface"
					>
						{admin.panel.openInReview}
						<Icon name="arrow-right" size="0.9rem" />
					</a>
				{/if}
			</div>
		</div>

		{#if error}
			<p
				class="border-b border-danger/30 bg-danger/5 px-4 py-2.5 text-[0.875rem] text-danger"
				role="alert"
			>
				{error}
			</p>
		{/if}

		{#if withdrawnNote}
			<p class="border-b border-border-subtle px-4 py-2.5 text-[0.875rem] text-ink-muted">
				{withdrawnNote}
			</p>
		{/if}

		<div bind:this={scroller} class="min-h-0 flex-1 overflow-y-auto">
			<Applicant {person} oncv={() => (cvOpen = true)}>
				{#snippet context()}
					{#if person}
						<TeamRow {person} {byId} {onopen} />
					{/if}
				{/snippet}
				{#snippet after()}
					{#if person?.votes.notes.length}
						<section class="max-w-[68ch]">
							<h3 class="mb-2 text-[0.8125rem] font-medium text-ink-muted">{admin.notes.title}</h3>
							<VoteNotes notes={person.votes.notes} />
						</section>
					{/if}
				{/snippet}
			</Applicant>
		</div>
	</aside>
{/if}

<CvSheet
	profile={cvOpen && person?.profile?.cv ? person.profile : null}
	onclose={() => (cvOpen = false)}
/>

<style>
	@media (prefers-reduced-motion: no-preference) {
		.panel {
			animation: slide 260ms cubic-bezier(0.16, 1, 0.3, 1) both;
		}
	}
	@keyframes slide {
		from {
			transform: translateX(2.5rem);
			opacity: 0;
		}
	}
</style>
