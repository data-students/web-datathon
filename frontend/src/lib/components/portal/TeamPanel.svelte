<script lang="ts">
	/**
	 * Everything about taking part in a team, as the cards the team screen and
	 * the registration form's team step both show. One component, so the two
	 * cannot drift: a person can form their team while applying, and manage it
	 * from the team screen afterwards.
	 *
	 * Found a team, join one with its code, or enter without one. They are
	 * mutually exclusive and the server says so, so the cards for the routes a
	 * participant has closed off are disabled with the reason rather than hidden.
	 *
	 * Each member carries a mark — tick, clock or cross — for whether they have a
	 * place; a member who is turned down stays, marked, until the leader removes
	 * them. Teammates' faces and names come from `GET /api/teams/mine/members`:
	 * `users` and `profiles` stay readable by their owner and by staff alone, so
	 * that roster is the one narrow door onto them; if it fails the card falls
	 * back to the seat count rather than losing the team.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { participant } from '$lib/stores/participant.svelte';
	import { MAX_TEAM_SIZE, isCodeShaped, seatsLeft } from '$lib/config/teams';
	import {
		JoinError,
		clearParticipation,
		createTeam,
		declareSolo,
		joinTeam,
		leaveTeam,
		loadTeamRoster,
		removeMember,
		renameTeam,
		type TeamMember
	} from '$lib/participation';
	import { ProfilesParticipationOptions, UsersStatusOptions } from '$lib/utils/pocketbase-types';
	import Card from '$lib/components/portal/Card.svelte';
	import Facepile from '$lib/components/portal/Facepile.svelte';
	import MemberMark from '$lib/components/portal/MemberMark.svelte';
	import Badge from '$lib/components/portal/Badge.svelte';
	import Pill from '$lib/components/landing/Pill.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	const t = $derived(locale.t);
	const tm = $derived(t.portal.team);

	const team = $derived(participant.team);
	const mode = $derived(participant.profile?.participation);
	const isSolo = $derived(mode === ProfilesParticipationOptions.SOLO);
	/** Any commitment at all closes the other routes. */
	/**
	 * Turned down: the server will not let them found or join a team any more
	 * (`canTeamUp`), but they keep this screen so they can see and leave theirs.
	 */
	// A withdrawal closes teams the way a refusal does, and the server says the
	// same (`canTeamUp`); the words differ, below.
	const rejected = $derived(
		participant.status === UsersStatusOptions.REJECTED ||
			participant.status === UsersStatusOptions.WITHDRAWN
	);
	const settled = $derived(!!team || isSolo || rejected);

	/**
	 * Why the routes a participant has not taken are closed to them. A leader
	 * gets their own line: "leave the team" is what the button says for a member
	 * and "disband it" is what it does for them, and the difference matters
	 * before somebody presses it.
	 */
	const blocked = $derived(
		team
			? team.isLeader
				? tm.blocked.leading
				: tm.blocked.inTeam
			: isSolo
				? tm.blocked.solo
				: rejected
					? participant.status === UsersStatusOptions.WITHDRAWN
						? tm.blocked.withdrawn
						: tm.blocked.rejected
					: ''
	);

	let busy = $state('');
	let error = $state('');
	let notice = $state('');

	let teamName = $state('');
	let joinCode = $state('');
	let joinError = $state<keyof typeof tm.join.errors | ''>('');
	let roster = $state<TeamMember[]>([]);

	const free = $derived(team ? seatsLeft(team.size) : 0);

	// The roster is the only way to see teammates and it is not load-bearing: a
	// failure leaves it empty and the card goes back to counting seats.
	$effect(() => {
		const id = team?.record.id;
		if (!id) {
			roster = [];
			return;
		}
		let live = true;
		loadTeamRoster()
			.then((rows) => live && (roster = rows))
			.catch(() => live && (roster = []));
		return () => {
			live = false;
		};
	});

	async function run(key: string, action: () => Promise<void>, done = '') {
		busy = key;
		error = '';
		notice = '';
		try {
			await action();
			await participant.refresh();
			notice = done;
		} catch (cause) {
			error = cause instanceof Error ? cause.message : t.portal.common.error;
		} finally {
			busy = '';
		}
	}

	async function onCreate(event: SubmitEvent) {
		event.preventDefault();
		await run('create', () => createTeam(participant.user!.id, teamName));
		teamName = '';
	}

	/** The new name while the leader is editing it; null when they are not. */
	let newName = $state<string | null>(null);

	async function onRename(event: SubmitEvent) {
		event.preventDefault();
		if (!team || newName === null) return;
		const name = newName;
		await run('rename', () => renameTeam(team, name), tm.mine.renamed);
		if (!error) newName = null;
	}

	async function onJoin(event: SubmitEvent) {
		event.preventDefault();
		joinError = '';
		if (!isCodeShaped(joinCode)) {
			joinError = 'shape';
			return;
		}
		busy = 'join';
		error = '';
		try {
			await joinTeam(joinCode);
			await participant.refresh();
			joinCode = '';
		} catch (cause) {
			if (cause instanceof JoinError) joinError = cause.message as keyof typeof tm.join.errors;
			else error = cause instanceof Error ? cause.message : t.portal.common.error;
		} finally {
			busy = '';
		}
	}

	async function onRemove(member: TeamMember) {
		if (!team || !confirm(tm.mine.confirmRemove(member.name || tm.mine.unnamed))) return;
		await run('remove', () => removeMember(team, member.id), tm.mine.removed);
		roster = await loadTeamRoster().catch(() => roster);
	}

	async function copyCode() {
		if (!team) return;
		try {
			await navigator.clipboard.writeText(team.record.code);
			notice = tm.create.copied;
		} catch {
			error = t.portal.common.error;
		}
	}

	const profileId = $derived(participant.profile?.id ?? '');
</script>

{#if error}
	<p role="alert" class="rounded-tile bg-paper-sunk px-5 py-4 text-[0.9375rem] text-graphite">
		{error}
	</p>
{/if}
{#if notice}
	<p
		role="status"
		class="rounded-tile border border-teal-700/25 px-5 py-4 text-[0.9375rem] text-teal-700"
	>
		{notice}
	</p>
{/if}

<!-- 1. Where the participant stands -->
<Card id="estat" title={tm.status.title}>
	{#snippet aside()}
		{#if team}
			<Badge icon="users" tone="good">{tm.status.badgeTeam}</Badge>
		{:else if isSolo}
			<Badge icon="user" tone="good">{tm.status.badgeSolo}</Badge>
		{:else}
			<Badge icon="users" tone="warn">{tm.status.badgeNone}</Badge>
		{/if}
	{/snippet}

	{#if team}
		<dl class="grid gap-6 sm:grid-cols-2">
			<div>
				<dt class="text-[0.9375rem] text-graphite">
					{#if newName === null}{tm.mine.nameLabel}{:else}<label for="team-rename"
							>{tm.mine.nameLabel}</label
						>{/if}
				</dt>
				{#if newName === null}
					<dd class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
						<span class="text-[1.05rem] text-slate">{team.record.name || '-'}</span>
						{#if team.isLeader}
							<button
								type="button"
								onclick={() => (newName = team.record.name)}
								class="-my-3 inline-flex min-h-11 items-center gap-1.5 text-[0.8125rem] text-teal-700 hover:underline"
							>
								{tm.mine.rename}
							</button>
						{/if}
					</dd>
				{:else}
					<dd class="mt-1">
						<form onsubmit={onRename}>
							<input
								id="team-rename"
								type="text"
								required
								maxlength="60"
								bind:value={newName}
								class="input w-full max-w-xs"
							/>
							<div class="mt-3 flex gap-2">
								<Pill type="submit" variant="dark" size="sm" disabled={busy === 'rename'}>
									{tm.mine.renameSave}
								</Pill>
								<Pill variant="outline" size="sm" onclick={() => (newName = null)}>
									{tm.cancel}
								</Pill>
							</div>
						</form>
					</dd>
				{/if}
			</div>
			<div>
				<dt class="text-[0.9375rem] text-graphite">{tm.mine.codeLabel}</dt>
				<dd class="mt-1 flex items-center gap-3">
					<code class="font-mono text-[1.05rem] tracking-[0.2em] text-graphite tabular-nums">
						{team.record.code}
					</code>
					<button
						type="button"
						onclick={copyCode}
						class="-my-3 inline-flex min-h-11 items-center gap-1.5 text-[0.8125rem] text-teal-700 hover:underline"
					>
						<Icon name="copy" size="0.95rem" />
						{tm.create.copy}
					</button>
				</dd>
			</div>
		</dl>

		<div class="mt-8">
			<p class="text-[0.9375rem] text-graphite">{tm.mine.membersLabel}</p>
			{#if roster.length}
				<div class="mt-3"><Facepile members={roster} /></div>

				<!-- Everyone, with where they stand. Removing is the leader's alone,
				     and never on themselves: leaving is what a leader does, and it
				     disbands the team rather than orphaning it. `checkTeamEdit`
				     refuses anyone else this write. -->
				<ul class="mt-6 flex flex-col">
					{#each roster as member (member.id)}
						<li
							class="flex items-center gap-3 border-t border-black/8 py-2.5 text-[0.9375rem] first:border-t-0"
						>
							<MemberMark state={member.state} />
							<span class="min-w-0 truncate text-graphite">
								{member.isYou ? tm.mine.you : member.name || tm.mine.unnamed}
							</span>
							<span class="shrink-0 text-[0.8125rem] text-slate">
								{tm.mine.states[member.state]}
							</span>
							{#if team.isLeader && !member.isLeader}
								<button
									type="button"
									disabled={busy === 'remove'}
									onclick={() => onRemove(member)}
									class="-my-2.5 ml-auto inline-flex min-h-11 shrink-0 items-center gap-1.5 text-[0.875rem] text-danger transition-opacity hover:underline disabled:opacity-45"
								>
									<Icon name="close" size="0.9rem" />
									{tm.mine.remove}
								</button>
							{/if}
						</li>
					{/each}
				</ul>
			{:else}
				<!-- The roster has not answered. The facepile already says how full the
				     team is, in avatars and in words, so the count only appears when
				     there is no facepile to say it. -->
				<p class="mt-3 text-[0.875rem] text-slate">{tm.mine.seats(team.size, MAX_TEAM_SIZE)}</p>
			{/if}
		</div>

		{#if team.isLeader && free > 0}
			<p class="measure mt-7 text-[0.875rem] text-slate">{tm.mine.shareCode(free)}</p>
		{/if}

		<div class="mt-9">
			<Pill
				variant="outline"
				size="sm"
				disabled={busy === 'leave'}
				onclick={() => {
					const message = team.isLeader ? tm.mine.confirmDisband : tm.mine.confirmLeave;
					if (confirm(message)) run('leave', () => leaveTeam(team, participant.user!.id));
				}}
			>
				{team.isLeader ? tm.mine.disband : tm.mine.leave}
			</Pill>
		</div>
	{:else if isSolo}
		<p class="measure text-slate">{tm.solo.help}</p>
		<div class="mt-8">
			<Pill
				variant="outline"
				size="sm"
				disabled={busy === 'undo'}
				onclick={() => run('undo', () => clearParticipation(profileId))}
			>
				{tm.undo}
			</Pill>
		</div>
	{:else if rejected}
		<p class="measure text-slate">
			{participant.status === UsersStatusOptions.WITHDRAWN
				? tm.blocked.withdrawn
				: tm.blocked.rejected}
		</p>
	{:else}
		<p class="measure text-slate">{tm.status.none}</p>

		<p class="mt-8 text-[0.9375rem] text-graphite">{tm.status.next}</p>
		<div class="mt-3 flex flex-wrap gap-2">
			<Pill href="#crear" variant="outline" size="sm">{tm.create.title}</Pill>
			<Pill href="#unir" variant="dark" size="sm">{tm.join.title}</Pill>
		</div>

		<p class="measure mt-7 text-[0.875rem] text-slate">{tm.status.alternatives}</p>
		<div class="mt-3 flex flex-wrap gap-2">
			<Pill href="#solitari" variant="outline" size="sm">{tm.solo.title}</Pill>
		</div>
	{/if}
	{#if !rejected}
		<!-- Said once, where the team is: a group is considered together, but each
		     application is still decided on its own. -->
		<p class="measure mt-9 border-t border-black/8 pt-6 text-[0.875rem] text-slate">
			{tm.groupsNote}
		</p>
	{/if}
</Card>

<!--
	The routes not taken stay on the page, closed, with the reason.

	Hiding them once somebody has a team made the screen shorter and the
	answer worse: a person in a team who wants to join a different one saw no
	trace of the option and no way to find out that leaving is the first step.
	A closed door with a reason on it is navigation; a missing door is a dead
	end. This is what entering without a team has always done, and the three
	states now read the same way.
-->
<Card id="crear" title={tm.create.title}>
	{#if settled}
		<p class="measure text-slate">{blocked}</p>
	{:else}
		<form onsubmit={onCreate}>
			<label for="team-name" class="block text-[0.9375rem] text-graphite">
				{tm.create.nameLabel}
			</label>
			<input
				id="team-name"
				type="text"
				required
				maxlength="60"
				bind:value={teamName}
				placeholder={tm.create.namePlaceholder}
				class="input mt-3 w-full max-w-md"
			/>
			<p class="measure mt-3 text-[0.875rem] text-slate">{tm.create.codeHelp}</p>
			<div class="mt-6">
				<Pill type="submit" variant="dark" disabled={busy === 'create'}>
					{tm.create.submit}
				</Pill>
			</div>
		</form>
	{/if}
</Card>

<!-- 3. Join one -->
<Card id="unir" title={tm.join.title}>
	{#if settled}
		<p class="measure text-slate">{blocked}</p>
	{:else}
		<form onsubmit={onJoin}>
			<label for="join-code" class="block text-[0.9375rem] text-graphite">{tm.join.label}</label>
			<input
				id="join-code"
				type="text"
				required
				maxlength="5"
				autocapitalize="none"
				autocomplete="off"
				spellcheck="false"
				bind:value={joinCode}
				placeholder={tm.join.placeholder}
				aria-invalid={joinError ? 'true' : undefined}
				aria-describedby={joinError ? 'join-error' : undefined}
				class="input mt-3 w-full max-w-[14rem] font-mono tracking-[0.25em] tabular-nums"
			/>
			{#if joinError}
				<p id="join-error" role="alert" class="mt-2 text-[0.875rem] text-graphite">
					{tm.join.errors[joinError]}
				</p>
			{/if}
			<div class="mt-6">
				<Pill type="submit" variant="dark" disabled={busy === 'join'}>{tm.join.submit}</Pill>
			</div>
		</form>
	{/if}
</Card>

<!-- 4. No team, and that is fine -->
<Card id="solitari" title={tm.solo.title}>
	{#if isSolo}
		<p class="measure text-slate">{tm.solo.help}</p>
	{:else if settled}
		<p class="measure text-slate">{blocked}</p>
	{:else}
		<p class="measure text-[0.9375rem] text-graphite">{tm.solo.declare}</p>
		<p class="measure mt-3 text-slate">{tm.solo.help}</p>
		<div class="mt-7">
			<Pill
				variant="dark"
				disabled={busy === 'solo'}
				onclick={() => run('solo', () => declareSolo(profileId))}
			>
				{tm.solo.confirm}
			</Pill>
		</div>
	{/if}
</Card>
