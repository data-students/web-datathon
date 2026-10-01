<script lang="ts">
	/**
	 * Where the votes have put people, in three piles, and the only place a
	 * decision is sent from.
	 *
	 * Accepted and declined are sent separately, each by its own button with
	 * its own confirmation: staff can welcome everybody they agree on long
	 * before they are ready to turn anyone down. Ambiguous has no button at
	 * all. The server keeps a split vote PENDING, so there is nothing a button
	 * could send; the pile is there so the split gets settled.
	 *
	 * Every row carries the team warning, because this is the last moment to
	 * notice that a pile is about to send half of a team.
	 */
	import { admin } from '$lib/content/admin';
	import {
		byTeam,
		isSplit,
		nameOf,
		teamDiscord,
		type Person,
		type Pile,
		type Vote
	} from '$lib/config/review';
	import { UsersStatusOptions } from '$lib/utils/pocketbase-types';
	import Icon from '$lib/components/landing/Icon.svelte';
	import MyVote from './MyVote.svelte';
	import TeamWarning from './TeamWarning.svelte';
	import VoteTally from './VoteTally.svelte';
	import VoteNotes from './VoteNotes.svelte';

	let {
		people,
		byId,
		busy,
		sending = false,
		onvote,
		onsend,
		onsendone,
		onopen
	}: {
		people: Person[];
		byId: Map<string, Person>;
		/** A vote is being saved. */
		busy: boolean;
		/** A pile is going out. Votes stay open; the send buttons wait. */
		sending?: boolean;
		onvote: (person: Person, vote: Vote | null) => void;
		onsend: (pile: Pile) => Promise<void>;
		/** Sends one person's decision on its own, ahead of their pile. */
		onsendone: (person: Person) => Promise<void>;
		onopen: (userId: string) => void;
	} = $props();

	let confirming = $state<Pile | null>(null);
	/** The one person whose send is being confirmed, by user id. */
	let confirmingOne = $state<string | null>(null);

	async function sendOne(person: Person) {
		await onsendone(person);
		confirmingOne = null;
	}

	const piles = $derived([
		{
			key: UsersStatusOptions.ACCEPTED as Pile | null,
			label: admin.pool.accepted,
			tone: 'text-teal-700',
			rows: byTeam(people.filter((person) => person.user.status === UsersStatusOptions.ACCEPTED))
		},
		{
			key: null,
			label: admin.pool.ambiguous,
			tone: 'text-caution',
			rows: byTeam(people.filter(isSplit))
		},
		{
			key: UsersStatusOptions.DECLINED as Pile | null,
			label: admin.pool.declined,
			tone: 'text-danger',
			rows: byTeam(people.filter((person) => person.user.status === UsersStatusOptions.DECLINED))
		}
	]);

	async function send(pile: Pile) {
		await onsend(pile);
		confirming = null;
	}
</script>

<div class="grid items-start gap-3.5 xl:grid-cols-3">
	{#each piles as pile (pile.label)}
		<section
			class="overflow-hidden rounded-[10px] border border-border-subtle bg-surface-raised"
			aria-labelledby="pile-{pile.label}"
		>
			<div class="flex flex-col gap-2.5 border-b border-border-subtle px-4 pt-3.5 pb-3">
				<h3 id="pile-{pile.label}" class="flex items-baseline gap-2 text-[0.9375rem] font-medium">
					<span class="text-[1.375rem] tracking-[-0.02em] tabular-nums {pile.tone}">
						{pile.rows.length}
					</span>
					{pile.label}
				</h3>

				{#if pile.key && pile.rows.length}
					{@const key = pile.key}
					{#if confirming === key}
						<div
							class="flex flex-col gap-2.5 rounded-md bg-paper-sunk px-3 py-2.5 text-[0.84375rem]"
							role="alert"
						>
							<p>{admin.pool.confirm[key](pile.rows.length)}</p>
							<div class="flex justify-end gap-2">
								<button
									type="button"
									onclick={() => (confirming = null)}
									disabled={busy}
									class="rounded-md border border-border-subtle bg-surface-raised px-3 py-1.5 transition-colors duration-150 hover:border-ink/25 disabled:opacity-50"
								>
									{admin.pool.cancel}
								</button>
								<button
									type="button"
									onclick={() => send(key)}
									disabled={busy || sending}
									class="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-white transition-colors duration-150 disabled:opacity-60 {key ===
									UsersStatusOptions.ACCEPTED
										? 'border-teal-700 bg-teal-700 hover:bg-teal-600'
										: 'border-danger bg-danger hover:bg-danger/90'}"
								>
									<Icon name="arrow-right" size="0.9rem" />
									{busy ? admin.pool.sending : admin.pool.confirmSend(pile.rows.length)}
								</button>
							</div>
						</div>
					{:else}
						<button
							type="button"
							onclick={() => (confirming = key)}
							disabled={busy || sending}
							class="inline-flex items-center justify-center gap-2 rounded-md border px-3.5 py-2 text-[0.875rem] transition-colors duration-150 disabled:opacity-50 {key ===
							UsersStatusOptions.ACCEPTED
								? 'border-teal-700 bg-teal-700 text-white hover:bg-teal-600'
								: 'border-danger/45 bg-surface-raised text-danger hover:border-danger hover:bg-danger/5'}"
						>
							<Icon name="mail" size="0.95rem" />
							{admin.pool.send[key](pile.rows.length)}
						</button>
					{/if}
				{/if}
			</div>

			<ul class="max-h-[62vh] overflow-y-auto max-xl:max-h-none">
				{#each pile.rows as person (person.user.id)}
					<li
						class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-b border-paper-sunk px-4 py-2.5 last:border-0"
					>
						<button
							type="button"
							onclick={() => onopen(person.user.id)}
							class="truncate text-left text-[0.875rem] font-medium hover:underline hover:underline-offset-[3px]"
						>
							{nameOf(person)}
						</button>
						<span class="inline-flex items-center gap-2.5">
							<VoteTally votes={person.votes} />
							<MyVote
								mine={person.votes.mine}
								disabled={busy}
								onvote={(vote) => onvote(person, vote)}
							/>
							{#if pile.key}
								<!-- Beside the vote, the same size, so the row stays one line. -->
								<button
									type="button"
									onclick={() =>
										(confirmingOne = confirmingOne === person.user.id ? null : person.user.id)}
									disabled={busy || sending}
									aria-expanded={confirmingOne === person.user.id}
									title={admin.pool.one.action}
									class="grid size-8 place-items-center rounded-md border border-border-subtle text-ink-muted transition-colors duration-150 hover:border-ink/25 hover:bg-surface hover:text-ink disabled:opacity-50 aria-expanded:border-ink aria-expanded:text-ink"
								>
									<span class="sr-only">{admin.pool.one.action}</span>
									<Icon name="mail" size="0.95rem" />
								</button>
							{/if}
						</span>
						<span
							class="col-span-2 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[0.78125rem] text-ink-muted"
						>
							<span>{person.team?.name ?? admin.queue.withoutTeam}</span>
							<TeamWarning discord={teamDiscord(person, byId)} />
						</span>
						{#if person.votes.notes.length}
							<div class="col-span-2 mt-1">
								<VoteNotes notes={person.votes.notes} compact />
							</div>
						{/if}
						{#if pile.key}
							{@const key = pile.key}
							<!-- One mail, ahead of the pile: for the person who cannot wait for
							     the batch. Confirmed in the row, because it cannot be undone; the
							     line exists only while it is being confirmed. -->
							{#if confirmingOne === person.user.id}
								<div
									class="col-span-2 mt-1 flex flex-wrap items-center justify-end gap-2 rounded-md bg-paper-sunk px-3 py-2 text-[0.8125rem]"
									role="alert"
								>
									<span class="mr-auto">{admin.pool.one.confirm[key](nameOf(person))}</span>
									<button
										type="button"
										onclick={() => (confirmingOne = null)}
										class="rounded-md border border-border-subtle bg-surface-raised px-2.5 py-1 transition-colors duration-150 hover:border-ink/25"
									>
										{admin.pool.cancel}
									</button>
									<button
										type="button"
										onclick={() => sendOne(person)}
										disabled={busy || sending}
										class="rounded-md border px-2.5 py-1 text-white transition-colors duration-150 disabled:opacity-60 {key ===
										UsersStatusOptions.ACCEPTED
											? 'border-teal-700 bg-teal-700 hover:bg-teal-600'
											: 'border-danger bg-danger hover:bg-danger/90'}"
									>
										{admin.pool.one.send}
									</button>
								</div>
							{/if}
						{/if}
					</li>
				{:else}
					<li class="px-4 py-6 text-center text-[0.84375rem] text-ink-muted">
						{admin.pool.groupEmpty}
					</li>
				{/each}
			</ul>
		</section>
	{/each}
</div>
