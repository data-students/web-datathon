<script lang="ts">
	/**
	 * Where applications are decided: the queue, the pool, and everybody.
	 *
	 * Reviewing runs for weeks and every applicant has to hear on the same day,
	 * so a decision is no longer sent when it is made. Accept or decline parks
	 * the person in a pool every reviewer shares, and one dispatch at the end
	 * mails the lot. That one change is what the screen is shaped around:
	 *
	 * - **Two buttons, not four.** The job has two answers. "Send back for
	 *   changes" asked staff to pick a third while mailing somebody to say their
	 *   form needed something without anywhere to say what, and "skip" was a
	 *   button for moving on, which is what the arrows are for.
	 * - **No confirmation step.** Nothing is sent, so nothing needs guarding. A
	 *   decision is a keystroke and a mistake is another keystroke. The old
	 *   screen asked twice for every approval because the approval was final;
	 *   this one asks once, at the end, for the whole batch.
	 * - **The register is here.** Deciding constantly raises "did we already
	 *   turn her down?", and answering it in another tab loses your place.
	 *
	 * `?id=` opens the queue at one person, which is how the dashboard hands an
	 * application over.
	 */
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { pb } from '$lib/utils/pocketbase';
	import {
		UsersStatusOptions,
		type ProfilesResponse,
		type UsersResponse
	} from '$lib/utils/pocketbase-types';
	import { admin } from '$lib/content/admin';
	import { isParked, isUndecided, type Person } from '$lib/config/review';
	import AdminShell from '$lib/components/admin/AdminShell.svelte';
	import Applicant from '$lib/components/admin/Applicant.svelte';
	import Register from '$lib/components/admin/Register.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	type Decision = UsersStatusOptions.ACCEPTED | UsersStatusOptions.DECLINED;

	let people = $state<Person[]>([]);
	let loading = $state(true);
	let saving = $state(false);
	let sending = $state(false);
	let error = $state('');
	let notice = $state('');
	let at = $state(0);

	/** Everyone submitted and undecided, oldest first: the queue. */
	const queue = $derived(people.filter((person) => isUndecided(person.user.status)));
	const current = $derived(queue[at] ?? null);
	const total = $derived(queue.length);

	const pool = $derived(people.filter((person) => isParked(person.user.status)));
	const accepted = $derived(pool.filter((p) => p.user.status === UsersStatusOptions.ACCEPTED));
	const declined = $derived(pool.filter((p) => p.user.status === UsersStatusOptions.DECLINED));

	async function load() {
		loading = true;
		error = '';
		try {
			const [users, profiles] = await Promise.all([
				pb.collection('users').getFullList<UsersResponse>({ sort: 'created' }),
				pb.collection('profiles').getFullList<ProfilesResponse>()
			]);
			const byUid = new Map(profiles.map((profile) => [profile.uid, profile]));
			people = users.map((user) => ({ user, profile: byUid.get(user.id) ?? null }));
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
	 * Staff cannot PATCH a participant directly — `users.updateRule` stays closed
	 * so that reviewing cannot also change somebody's email or password. Every
	 * move between the queue and the two pools goes through the one endpoint
	 * that exists for it, which refuses anything already sent.
	 */
	async function setStatus(userId: string, decision: Decision | UsersStatusOptions.PENDING) {
		if (saving) return;
		saving = true;
		error = '';
		notice = '';
		try {
			await pb.send(`/api/applications/${userId}/review`, {
				method: 'POST',
				body: { decision }
			});
			people = people.map((person) =>
				person.user.id === userId
					? { ...person, user: { ...person.user, status: decision } }
					: person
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
		if (key === 'a') setStatus(current.user.id, UsersStatusOptions.ACCEPTED);
		else if (key === 'd') setStatus(current.user.id, UsersStatusOptions.DECLINED);
		else if (event.key === 'ArrowRight') move(1);
		else if (event.key === 'ArrowLeft') move(-1);
		else return;
		event.preventDefault();
	}

	const decisions: { value: Decision; tone: string }[] = [
		{
			value: UsersStatusOptions.ACCEPTED,
			tone: 'border-teal-700 bg-teal-700 text-white hover:border-teal-600 hover:bg-teal-600'
		},
		{
			value: UsersStatusOptions.DECLINED,
			tone: 'border-danger/40 text-danger hover:border-danger hover:bg-danger/5'
		}
	];

	const nameOf = (person: Person) => person.profile?.name || person.user.email;

	/** The two halves of the pool, each knowing what its rows flip to. */
	const groups = $derived<{ rows: Person[]; label: string; other: Decision; flip: string }[]>([
		{
			rows: accepted,
			label: admin.pool.accepted,
			other: UsersStatusOptions.DECLINED,
			flip: admin.pool.flipToDeclined
		},
		{
			rows: declined,
			label: admin.pool.declined,
			other: UsersStatusOptions.ACCEPTED,
			flip: admin.pool.flipToAccepted
		}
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
					<h2 class="text-[0.75rem] tracking-[0.04em] text-ink-muted uppercase">
						{admin.queue.decide}
					</h2>

					<div class="mt-3 flex flex-col gap-2.5">
						{#each decisions as decision (decision.value)}
							<div>
								<button
									type="button"
									disabled={saving}
									onclick={() => setStatus(current.user.id, decision.value)}
									class="w-full rounded-md border px-3 py-2.5 text-[0.9375rem] transition-colors duration-150 disabled:opacity-60 {decision.tone}"
								>
									{admin.queue.decisions[decision.value]}
								</button>
								<p class="mt-1.5 text-[0.8125rem] leading-[1.4] text-ink-muted">
									{admin.queue.decisionHints[decision.value]}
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
								{#each group.rows as person (person.user.id)}
									<li
										class="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border-subtle px-4 py-2.5 last:border-0"
									>
										<span class="min-w-0 flex-1 truncate text-[0.875rem]">{nameOf(person)}</span>
										<button
											type="button"
											disabled={saving}
											onclick={() => setStatus(person.user.id, group.other)}
											class="rounded-md border border-border-subtle px-2.5 py-1 text-[0.8125rem] whitespace-nowrap transition-colors duration-150 hover:border-ink/25 hover:bg-surface disabled:opacity-50"
										>
											{group.flip}
										</button>
										<button
											type="button"
											disabled={saving}
											onclick={() => setStatus(person.user.id, UsersStatusOptions.PENDING)}
											class="rounded-md px-2 py-1 text-[0.8125rem] whitespace-nowrap text-ink-muted transition-colors duration-150 hover:bg-surface hover:text-ink disabled:opacity-50"
										>
											{admin.pool.requeue}
										</button>
									</li>
								{:else}
									<li class="px-4 py-5 text-center text-[0.875rem] text-ink-muted">
										{admin.pool.empty}
									</li>
								{/each}
							</ul>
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
