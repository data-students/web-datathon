<script lang="ts">
	/**
	 * The review queue: one application at a time, and a decision.
	 *
	 * Staff review in batches, so the screen is built for a stream and not for
	 * browsing — the register is where you go to look somebody up. One record
	 * fills the screen, the decision sits beside it and stays in place while the
	 * record scrolls, and saving loads the next one without losing your place.
	 *
	 * Two of the three decisions are irreversible: `/api/applications/{id}/review`
	 * refuses anything that is not currently PENDING, so an approval or a refusal
	 * cannot be taken back from here. That is the most important fact on the
	 * screen, so it is written on it, and those two ask a second time. Sending an
	 * application back is soft — the applicant fixes it and resubmits — so it
	 * goes in one click.
	 */
	import { pb } from '$lib/utils/pocketbase';
	import {
		UsersStatusOptions,
		type ProfilesResponse,
		type UsersResponse
	} from '$lib/utils/pocketbase-types';
	import { admin } from '$lib/content/admin';
	import AdminShell from '$lib/components/admin/AdminShell.svelte';
	import Applicant from '$lib/components/admin/Applicant.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	interface Application {
		user: UsersResponse;
		profile: ProfilesResponse | null;
	}

	type Decision =
		| UsersStatusOptions.VERIFIED
		| UsersStatusOptions.REJECTED
		| UsersStatusOptions.DRAFT;

	let queue = $state<Application[]>([]);
	let at = $state(0);
	let loading = $state(true);
	let saving = $state(false);
	let error = $state('');
	/** The decision waiting on a second press, when it cannot be undone. */
	let confirming = $state<Decision | null>(null);

	const current = $derived(queue[at] ?? null);
	const total = $derived(queue.length);

	async function load() {
		loading = true;
		error = '';
		try {
			const users = await pb.collection('users').getFullList<UsersResponse>({
				filter: pb.filter('status = {:status}', { status: UsersStatusOptions.PENDING }),
				sort: 'created'
			});

			// Profiles in one request rather than one per applicant.
			const profiles = users.length
				? await pb.collection('profiles').getFullList<ProfilesResponse>({
						filter: users.map((user) => pb.filter('uid = {:uid}', { uid: user.id })).join(' || ')
					})
				: [];

			queue = users.map((user) => ({
				user,
				profile: profiles.find((profile) => profile.uid === user.id) ?? null
			}));
			at = 0;
		} catch (e) {
			error = e instanceof Error ? e.message : admin.queue.failed;
		} finally {
			loading = false;
		}
	}

	// Staff cannot PATCH a participant directly — users.updateRule stays closed so
	// that reviewing cannot also change somebody's email or password. The decision
	// goes through the one endpoint that exists for it.
	async function decide(decision: Decision) {
		if (!current || saving) return;
		saving = true;
		error = '';
		const id = current.user.id;
		try {
			await pb.send(`/api/applications/${id}/review`, { method: 'POST', body: { decision } });
			queue = queue.filter((application) => application.user.id !== id);
			if (at >= queue.length) at = Math.max(0, queue.length - 1);
			confirming = null;
		} catch (e) {
			error = e instanceof Error ? e.message : admin.queue.decisionFailed;
		} finally {
			saving = false;
		}
	}

	function ask(decision: Decision) {
		// Only the two that cannot be undone are worth a second press.
		if (decision === UsersStatusOptions.DRAFT) {
			decide(decision);
			return;
		}
		confirming = confirming === decision ? null : decision;
	}

	function skip() {
		confirming = null;
		if (total > 1) at = (at + 1) % total;
	}

	function onKey(event: KeyboardEvent) {
		const target = event.target as HTMLElement | null;
		if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
		if (event.metaKey || event.ctrlKey || event.altKey) return;
		if (!current) return;

		if (event.key === 'Escape' && confirming) {
			confirming = null;
			return;
		}
		if (event.key === 'Enter' && confirming) {
			event.preventDefault();
			decide(confirming);
			return;
		}

		const key = event.key.toLowerCase();
		if (key === 'a') ask(UsersStatusOptions.VERIFIED);
		else if (key === 't') ask(UsersStatusOptions.REJECTED);
		else if (key === 's') ask(UsersStatusOptions.DRAFT);
		else if (event.key === 'ArrowRight') skip();
		else return;
		event.preventDefault();
	}

	$effect(() => {
		load();
	});

	const decisions: { value: Decision; tone: string }[] = [
		{
			value: UsersStatusOptions.VERIFIED,
			tone: 'border-teal-700 bg-teal-700 text-white hover:bg-teal-600 hover:border-teal-600'
		},
		{
			value: UsersStatusOptions.REJECTED,
			tone: 'border-danger/40 text-danger hover:bg-danger/5 hover:border-danger'
		},
		{
			value: UsersStatusOptions.DRAFT,
			tone: 'border-border-subtle text-ink hover:border-ink/25 hover:bg-surface'
		}
	];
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

	{#if loading}
		<!-- A skeleton of the record that is coming, not a spinner over nothing. -->
		<div class="grid gap-6 lg:grid-cols-[1fr_19rem]" aria-busy="true">
			<div class="rounded-lg border border-border-subtle bg-surface-raised p-6">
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

					{#if confirming}
						<p class="mt-3 text-[0.9375rem] leading-[1.45]">
							{confirming === UsersStatusOptions.VERIFIED
								? admin.queue.confirmVerified
								: admin.queue.confirmRejected}
						</p>
						<div class="mt-4 flex flex-col gap-2">
							<button
								type="button"
								disabled={saving}
								onclick={() => decide(confirming!)}
								class="rounded-md border border-ink bg-ink px-3 py-2.5 text-[0.9375rem] text-white transition-colors duration-150 hover:bg-graphite disabled:opacity-60"
							>
								{admin.queue.confirmYes}
							</button>
							<button
								type="button"
								onclick={() => (confirming = null)}
								class="rounded-md border border-border-subtle px-3 py-2.5 text-[0.9375rem] transition-colors duration-150 hover:border-ink/25 hover:bg-surface"
							>
								{admin.queue.confirmNo}
							</button>
						</div>
					{:else}
						<div class="mt-3 flex flex-col gap-2.5">
							{#each decisions as decision (decision.value)}
								<div>
									<button
										type="button"
										disabled={saving}
										onclick={() => ask(decision.value)}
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
							{admin.queue.final}
						</p>

						{#if total > 1}
							<button
								type="button"
								onclick={skip}
								class="mt-4 flex w-full items-center justify-center gap-1.5 rounded-md px-3 py-2 text-[0.875rem] text-ink-muted transition-colors duration-150 hover:bg-surface hover:text-ink"
							>
								{admin.queue.skip}
								<Icon name="arrow-right" size="0.9rem" />
							</button>
						{/if}
					{/if}
				</div>

				<p class="mt-3 px-1 text-[0.75rem] leading-[1.5] text-ink-muted">
					{admin.queue.shortcuts}
				</p>
			</aside>
		</div>
	{/if}
</AdminShell>
