<script lang="ts">
	/**
	 * Where applications are decided: your queue, the pool, and everybody.
	 *
	 * Every reviewer votes on every application, and the votes decide the pool:
	 * one vote for is an acceptance, and with none for, one against is a
	 * refusal (`poolFor` in `status.go` owns that rule). Reviewing runs for
	 * weeks and every applicant has to hear on the same day, so nothing is sent
	 * when a vote is cast; one dispatch at the end mails the lot. That is what
	 * the screen is shaped around:
	 *
	 * - **Your queue, not the queue.** It holds every unsent application *you*
	 *   have not voted on, oldest submission first, whether or not somebody
	 *   else already has. A colleague's vote does not take anyone off your list.
	 * - **Two buttons.** The job has two answers, and moving on is what the
	 *   arrows are for.
	 * - **No confirmation step.** Nothing is sent, so nothing needs guarding. A
	 *   vote is a keystroke and a mistake is another keystroke, from the pool.
	 * - **The register is here.** Deciding constantly raises "did we already
	 *   turn her down?", and answering it in another tab loses your place.
	 *
	 * `?id=` opens the queue at one person, which is how the dashboard hands an
	 * application over.
	 */
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/utils/pocketbase';
	import { UsersStatusOptions } from '$lib/utils/pocketbase-types';
	import { admin } from '$lib/content/admin';
	import {
		awaitsMyVote,
		bySubmission,
		isParked,
		previewOf,
		teammatesOf,
		Vote,
		type Person
	} from '$lib/config/review';
	import { castVote, loadPeople } from '$lib/review';
	import AdminShell from '$lib/components/admin/AdminShell.svelte';
	import Applicant from '$lib/components/admin/Applicant.svelte';
	import MyVote from '$lib/components/admin/MyVote.svelte';
	import ShowMore from '$lib/components/admin/ShowMore.svelte';
	import StatusMark from '$lib/components/admin/StatusMark.svelte';
	import Register from '$lib/components/admin/Register.svelte';
	import VoteTally from '$lib/components/admin/VoteTally.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	let people = $state<Person[]>([]);
	let loading = $state(true);
	let saving = $state(false);
	let sending = $state(false);
	let error = $state('');
	let notice = $state('');
	let at = $state(0);

	/** Everything waiting on this reviewer's vote, oldest submission first. */
	const queue = $derived(people.filter(awaitsMyVote).sort(bySubmission));
	const current = $derived(queue[at] ?? null);
	const total = $derived(queue.length);

	const byId = $derived(new Map(people.map((person) => [person.user.id, person])));
	/** The current applicant's teammates, themselves excluded. */
	const teammates = $derived(
		current?.team
			? teammatesOf(current.team, byId).filter((person) => person.user.id !== current.user.id)
			: []
	);

	/** Open the queue at a teammate, if they are still in it. */
	function openInQueue(id: string) {
		const index = queue.findIndex((person) => person.user.id === id);
		if (index >= 0) at = index;
	}

	const pool = $derived(people.filter((person) => isParked(person.user.status)).sort(bySubmission));
	const accepted = $derived(pool.filter((p) => p.user.status === UsersStatusOptions.ACCEPTED));
	const declined = $derived(pool.filter((p) => p.user.status === UsersStatusOptions.DECLINED));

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

	// A `?id=` from the dashboard opens the queue on that application. It is
	// cleared once honoured so a later refresh does not jump back to it.
	$effect(() => {
		const wanted = page.url.searchParams.get('id');
		if (!wanted || loading) return;
		const index = queue.findIndex((person) => person.user.id === wanted);
		if (index >= 0) at = index;
		goto('/admin/review', { replaceState: true, noScroll: true, keepFocus: true });
	});

	/**
	 * Casts, changes or takes back this reviewer's vote. The pool the person
	 * lands in comes back from the server, which derives it from everybody's
	 * votes; the screen never decides it.
	 */
	async function vote(person: Person, choice: Vote | null) {
		if (saving) return;
		saving = true;
		error = '';
		notice = '';
		try {
			const updated = await castVote(person, choice);
			people = people.map((candidate) =>
				candidate.user.id === updated.user.id ? updated : candidate
			);
			// The queue shrank under the pointer; stay in range rather than
			// falling off the end of it.
			if (at >= queue.length) at = Math.max(0, queue.length - 1);
		} catch (e) {
			error = e instanceof Error ? e.message : admin.queue.decisionFailed;
		} finally {
			saving = false;
		}
	}

	async function dispatch() {
		const message = admin.pool.confirm
			.replace('{accepted}', String(accepted.length))
			.replace('{declined}', String(declined.length));
		if (!confirm(message)) return;

		sending = true;
		error = '';
		notice = '';
		try {
			const result = await pb.send<{ verified: number; rejected: number; failed: number }>(
				'/api/applications/dispatch',
				{ method: 'POST' }
			);
			notice = admin.pool.sent
				.replace('{verified}', String(result.verified))
				.replace('{rejected}', String(result.rejected));
			if (result.failed) {
				notice += ' ' + admin.pool.partial.replace('{failed}', String(result.failed));
			}
			await load();
		} catch (e) {
			error = e instanceof Error ? e.message : admin.pool.failed;
		} finally {
			sending = false;
		}
	}

	function move(by: number) {
		if (total < 2) return;
		at = (at + by + total) % total;
	}

	function onKey(event: KeyboardEvent) {
		const target = event.target as HTMLElement | null;
		if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
		if (event.metaKey || event.ctrlKey || event.altKey) return;
		if (!current) return;

		const key = event.key.toLowerCase();
		if (key === 'a') vote(current, Vote.FOR);
		else if (key === 'd') vote(current, Vote.AGAINST);
		else if (event.key === 'ArrowRight') move(1);
		else if (event.key === 'ArrowLeft') move(-1);
		else return;
		event.preventDefault();
	}

	const choices: { value: Vote; tone: string }[] = [
		{
			value: Vote.FOR,
			tone: 'border-teal-700 bg-teal-700 text-white hover:border-teal-600 hover:bg-teal-600'
		},
		{
			value: Vote.AGAINST,
			tone: 'border-danger/40 text-danger hover:border-danger hover:bg-danger/5'
		}
	];

	const nameOf = (person: Person) => person.profile?.name || person.user.email;

	/** Which halves of the pool are unfolded, by label. */
	let poolOpen = $state<Record<string, boolean>>({});

	const groups = $derived([
		{ rows: accepted, label: admin.pool.accepted },
		{ rows: declined, label: admin.pool.declined }
	]);
</script>

<svelte:window onkeydown={onKey} />

<AdminShell title={admin.queue.title}>
	{#snippet actions()}
		{#if !loading && total > 0}
			<p class="text-[0.875rem] text-ink-muted tabular-nums">
				{admin.queue.position.replace('{n}', String(at + 1)).replace('{total}', String(total))}
			</p>
		{/if}
		<button
			type="button"
			onclick={load}
			disabled={loading}
			class="rounded-md border border-border-subtle px-3 py-1.5 text-[0.875rem] transition-colors duration-150 hover:border-ink/25 hover:bg-surface disabled:opacity-50"
		>
			{admin.queue.refresh}
		</button>
	{/snippet}

	{#if error}
		<p
			class="mb-5 flex flex-wrap items-center gap-3 rounded-md border border-danger/30 bg-danger/5 px-4 py-3 text-[0.875rem] text-danger"
			role="alert"
		>
			<Icon name="alert" size="1.1rem" />
			{error}
			<button type="button" onclick={load} class="underline underline-offset-2">
				{admin.queue.retry}
			</button>
		</p>
	{/if}

	{#if notice}
		<p
			role="status"
			class="mb-5 flex items-center gap-3 rounded-md border border-teal-700/30 bg-teal-700/5 px-4 py-3 text-[0.875rem] text-teal-700"
		>
			<Icon name="check" size="1.1rem" />
			{notice}
		</p>
	{/if}

	<!-- 1. The queue -->
	{#if loading}
		<!-- A skeleton of the record that is coming, not a spinner over nothing. -->
		<div class="rounded-lg border border-border-subtle bg-surface-raised p-6" aria-busy="true">
			<span class="sr-only">{admin.queue.loading}</span>
			<div class="h-6 w-56 animate-pulse rounded bg-border-subtle"></div>
			<div class="mt-3 h-4 w-72 animate-pulse rounded bg-border-subtle"></div>
			<div class="mt-8 grid gap-5 sm:grid-cols-2">
				{#each Array(8), i (i)}
					<div>
						<div class="h-3 w-20 animate-pulse rounded bg-border-subtle"></div>
						<div class="mt-2 h-4 w-40 animate-pulse rounded bg-border-subtle"></div>
					</div>
				{/each}
			</div>
		</div>
	{:else if !current}
		<div class="rounded-lg border border-border-subtle bg-surface-raised p-10 text-center">
			<span
				class="inline-flex size-11 items-center justify-center rounded-full bg-teal-700/10 text-teal-700"
			>
				<Icon name="check" size="1.4rem" />
			</span>
			<h2 class="mt-4 text-[1.125rem] font-medium">{admin.queue.empty}</h2>
			<p class="mx-auto mt-2 max-w-[42ch] text-[0.9375rem] leading-[1.5] text-ink-muted">
				{admin.queue.emptyBody}
			</p>
		</div>
	{:else}
		<div class="grid items-start gap-6 lg:grid-cols-[1fr_19rem]">
			<Applicant user={current.user} profile={current.profile} />

			<aside class="lg:sticky lg:top-20">
				<div class="rounded-lg border border-border-subtle bg-surface-raised p-5">
					<!-- Who they came with. Friends apply together, and this is what lets
					     a reviewer take a group together rather than split it. -->
					<div class="mb-4 border-b border-border-subtle pb-4">
						<div class="flex items-baseline justify-between gap-3">
							<h2 class="text-[0.75rem] tracking-[0.04em] text-ink-muted uppercase">
								{admin.queue.team}
							</h2>
							{#if current.team}
								<span class="truncate text-[0.875rem] font-medium">{current.team.name}</span>
							{/if}
						</div>
						{#if current.team}
							{#if teammates.length}
								<ul class="mt-3 flex flex-col gap-2">
									{#each teammates as mate (mate.user.id)}
										{@const queued = awaitsMyVote(mate)}
										<li class="flex items-center gap-2.5 text-[0.875rem]">
											<StatusMark status={mate.user.status} />
											{#if queued}
												<button
													type="button"
													onclick={() => openInQueue(mate.user.id)}
													title={admin.queue.teammateInQueue}
													class="min-w-0 truncate text-left underline decoration-border-subtle underline-offset-2 hover:decoration-current"
												>
													{nameOf(mate)}
												</button>
											{:else}
												<span class="min-w-0 truncate">{nameOf(mate)}</span>
											{/if}
											<span class="ml-auto"><VoteTally votes={mate.votes} /></span>
										</li>
									{/each}
								</ul>
							{/if}
						{:else}
							<p class="mt-2 text-[0.875rem] text-ink-muted">
								{current.profile?.participation === 'SOLO' ? admin.queue.solo : admin.queue.noTeam}
							</p>
						{/if}
					</div>

					<!-- What colleagues have said so far. It is here rather than hidden
					     because the rule is "one advocate is enough": knowing somebody
					     already vouched for an application is part of reading it. -->
					<div
						class="mb-4 flex items-center justify-between gap-3 border-b border-border-subtle pb-4"
					>
						<h2 class="text-[0.75rem] tracking-[0.04em] text-ink-muted uppercase">
							{admin.queue.sofar}
						</h2>
						<VoteTally votes={current.votes} />
					</div>

					<h2 class="text-[0.75rem] tracking-[0.04em] text-ink-muted uppercase">
						{admin.queue.decide}
					</h2>

					<div class="mt-3 flex flex-col gap-2.5">
						{#each choices as choice (choice.value)}
							<div>
								<button
									type="button"
									disabled={saving}
									onclick={() => vote(current, choice.value)}
									class="w-full rounded-md border px-3 py-2.5 text-[0.9375rem] transition-colors duration-150 disabled:opacity-60 {choice.tone}"
								>
									{admin.queue.votes[choice.value]}
								</button>
								<p class="mt-1.5 text-[0.8125rem] leading-[1.4] text-ink-muted">
									{admin.queue.voteHints[choice.value]}
								</p>
							</div>
						{/each}
					</div>

					<p
						class="mt-5 border-t border-border-subtle pt-4 text-[0.8125rem] leading-[1.45] text-ink-muted"
					>
						{admin.queue.reversible}
					</p>

					{#if total > 1}
						<!-- Moving on is navigation, not a decision, so it reads as
						     navigation: two arrows, no verb. -->
						<div class="mt-4 flex gap-2">
							<button
								type="button"
								onclick={() => move(-1)}
								class="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-border-subtle px-3 py-2 text-[0.875rem] text-ink-muted transition-colors duration-150 hover:border-ink/25 hover:bg-surface hover:text-ink"
							>
								<Icon name="arrow-right" size="0.9rem" class="rotate-180" />
								{admin.queue.prev}
							</button>
							<button
								type="button"
								onclick={() => move(1)}
								class="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-border-subtle px-3 py-2 text-[0.875rem] text-ink-muted transition-colors duration-150 hover:border-ink/25 hover:bg-surface hover:text-ink"
							>
								{admin.queue.next}
								<Icon name="arrow-right" size="0.9rem" />
							</button>
						</div>
					{/if}
				</div>

				<p class="mt-3 px-1 text-[0.75rem] leading-[1.5] text-ink-muted">
					{admin.queue.shortcuts}
				</p>
			</aside>
		</div>
	{/if}

	<!-- 2. The pool -->
	{#if !loading}
		<section class="mt-10">
			<div class="flex flex-wrap items-end justify-between gap-4">
				<div>
					<h2 class="text-[1.125rem] font-medium">{admin.pool.title}</h2>
					<p class="measure mt-1 text-[0.875rem] leading-[1.5] text-ink-muted">
						{admin.pool.body}
					</p>
				</div>

				{#if pool.length}
					<button
						type="button"
						disabled={sending}
						onclick={dispatch}
						class="rounded-md border border-ink bg-ink px-4 py-2.5 text-[0.9375rem] text-white transition-colors duration-150 hover:bg-graphite disabled:opacity-60"
					>
						{sending
							? admin.pool.sending
							: pool.length === 1
								? admin.pool.sendOne
								: admin.pool.send.replace('{n}', String(pool.length))}
					</button>
				{/if}
			</div>

			{#if !pool.length}
				<div
					class="mt-4 rounded-lg border border-dashed border-border-subtle px-5 py-8 text-center"
				>
					<p class="text-[0.9375rem] font-medium">{admin.pool.empty}</p>
					<p class="mt-1 text-[0.875rem] text-ink-muted">{admin.pool.emptyBody}</p>
				</div>
			{:else}
				<div class="mt-4 grid gap-4 lg:grid-cols-2">
					{#each groups as group (group.label)}
						<div class="rounded-lg border border-border-subtle bg-surface-raised">
							<h3
								class="flex items-center gap-2 border-b border-border-subtle px-4 py-3 text-[0.75rem] tracking-[0.04em] text-ink-muted uppercase"
							>
								{group.label}
								<span class="tabular-nums">{group.rows.length}</span>
							</h3>
							<ul>
								{#each previewOf(group.rows, !!poolOpen[group.label]) as person (person.user.id)}
									<li
										class="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border-subtle px-4 py-2.5 last:border-0"
									>
										<span class="min-w-0 flex-1 truncate text-[0.875rem]">{nameOf(person)}</span>
										<VoteTally votes={person.votes} />
										<MyVote
											mine={person.votes.mine}
											disabled={saving}
											onvote={(choice) => vote(person, choice)}
										/>
									</li>
								{:else}
									<li class="px-4 py-5 text-center text-[0.875rem] text-ink-muted">
										{admin.pool.groupEmpty}
									</li>
								{/each}
							</ul>
							<ShowMore
								total={group.rows.length}
								bind:expanded={
									() => !!poolOpen[group.label],
									(open) => (poolOpen = { ...poolOpen, [group.label]: open })
								}
								class="border-t border-border-subtle"
							/>
						</div>
					{/each}
				</div>
			{/if}
		</section>
	{/if}

	<!-- 3. Everybody -->
	<section class="mt-10">
		<h2 class="mb-4 text-[1.125rem] font-medium">{admin.register.title}</h2>
		<Register
			{people}
			{loading}
			onReview={(id) => (at = queue.findIndex((p) => p.user.id === id))}
		/>
	</section>
</AdminShell>
