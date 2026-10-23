<script lang="ts">
	/**
	 * VR scores: staff write each player's kills per slot, settle a tied slot
	 * with a tiebreak, and run the final when the top is tied across slots.
	 *
	 * Nothing is ever overwritten. "Correct" writes a new score that supersedes
	 * the old one, with a reason, and the history stays beside it — so when
	 * somebody asks afterwards, the screen shows who wrote what. The rules live
	 * in lib/tickets/vrScores.ts; this page only asks them.
	 */
	import { onMount } from 'svelte';
	import { admin } from '$lib/content/admin';
	import {
		TicketsError,
		ticketsAdminSource,
		type VrScoreBoard,
		type VrScoreChange
	} from '$lib/tickets/source';
	import {
		FINAL_SLOT,
		MAX_KILLS,
		current,
		globalResult,
		history,
		roundResult,
		type Game,
		type ScoreEntry
	} from '$lib/tickets/vrScores';
	import AdminShell from '$lib/components/admin/AdminShell.svelte';
	import TicketsTabs from '$lib/components/admin/TicketsTabs.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	const a = admin.tickets;
	const s = a.scores;

	let board = $state<VrScoreBoard | null>(null);
	let loading = $state(true);
	let failed = $state('');
	let saving = $state(false);
	let formError = $state('');
	/** Which inline form is open: a correction or a prize action. */
	let editing = $state<string | null>(null);

	const errorText = (e: unknown) =>
		e instanceof TicketsError ? (a.errors[e.code] ?? a.errors.generic) : a.errors.generic;

	async function load() {
		loading = true;
		try {
			board = await ticketsAdminSource.vrScoreBoard();
			failed = '';
		} catch (e) {
			failed = errorText(e);
		} finally {
			loading = false;
		}
	}

	onMount(load);

	async function apply(change: VrScoreChange) {
		saving = true;
		formError = '';
		try {
			await ticketsAdminSource.vrScoreChange(change);
			editing = null;
			await load();
		} catch (e) {
			formError = errorText(e);
		} finally {
			saving = false;
		}
	}

	function submitScore(
		event: SubmitEvent,
		at: { slot: string; uid: string; game: Game; attempt: number; supersedes: string | null }
	) {
		event.preventDefault();
		const form = new FormData(event.currentTarget as HTMLFormElement);
		apply({
			action: 'score',
			...at,
			kills: Number(form.get('kills')),
			reason: String(form.get('reason') ?? '')
		});
	}

	function submitWith(event: SubmitEvent, make: (form: FormData, button: string) => VrScoreChange) {
		event.preventDefault();
		const form = new FormData(event.currentTarget as HTMLFormElement);
		const button = (event.submitter as HTMLButtonElement | null)?.value ?? '';
		apply(make(form, button));
	}

	const entries = $derived(board?.entries ?? []);
	const live = $derived(current(entries));
	const global = $derived(board ? globalResult(entries, board.final) : null);
	const name = (uid: string) => board?.names[uid] ?? uid;
	const names = (uids: readonly string[]) => uids.map(name).join(', ');
	const scoreOf = (slot: string, uid: string, game: Game, attempt: number) =>
		live.find((e) => e.slot === slot && e.uid === uid && e.game === game && e.attempt === attempt);

	const time = (iso: string) =>
		new Date(iso).toLocaleTimeString('en-GB', {
			timeZone: 'Europe/Madrid',
			hour: '2-digit',
			minute: '2-digit'
		});
	const when = (iso: string) =>
		new Date(iso).toLocaleString('en-GB', {
			timeZone: 'Europe/Madrid',
			weekday: 'short',
			hour: '2-digit',
			minute: '2-digit'
		});
	const slotLabel = (id: string) => {
		const slot = board?.slots.find((x) => x.slot.id === id)?.slot;
		return slot ? `${time(slot.startsAt)}–${time(slot.endsAt)}` : id;
	};
	// Newest slot first: the one being played is the one staff are writing.
	const slots = $derived([...(board?.slots ?? [])].reverse());
	const closed = $derived(board?.closed ?? null);

	const field =
		'rounded-md border border-border-subtle bg-surface-raised px-3 py-2 text-[0.9375rem] text-ink focus:border-ink/40';
	const button =
		'h-10 rounded-md border border-border-subtle px-4 text-[0.875rem] transition-colors hover:border-ink/25 hover:bg-surface disabled:opacity-50';
	const primary =
		'h-10 rounded-md bg-night px-4 text-[0.875rem] font-medium text-white transition-colors hover:bg-night-raised disabled:opacity-50';
</script>

{#snippet reasonField(id: string, required = true)}
	<label class="flex min-w-0 flex-1 flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
		{a.reason}
		<input
			name="reason"
			{required}
			autocomplete="off"
			class="{field} w-full"
			aria-describedby="{id}-hint"
		/>
		<span id="{id}-hint" class="text-[0.75rem]">{a.reasonHint}</span>
	</label>
{/snippet}

{#snippet killsField(label: string, value?: number)}
	<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
		<span class="sr-only sm:not-sr-only">{s.kills}</span>
		<input
			name="kills"
			type="number"
			inputmode="numeric"
			min="0"
			max={MAX_KILLS}
			step="1"
			required
			{value}
			aria-label={label}
			class="{field} h-10 w-24 tabular-nums"
		/>
	</label>
{/snippet}

{#snippet errorLine()}
	{#if formError}
		<span role="alert" class="text-[0.8125rem] text-danger">{formError}</span>
	{/if}
{/snippet}

<!-- One player's score in one game: a box to write it, or the number with
     "Correct" and, once corrected, every earlier version. -->
{#snippet scoreRow(slot: string, uid: string, game: Game, attempt: number)}
	{@const entry = scoreOf(slot, uid, game, attempt)}
	{@const key = `${slot}|${uid}|${game}|${attempt}`}
	{@const label = `${s.kills}: ${name(uid)}`}
	<li class="flex flex-col gap-2 py-3">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<span class="font-medium">{name(uid)}</span>
			{#if !entry}
				{#if !closed}
					<form
						class="flex items-end gap-2"
						onsubmit={(e) => submitScore(e, { slot, uid, game, attempt, supersedes: null })}
					>
						{@render killsField(label)}
						<button type="submit" disabled={saving} class={primary}>{s.add}</button>
					</form>
				{:else}
					<span class="text-ink-muted">—</span>
				{/if}
			{:else}
				<span class="flex items-center gap-3">
					<span class="text-[1.125rem] font-medium tabular-nums">{entry.kills}</span>
					{#if !closed && editing !== key}
						<button
							type="button"
							class={button}
							onclick={() => ((editing = key), (formError = ''))}
						>
							{s.correct}
						</button>
					{/if}
				</span>
			{/if}
		</div>
		{#if entry && editing === key}
			<form
				class="flex flex-col gap-3 rounded-md bg-surface p-3"
				onsubmit={(e) => submitScore(e, { slot, uid, game, attempt, supersedes: entry.id })}
			>
				<div class="flex flex-wrap items-end gap-3">
					{@render killsField(label, entry.kills)}
					{@render reasonField(key)}
				</div>
				<div class="flex items-center gap-3">
					<button type="submit" disabled={saving} class={primary}>{a.apply}</button>
					<button type="button" onclick={() => (editing = null)} class={button}>{a.cancel}</button>
					{@render errorLine()}
				</div>
			</form>
		{/if}
		{#if entry}
			{@const versions = history(entries, entry.id)}
			<p class="text-[0.8125rem] text-ink-muted">
				{#if versions.length > 1}
					<span class="sr-only">{s.history}:</span>
					{#each versions as version, i (version.id)}
						{#if i > 0}<span aria-hidden="true"> → </span>{/if}
						<span class={i < versions.length - 1 ? 'line-through' : ''}>{version.kills}</span>
					{/each}
					· {entry.reason} ·
				{/if}
				{s.by(entry.enteredBy, when(entry.at))}
			</p>
		{/if}
	</li>
{/snippet}

{#snippet otherGames(slot: string, game: Game, label: (n: number) => string)}
	{@const played = live.filter((e) => e.slot === slot && e.game === game)}
	{#each [...new Set(played.map((e) => e.attempt))].sort() as attempt (attempt)}
		<p class="text-[0.8125rem] text-ink-muted">
			{label(attempt)}: {played
				.filter((e) => e.attempt === attempt)
				.map((e) => `${name(e.uid)} ${e.kills}`)
				.join(' · ')}
		</p>
	{/each}
{/snippet}

<AdminShell title={a.title}>
	{#snippet actions()}
		<button
			type="button"
			onclick={load}
			disabled={loading}
			class="rounded-md border border-border-subtle px-3 py-1.5 text-[0.875rem] transition-colors duration-150 hover:border-ink/25 hover:bg-surface disabled:opacity-50"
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
			{failed}
			<button type="button" onclick={load} class="underline underline-offset-2">{a.retry}</button>
		</p>
	{/if}

	{#if board && global}
		<p class="mb-5 max-w-[70ch] text-[0.9375rem] text-pretty text-ink-muted">{s.lead}</p>

		<!-- The special prize first: it is what everybody will ask about. -->
		<section
			class="mb-6 rounded-lg border border-border-subtle bg-surface-raised p-5 sm:p-6"
			aria-labelledby="prize-title"
		>
			<h2 id="prize-title" class="text-[1.125rem] font-medium">{s.prize}</h2>
			<div class="mt-3 flex flex-col gap-3 text-[0.9375rem]" aria-live="polite">
				{#if global.kind === 'empty'}
					<p class="text-ink-muted">{s.global.empty}</p>
				{:else if global.kind === 'winner'}
					<p class="flex items-center gap-2 text-[1.125rem] font-medium text-success">
						<Icon name="check" size="1.1rem" />
						{s.global.winner(name(global.uid), global.kills)}
					</p>
					<p class="text-ink-muted">{s.global.via[global.via]}</p>
				{:else if global.kind === 'round-tie'}
					<p>{s.global.roundTie(global.kills, slotLabel(global.slot))}</p>
				{:else if global.kind === 'final-needed'}
					<p>{s.global.finalNeeded(global.kills, names(global.uids))}</p>
					{#if global.stale}
						<p class="text-caution">{s.global.stale}</p>
					{/if}
					{#if !closed}
						<form
							class="flex flex-col gap-3"
							onsubmit={(e) =>
								submitWith(e, (form) => ({
									action: 'call_final',
									reason: String(form.get('reason') ?? '')
								}))}
						>
							{@render reasonField('call')}
							<div class="flex items-center gap-3">
								<button type="submit" disabled={saving} class={primary}>{s.callFinal}</button>
								{@render errorLine()}
							</div>
						</form>
					{/if}
				{:else if global.kind === 'awaiting'}
					<p>{s.global.awaiting}</p>
					<ul class="flex flex-col divide-y divide-border-subtle">
						{#each global.uids as uid (uid)}
							<li class="py-3">
								<form
									class="flex flex-col gap-3"
									onsubmit={(e) =>
										submitWith(e, (form, response) => ({
											action: 'final_response',
											uid,
											response: response === 'declined' ? 'declined' : 'accepted',
											reason: String(form.get('reason') ?? '')
										}))}
								>
									<span class="font-medium">{name(uid)}</span>
									{@render reasonField(`resp-${uid}`)}
									<div class="flex flex-wrap items-center gap-3">
										<button
											type="submit"
											name="response"
											value="accepted"
											disabled={saving}
											class={primary}
										>
											{s.accept}
										</button>
										<button
											type="submit"
											name="response"
											value="declined"
											disabled={saving}
											class={button}
										>
											{s.decline}
										</button>
									</div>
								</form>
							</li>
						{/each}
					</ul>
					{@render errorLine()}
				{:else if global.kind === 'staff-decides'}
					<p>{s.global.staffDecides}</p>
					<form
						class="flex flex-col gap-3"
						onsubmit={(e) =>
							submitWith(e, (form) => ({
								action: 'final_decide',
								uid: String(form.get('uid')),
								reason: String(form.get('reason') ?? '')
							}))}
					>
						<label class="flex flex-col gap-1.5 text-[0.8125rem] text-ink-muted">
							{s.player}
							<select name="uid" required class="{field} h-10">
								{#each global.uids as uid (uid)}
									<option value={uid}>{name(uid)}</option>
								{/each}
							</select>
						</label>
						{@render reasonField('decide')}
						<div class="flex items-center gap-3">
							<button type="submit" disabled={saving} class={primary}>{s.decide}</button>
							{@render errorLine()}
						</div>
					</form>
				{:else if global.kind === 'final-game'}
					<p>{s.global.finalGame(global.attempt)}</p>
					{@render otherGames(FINAL_SLOT, 'final', s.final)}
					<ul class="flex flex-col divide-y divide-border-subtle">
						{#each global.uids as uid (uid)}
							{@render scoreRow(FINAL_SLOT, uid, 'final', global.attempt)}
						{/each}
					</ul>
				{/if}

				{#if closed}
					<p class="text-ink-muted">{s.closed(closed.by, when(closed.at))} {closed.reason}</p>
					<form
						class="flex flex-col gap-3"
						onsubmit={(e) =>
							submitWith(e, (form) => ({
								action: 'reopen',
								reason: String(form.get('reason') ?? '')
							}))}
					>
						{@render reasonField('reopen')}
						<div class="flex items-center gap-3">
							<button type="submit" disabled={saving} class={button}>{s.reopen}</button>
							{@render errorLine()}
						</div>
					</form>
				{:else if global.kind === 'winner'}
					<form
						class="flex flex-col gap-3 border-t border-border-subtle pt-4"
						onsubmit={(e) =>
							submitWith(e, (form) => ({
								action: 'close',
								reason: String(form.get('reason') ?? '')
							}))}
					>
						<p class="text-[0.875rem] text-ink-muted">{s.closeHint}</p>
						{@render reasonField('close')}
						<div class="flex items-center gap-3">
							<button type="submit" disabled={saving || !board.slotsOver} class={primary}>
								{s.close}
							</button>
							{#if !board.slotsOver}
								<span class="text-[0.8125rem] text-ink-muted">{a.errors['cannot-close']}</span>
							{/if}
							{@render errorLine()}
						</div>
					</form>
				{/if}
			</div>
		</section>

		{#if !slots.length}
			<p class="text-[0.9375rem] text-ink-muted">{s.empty}</p>
		{/if}
		<div class="flex flex-col gap-6">
			{#each slots as { slot, players } (slot.id)}
				{@const round = roundResult(entries, slot.id)}
				{@const scored = [...new Set(live.filter((e) => e.slot === slot.id).map((e) => e.uid))]}
				{@const everyone = [...new Set([...players, ...scored])]}
				<section
					class="rounded-lg border border-border-subtle bg-surface-raised p-5 sm:p-6"
					aria-labelledby="slot-{slot.id}"
				>
					<h2 id="slot-{slot.id}" class="text-[1.125rem] font-medium tabular-nums">
						{s.slot(time(slot.startsAt), time(slot.endsAt))}
					</h2>
					<div class="mt-2 text-[0.9375rem]" aria-live="polite">
						{#if round.kind === 'winner'}
							<p class="font-medium text-success">{s.round.winner(name(round.uid), round.kills)}</p>
							{#if round.tiebreaks}
								<p class="text-ink-muted">{s.round.afterTiebreak(round.tiebreaks)}</p>
							{/if}
						{:else if round.kind === 'tie'}
							<p class="font-medium text-caution">
								{s.round.tie(names(round.uids), round.kills, round.attempt)}
							</p>
						{/if}
					</div>

					{#if round.kind === 'tie'}
						<h3 class="mt-4 text-[0.9375rem] font-medium">{s.tiebreak(round.attempt)}</h3>
						{@render otherGames(slot.id, 'tiebreak', s.tiebreak)}
						<ul class="flex flex-col divide-y divide-border-subtle">
							{#each round.uids as uid (uid)}
								{@render scoreRow(slot.id, uid, 'tiebreak', round.attempt)}
							{/each}
						</ul>
					{:else if round.kind === 'winner' && round.tiebreaks}
						<div class="mt-2">{@render otherGames(slot.id, 'tiebreak', s.tiebreak)}</div>
					{/if}

					{#if everyone.length}
						<ul
							class="mt-4 flex flex-col divide-y divide-border-subtle border-t border-border-subtle"
						>
							{#each everyone as uid (uid)}
								{@render scoreRow(slot.id, uid, 'round', 1)}
							{/each}
						</ul>
					{:else}
						<p class="mt-4 text-[0.9375rem] text-ink-muted">{s.nobody}</p>
					{/if}
				</section>
			{/each}
		</div>
	{/if}
</AdminShell>
