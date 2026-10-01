<script lang="ts">
	/**
	 * The reviewer's queue, down the left of the review screen, grouped the way
	 * it is worked: each team together, then everybody without one.
	 *
	 * The queue keeps whoever this reviewer voted on during the visit, dimmed,
	 * so stepping back to change a vote never means hunting for the person who
	 * just left the list. The bar on top counts what is actually left.
	 */
	import { admin } from '$lib/content/admin';
	import { MAX_TEAM_SIZE } from '$lib/config/teams';
	import { nameOf, standingOf, teammatesOf, type Person } from '$lib/config/review';
	import Icon from '$lib/components/landing/Icon.svelte';
	import StatusMark from './StatusMark.svelte';

	let {
		queue,
		byId,
		currentId,
		left,
		total,
		onopen,
		search = $bindable(null)
	}: {
		/** In the order it is worked. */
		queue: Person[];
		byId: Map<string, Person>;
		/** The person on screen, when they are in the queue. */
		currentId: string | null;
		/** Unsent applications still waiting on this reviewer's vote. */
		left: number;
		/** Unsent applications in all. */
		total: number;
		onopen: (userId: string) => void;
		/** The search box, so the screen can focus it on `/`. */
		search?: HTMLInputElement | null;
	} = $props();

	let needle = $state('');

	const groups = $derived.by(() => {
		const find = needle.trim().toLowerCase();
		const shown = find
			? queue.filter((person) =>
					`${nameOf(person)} ${person.team?.name ?? ''}`.toLowerCase().includes(find)
				)
			: queue;
		const teams = new Map<string, Person[]>();
		const solo: Person[] = [];
		for (const person of shown) {
			if (!person.team) solo.push(person);
			else teams.set(person.team.id, [...(teams.get(person.team.id) ?? []), person]);
		}
		return {
			teams: [...teams.values()].map((members) => ({ team: members[0].team!, members })),
			solo
		};
	});

	$effect(() => {
		// Keep the person on screen in view as the queue moves under them.
		if (!currentId) return;
		document.querySelector(`[data-rail="${currentId}"]`)?.scrollIntoView({ block: 'nearest' });
	});
</script>

{#snippet row(person: Person)}
	{@const current = person.user.id === currentId}
	<button
		type="button"
		data-rail={person.user.id}
		onclick={() => onopen(person.user.id)}
		aria-current={current ? 'true' : undefined}
		class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[0.875rem] transition-colors duration-150 hover:bg-paper-sunk aria-[current]:bg-ink aria-[current]:text-white"
	>
		<StatusMark status={standingOf(person)} />
		<span class="min-w-0 flex-1 truncate {person.votes.mine && !current ? 'opacity-55' : ''}">
			{nameOf(person)}
		</span>
		{#if person.votes.mine}
			<span
				class="inline-flex items-center gap-0.5 rounded px-1.5 text-[0.75rem] {current
					? 'bg-white/15 text-white'
					: person.votes.mine === 'FOR'
						? 'bg-teal-700/[0.08] text-teal-700'
						: 'bg-danger/[0.06] text-danger'}"
			>
				<Icon name={person.votes.mine === 'FOR' ? 'check' : 'close'} size="0.7rem" />
				<span class="sr-only">{admin.queue.voted[person.votes.mine]}</span>
			</span>
		{/if}
	</button>
{/snippet}

<nav
	aria-label={admin.queue.title}
	class="flex min-h-0 flex-col border-border-subtle bg-surface-raised max-lg:max-h-[18rem] max-lg:border-b lg:border-r"
>
	<div class="flex flex-col gap-2.5 border-b border-paper-sunk px-3.5 pt-3.5 pb-3">
		<div class="flex justify-between text-[0.8125rem]">
			<span>{admin.queue.title}</span>
			<span class="text-ink-muted tabular-nums">{admin.queue.left(left, total)}</span>
		</div>
		<div
			class="h-1 overflow-hidden rounded-full bg-paper-sunk"
			role="progressbar"
			aria-valuemin="0"
			aria-valuemax={total}
			aria-valuenow={total - left}
			aria-label={admin.queue.left(left, total)}
		>
			<div
				class="h-full rounded-full bg-teal-700 transition-[width] duration-500 ease-out-expo"
				style="width: {total ? ((total - left) / total) * 100 : 0}%"
			></div>
		</div>
		<label class="relative block">
			<span class="sr-only">{admin.queue.find}</span>
			<Icon
				name="search"
				size="0.95rem"
				class="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-ink-muted"
			/>
			<input
				bind:this={search}
				bind:value={needle}
				type="search"
				placeholder={admin.queue.find}
				onkeydown={(event) => event.key === 'Escape' && search?.blur()}
				class="w-full rounded-md border border-border-subtle bg-surface py-1.5 pr-2.5 pl-8 text-[0.875rem] placeholder:text-ink-muted"
			/>
		</label>
	</div>

	<div class="min-h-0 flex-1 overflow-y-auto px-2 pt-1.5 pb-6">
		{#each groups.teams as { team, members } (team.id)}
			<div class="mt-2">
				<div
					class="flex items-baseline justify-between gap-2 px-2 pt-1.5 pb-1 text-[0.75rem] text-ink-muted"
				>
					<span class="truncate text-[0.8125rem] font-medium text-ink">{team.name}</span>
					<span class="tabular-nums">
						{admin.team.places(teammatesOf(team, byId).length, MAX_TEAM_SIZE)}
					</span>
				</div>
				{#each members as person (person.user.id)}
					{@render row(person)}
				{/each}
			</div>
		{/each}
		{#if groups.solo.length}
			<div class="mt-2">
				<div
					class="flex items-baseline justify-between gap-2 px-2 pt-1.5 pb-1 text-[0.75rem] text-ink-muted"
				>
					<span class="text-[0.8125rem] font-medium text-ink">{admin.queue.withoutTeam}</span>
					<span class="tabular-nums">{groups.solo.length}</span>
				</div>
				{#each groups.solo as person (person.user.id)}
					{@render row(person)}
				{/each}
			</div>
		{/if}
		{#if !groups.teams.length && !groups.solo.length}
			<p class="px-3 py-6 text-center text-[0.8125rem] text-ink-muted">
				{needle ? admin.queue.noMatch : admin.queue.empty}
			</p>
		{/if}
	</div>
</nav>
