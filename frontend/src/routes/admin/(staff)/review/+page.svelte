<script lang="ts">
	/**
	 * Where applications are decided, in two views over the same people.
	 *
	 * - **Review.** The reviewer's queue down the left, one application in the
	 *   middle, the vote pinned underneath. Teammates sit in the record's header,
	 *   and the queue is worked a team at a time, because friends apply together
	 *   and accepting most of a group without noticing is the mistake to avoid.
	 * - **Ready to send.** The accepted, ambiguous and declined piles. Accepted
	 *   and declined are each sent on their own; ambiguous cannot be sent.
	 *
	 * Votes are private until a pile is sent, so voting has no confirmation step:
	 * a vote is a keystroke, it moves you on, and a mistake is the Undo in the
	 * corner or another keystroke. Rules live in `$lib/config/review`
	 * and the server, never here.
	 *
	 * `?id=` opens one application and `?view=` one of the two views, which is
	 * how the overview and the people screen hand work over. A name in a pile
	 * opens beside the pile, so reading one never loses your place in it.
	 */
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { admin } from '$lib/content/admin';
	import {
		isParked,
		isSplit,
		isUnsent,
		myNote,
		nameOf,
		reviewQueue,
		submittedOn,
		Vote,
		type Person,
		type Pile
	} from '$lib/config/review';
	import { UsersStatusOptions } from '$lib/utils/pocketbase-types';
	import { admitFromWaitlist, castVote, loadPeople } from '$lib/review';
	import { dispatchOne, sending, startDispatch } from '$lib/dispatch.svelte';
	import { say } from '$lib/stores/notice.svelte';
	import AdminShell from '$lib/components/admin/AdminShell.svelte';
	import Applicant from '$lib/components/admin/Applicant.svelte';
	import QueueRail from '$lib/components/admin/QueueRail.svelte';
	import TeamRow from '$lib/components/admin/TeamRow.svelte';
	import Piles from '$lib/components/admin/Piles.svelte';
	import CvSheet from '$lib/components/admin/CvSheet.svelte';
	import PersonPanel from '$lib/components/admin/PersonPanel.svelte';
	import VoteNotes from '$lib/components/admin/VoteNotes.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	type View = 'queue' | 'pool';
	const VIEWS: View[] = ['queue', 'pool'];

	let people = $state<Person[]>([]);
	let loading = $state(true);
	let busy = $state(false);
	let error = $state('');
	let view = $state<View>('queue');
	/** Position in the queue. */
	let at = $state(0);
	/** Somebody opened from outside the queue, shown in its place. */
	let peek = $state<string | null>(null);
	/** Voted on during this visit, and so kept in the queue. */
	let kept = $state(new Set<string>());
	let cvOpen = $state(false);
	/** Somebody opened from a pile, beside it. */
	let beside = $state<string | null>(null);
	let search = $state<HTMLInputElement | null>(null);
	let scroller = $state<HTMLElement | null>(null);

	const byId = $derived(new Map(people.map((person) => [person.user.id, person])));
	const queue = $derived(reviewQueue(people, kept));
	const unsent = $derived(people.filter((person) => isUnsent(person.user.status)).length);
	const left = $derived(people.filter((p) => isUnsent(p.user.status) && !p.votes.mine).length);
	/** Everybody in one of the three piles. */
	const piled = $derived(people.filter((p) => isParked(p.user.status) || isSplit(p)).length);
	const current = $derived(
		peek ? (byId.get(peek) ?? null) : (queue[Math.min(at, queue.length - 1)] ?? null)
	);

	async function load() {
		loading = true;
		error = '';
		try {
			({ people } = await loadPeople());
		} catch (e) {
			error = e instanceof Error ? e.message : admin.queue.failed;
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		load();
	});

	// `?view=` and `?id=` are honoured once, then cleared, so a refresh does not
	// jump back to them.
	$effect(() => {
		const params = page.url.searchParams;
		const wanted = params.get('view') as View | null;
		const id = params.get('id');
		if (loading || (!wanted && !id)) return;
		if (wanted && VIEWS.includes(wanted)) view = wanted;
		if (id) open(id);
		goto('/admin/review', { replaceState: true, noScroll: true, keepFocus: true });
	});

	/** Open somebody in the review view: in the queue if they are in it. */
	function open(id: string) {
		view = 'queue';
		beside = null;
		const index = queue.findIndex((person) => person.user.id === id);
		if (index >= 0) {
			at = index;
			peek = null;
		} else peek = id;
		scroller?.scrollTo({ top: 0 });
	}

	function move(by: number) {
		if (!queue.length) return;
		peek = null;
		at = Math.max(0, Math.min(queue.length - 1, at + by));
		scroller?.scrollTo({ top: 0 });
	}

	/**
	 * Casts, changes or takes back this reviewer's vote. Where the person lands
	 * comes back from the server. From the queue, a cast vote moves on to the
	 * next person still waiting; taking a vote back stays put.
	 */
	async function vote(
		person: Person,
		choice: Vote | null,
		{ advance = true, note }: { advance?: boolean; note?: string } = {}
	) {
		if (busy || !isUnsent(person.user.status)) return;
		const before = { vote: person.votes.mine, note: myNote(person.votes) };
		const from = { at, peek };
		busy = true;
		error = '';
		try {
			const updated = await castVote(person, choice, choice ? note : undefined);
			people = people.map((p) => (p.user.id === updated.user.id ? updated : p));
			kept = new Set(kept).add(person.user.id);

			const undo = () => {
				at = from.at;
				peek = from.peek;
				vote(updated, before.vote, { advance: false, note: before.note });
			};
			const name = nameOf(person).split(/[\s@]/)[0];
			const done = admin.queue.done;
			if (choice === before.vote && note !== undefined) say(admin.notes.saved, undo);
			else say(choice ? done[choice](name) : done.none(name), undo);

			if (choice && choice !== before.vote && advance && !peek && view === 'queue') {
				const index = queue.findIndex((p) => p.user.id === person.user.id);
				const next = queue.findIndex((p, i) => i > index && !p.votes.mine);
				at = next >= 0 ? next : Math.min(index + 1, queue.length - 1);
				scroller?.scrollTo({ top: 0 });
			}
		} catch (e) {
			error = e instanceof Error ? e.message : admin.queue.decisionFailed;
		} finally {
			busy = false;
		}
	}

	/* ---- the reviewer's note on the person on screen ---- */
	let draft = $state('');
	let noteInput = $state<HTMLInputElement | null>(null);
	const savedNote = $derived(current ? myNote(current.votes) : '');
	const noteChanged = $derived(draft.trim() !== savedNote);

	// A new person on screen starts from whatever this reviewer wrote about them.
	$effect(() => {
		draft = current ? myNote(current.votes) : '';
	});

	/** Casts a vote from the queue, taking the note being written with it. */
	const decide = (person: Person, choice: Vote | null) =>
		vote(person, choice, { note: noteChanged ? draft : undefined });

	/** Saves an edited note on a vote already cast. Before a vote, it waits for one. */
	function saveNote() {
		if (current?.votes.mine && noteChanged)
			vote(current, current.votes.mine, { advance: false, note: draft });
	}

	/**
	 * Starts sending a pile. The send runs on the server; the corner of every
	 * staff screen follows it, and the people here reload when it ends.
	 */
	async function send(pile: Pile) {
		error = '';
		try {
			await startDispatch(pile);
		} catch (e) {
			const refused = (e as { status?: number })?.status === 409;
			error = refused ? admin.pool.busy : e instanceof Error ? e.message : admin.pool.failed;
		}
	}

	/** Sends one person's decision now, without the rest of their pile. */
	async function sendOne(person: Person) {
		error = '';
		busy = true;
		try {
			const { status } = await dispatchOne(person.user.id);
			people = people.map((p) =>
				p.user.id === person.user.id ? { ...p, user: { ...p.user, status } } : p
			);
			say(admin.pool.one.sent(nameOf(person)));
		} catch (e) {
			const refused = (e as { status?: number })?.status === 409;
			error = refused ? admin.pool.busy : e instanceof Error ? e.message : admin.pool.failed;
		} finally {
			busy = false;
		}
	}

	/**
	 * A place has freed up: this person leaves the waitlist for the queue, and
	 * the screen moves to them there so the next thing is their vote.
	 */
	async function admit(person: Person) {
		if (busy) return;
		error = '';
		busy = true;
		try {
			const updated = await admitFromWaitlist(person);
			people = people.map((p) => (p.user.id === updated.user.id ? updated : p));
			say(admin.queue.admitted(nameOf(person)));
			open(updated.user.id);
		} catch (e) {
			error = e instanceof Error ? e.message : admin.queue.admitFailed;
		} finally {
			busy = false;
		}
	}

	// A send that ends moved people out of the piles: read them again.
	let seen = sending.finished;
	$effect(() => {
		if (sending.finished === seen) return;
		seen = sending.finished;
		load();
	});

	function onKey(event: KeyboardEvent) {
		if (event.key === 'Escape' && cvOpen) {
			cvOpen = false;
			return;
		}
		const target = event.target as HTMLElement | null;
		if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
		if (event.metaKey || event.ctrlKey || event.altKey || view !== 'queue') return;

		const key = event.key.toLowerCase();
		if (key === 'escape' && peek) peek = null;
		else if (key === 'a' && current)
			decide(current, current.votes.mine === Vote.FOR ? null : Vote.FOR);
		else if (key === 'd' && current)
			decide(current, current.votes.mine === Vote.AGAINST ? null : Vote.AGAINST);
		else if (key === 'n' && current && isUnsent(current.user.status)) noteInput?.focus();
		else if (key === 'arrowright' || key === 'j') move(1);
		else if (key === 'arrowleft' || key === 'k') move(-1);
		else if (key === 'c' && current?.profile?.cv) cvOpen = !cvOpen;
		else if (key === '/') search?.focus();
		else if (/^[1-4]$/.test(key) && current?.team) {
			const id = [current.team.leader, ...(current.team.team_members ?? [])][Number(key) - 1];
			if (id) open(id);
		} else return;
		event.preventDefault();
	}

	/** Why a record opened from outside the queue is not in it. */
	const outside = (person: Person) =>
		person.user.status === UsersStatusOptions.DRAFT
			? admin.queue.outside.DRAFT
			: person.user.status === UsersStatusOptions.WAITLIST
				? admin.queue.outside.WAITLIST
				: person.user.status === UsersStatusOptions.WITHDRAWN
					? admin.queue.outside.WITHDRAWN
					: isUnsent(person.user.status)
						? admin.queue.outside.voted
						: admin.queue.outside.sent;

	const closed = (person: Person) =>
		person.user.status === UsersStatusOptions.DRAFT
			? admin.queue.closed.DRAFT
			: person.user.status === UsersStatusOptions.WAITLIST
				? admin.queue.closed.WAITLIST(submittedOn(person.user))
				: person.user.status === UsersStatusOptions.WITHDRAWN
					? admin.queue.closed.WITHDRAWN
					: admin.queue.closed.sent;

	const counts = $derived({ queue: left, pool: piled });

	const update = (updated: Person) => {
		people = people.map((person) => (person.user.id === updated.user.id ? updated : person));
	};
</script>

<svelte:window onkeydown={onKey} />

<AdminShell title={admin.review.title} bare>
	<!-- On a laptop the screen is one viewport tall and each column scrolls on
	     its own: a long queue must not stretch the page, or the vote bar and the
	     record scroll away with it. The single grid row is pinned to that height
	     (minmax(0, 1fr)), and the frame is a fixed height rather than flex-1, which
	     would let it grow with whatever it holds. -->
	<div class="flex min-h-0 flex-1 flex-col lg:h-[calc(100dvh-3.5rem)] lg:flex-none">
		<div
			class="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-border-subtle bg-surface-raised px-4 pt-3 sm:px-6"
		>
			<h1 class="mb-3 text-[1.25rem] font-medium tracking-[-0.02em]">{admin.review.title}</h1>
			<div
				role="tablist"
				aria-label={admin.review.title}
				class="flex gap-0.5 self-end overflow-x-auto"
			>
				{#each VIEWS as key (key)}
					<button
						type="button"
						role="tab"
						aria-selected={view === key}
						onclick={() => {
							view = key;
							beside = null;
						}}
						class="border-b-2 border-transparent px-3 pt-2 pb-2.5 text-[0.875rem] whitespace-nowrap text-ink-muted transition-colors duration-150 hover:text-ink aria-selected:border-ink aria-selected:text-ink"
					>
						{admin.review.views[key]}
						{#if !loading}
							<span
								class="ml-1.5 rounded-full px-1.5 py-px text-[0.75rem] tabular-nums {view === key
									? 'bg-ink text-white'
									: 'bg-paper-sunk text-ink-muted'}">{counts[key]}</span
							>
						{/if}
					</button>
				{/each}
			</div>
			<div class="mb-3 ml-auto flex items-center gap-4">
				{#if view === 'queue'}
					<p class="hidden text-[0.75rem] text-ink-muted xl:block">{admin.review.keys}</p>
				{/if}
				<button
					type="button"
					onclick={load}
					disabled={loading}
					class="rounded-md border border-border-subtle px-3 py-1.5 text-[0.8125rem] transition-colors duration-150 hover:border-ink/25 hover:bg-surface disabled:opacity-50"
				>
					{admin.queue.refresh}
				</button>
			</div>
		</div>

		{#if error}
			<p
				class="flex flex-wrap items-center gap-3 border-b border-danger/30 bg-danger/5 px-4 py-2.5 text-[0.875rem] text-danger sm:px-6"
				role="alert"
			>
				<Icon name="alert" size="1.05rem" />
				{error}
				<button type="button" onclick={load} class="underline underline-offset-2">
					{admin.queue.retry}
				</button>
			</p>
		{/if}

		{#if loading}
			<!-- The shape of the screen that is coming, not a spinner over nothing. -->
			<div
				class="grid min-h-0 flex-1 lg:grid-cols-[18rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]"
				aria-busy="true"
			>
				<span class="sr-only">{admin.queue.loading}</span>
				<div
					class="hidden flex-col gap-2 border-r border-border-subtle bg-surface-raised p-4 lg:flex"
				>
					{#each Array(10), i (i)}
						<div class="h-6 animate-pulse rounded bg-paper-sunk"></div>
					{/each}
				</div>
				<div class="flex flex-col gap-4 p-6 sm:px-12">
					<div class="h-7 w-64 animate-pulse rounded bg-paper-sunk"></div>
					<div class="h-4 w-96 max-w-full animate-pulse rounded bg-paper-sunk"></div>
					<div class="mt-6 h-24 max-w-[62rem] animate-pulse rounded bg-paper-sunk"></div>
					<div class="h-40 max-w-[62rem] animate-pulse rounded bg-paper-sunk"></div>
				</div>
			</div>
		{:else if view === 'queue'}
			<div
				class="grid min-h-0 flex-1 lg:grid-cols-[18rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]"
			>
				<QueueRail
					{queue}
					{byId}
					currentId={peek ? null : (current?.user.id ?? null)}
					{left}
					total={unsent}
					onopen={open}
					bind:search
				/>

				<section class="flex min-h-0 flex-col" aria-label={admin.review.views.queue}>
					{#if current}
						<div bind:this={scroller} class="min-h-0 flex-1 lg:overflow-y-auto">
							<Applicant person={current} oncv={() => (cvOpen = true)}>
								{#snippet above()}
									{#if peek}
										<p
											class="flex flex-wrap items-center gap-2.5 rounded-md bg-paper-sunk px-3.5 py-2 text-[0.84375rem] text-ink-muted"
										>
											<Icon name="alert" size="0.95rem" />
											<span>{nameOf(current).split(/[\s@]/)[0]} {outside(current)}</span>
											<button
												type="button"
												onclick={() => (peek = null)}
												class="ml-auto rounded px-2 py-0.5 text-ink transition-colors duration-150 hover:bg-surface-raised"
											>
												{admin.queue.back}
											</button>
										</p>
									{/if}
								{/snippet}
								{#snippet context()}
									<TeamRow person={current} {byId} onopen={open} />
								{/snippet}
								{#snippet after()}
									{#if current.votes.notes.some((note) => !note.mine)}
										<section class="max-w-[68ch]">
											<h3 class="mb-2 text-[0.8125rem] font-medium text-ink-muted">
												{admin.notes.title}
											</h3>
											<VoteNotes notes={current.votes.notes} excludeMine />
										</section>
									{/if}
								{/snippet}
							</Applicant>
						</div>

						<div
							class="sticky bottom-0 flex flex-wrap items-center gap-x-5 gap-y-2.5 border-t border-border-subtle bg-surface-raised px-4 py-3 sm:px-[clamp(1.25rem,3.4vw,3.25rem)]"
						>
							{#if isUnsent(current.user.status)}
								<label class="flex min-w-0 flex-[1_1_18rem] flex-col gap-1">
									<span class="sr-only">{admin.notes.label}</span>
									<input
										bind:this={noteInput}
										bind:value={draft}
										type="text"
										maxlength="500"
										placeholder={admin.notes.placeholder}
										onkeydown={(event) => {
											if (event.key === 'Enter') {
												saveNote();
												noteInput?.blur();
											} else if (event.key === 'Escape') {
												draft = savedNote;
												noteInput?.blur();
											}
										}}
										onblur={(event) => {
											// Leaving for a vote button sends the note with that vote.
											const next = event.relatedTarget as HTMLElement | null;
											if (!next?.closest('[data-vote]')) saveNote();
										}}
										class="w-full rounded-md border border-border-subtle bg-surface px-3 py-2 text-[0.875rem] placeholder:text-ink-muted focus:bg-surface-raised"
									/>
									{#if noteChanged && !current.votes.mine}
										<span class="text-[0.75rem] text-ink-muted">{admin.notes.unsaved}</span>
									{/if}
								</label>
							{:else}
								<p class="min-w-0 flex-[1_1_16rem] text-[0.8125rem] text-ink-muted">
									{closed(current)}
								</p>
							{/if}
							{#if current.user.status === UsersStatusOptions.WAITLIST}
								<!-- Voting opens once they are in the queue, so the one action
								     a waitlisted record offers takes the place of the vote. -->
								<button
									type="button"
									disabled={busy}
									onclick={() => admit(current)}
									class="inline-flex items-center gap-2.5 rounded-md border border-ink bg-ink px-4 py-2.5 text-[0.9375rem] font-medium whitespace-nowrap text-white transition-colors duration-150 hover:bg-ink/85 disabled:opacity-40"
								>
									<Icon name="hourglass" size="1rem" />
									{admin.queue.admit}
								</button>
							{:else}
								<div class="flex gap-2.5">
									{#each [Vote.AGAINST, Vote.FOR] as side (side)}
										{@const pressed = current.votes.mine === side}
										<button
											type="button"
											data-vote={side}
											aria-pressed={pressed}
											disabled={busy || !isUnsent(current.user.status)}
											onclick={() => decide(current, pressed ? null : side)}
											class="inline-flex items-center gap-2.5 rounded-md border px-4 py-2.5 text-[0.9375rem] font-medium whitespace-nowrap transition-[background-color,border-color,color,box-shadow] duration-150 disabled:opacity-40 {side ===
											Vote.FOR
												? 'border-teal-700 bg-teal-700 text-white hover:border-teal-600 hover:bg-teal-600 aria-pressed:shadow-[0_0_0_3px_rgba(33,145,140,0.25)]'
												: 'border-danger/40 bg-surface-raised text-danger hover:border-danger hover:bg-danger/5 aria-pressed:border-danger aria-pressed:bg-danger aria-pressed:text-white'}"
										>
											<Icon name={side === Vote.FOR ? 'check' : 'close'} size="1rem" />
											{pressed ? admin.queue.voted[side] : admin.queue.votes[side]}
											<!-- 75% opacity put this hint at 3.6:1 on the teal button and 4.1:1 on
											     the red one; 95% clears 4.5:1 on both, pressed or not, and still
											     reads a notch under the label beside it. -->
											<kbd
												class="rounded border border-current px-1 font-mono text-[0.6875rem] opacity-95"
												>{side === Vote.FOR ? 'A' : 'D'}</kbd
											>
										</button>
									{/each}
								</div>
							{/if}
							<div class="flex gap-1">
								<button
									type="button"
									onclick={() => move(-1)}
									aria-label={admin.queue.prev}
									class="grid size-10 place-items-center rounded-md border border-border-subtle transition-colors duration-150 hover:border-ink/25 hover:bg-surface"
								>
									<Icon name="arrow-right" size="1rem" class="rotate-180" />
								</button>
								<button
									type="button"
									onclick={() => move(1)}
									aria-label={admin.queue.next}
									class="grid size-10 place-items-center rounded-md border border-border-subtle transition-colors duration-150 hover:border-ink/25 hover:bg-surface"
								>
									<Icon name="arrow-right" size="1rem" />
								</button>
							</div>
						</div>
					{:else}
						<div class="m-auto max-w-[46ch] px-4 py-16 text-center">
							<span
								class="mx-auto mb-4 grid size-11 place-items-center rounded-full bg-teal-700/10 text-teal-700"
							>
								<Icon name="check" size="1.3rem" />
							</span>
							<h2 class="text-[1.125rem] font-medium">{admin.queue.empty}</h2>
							<p class="mt-2 text-[0.9375rem] leading-[1.5] text-ink-muted">
								{admin.queue.emptyBody}
							</p>
						</div>
					{/if}
				</section>
			</div>
		{:else}
			<div class="min-h-0 flex-1 overflow-y-auto px-4 pt-5 pb-10 sm:px-6">
				<div class="mx-auto max-w-[80rem]">
					<Piles
						{people}
						{byId}
						{busy}
						sending={!!sending.job?.running}
						onvote={(person, choice) => vote(person, choice, { advance: false })}
						onsend={send}
						onsendone={sendOne}
						onopen={(id) => (beside = id)}
					/>
				</div>
			</div>
		{/if}
	</div>

	<CvSheet
		profile={cvOpen && current?.profile?.cv ? current.profile : null}
		onclose={() => (cvOpen = false)}
	/>

	<PersonPanel
		person={beside ? (byId.get(beside) ?? null) : null}
		{byId}
		onclose={() => (beside = null)}
		onopen={(id) => (beside = id)}
		onupdate={update}
		onwithdrawn={load}
	/>
</AdminShell>
