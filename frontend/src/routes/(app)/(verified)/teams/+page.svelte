<script lang="ts">
	/**
	 * The four ways into the competition, on one screen.
	 *
	 * Lead a team, join one with its code, enter alone, or ask to be placed. They
	 * are mutually exclusive and the server says so, so the cards for the routes
	 * a participant has closed off are disabled with the reason rather than
	 * hidden — the comp shows all five plates and so does this.
	 *
	 * What the comp shows and this does not: a "petició en avaluació" state.
	 * Teams are live the moment they are created, by decision.
	 *
	 * Teammates' faces and names come from `GET /api/teams/mine/members`. `users`
	 * and `profiles` stay readable by their owner and by staff alone, so that
	 * roster is the one narrow door onto them; if it fails the card falls back to
	 * the seat count rather than losing the team.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { participant } from '$lib/stores/participant.svelte';
	import { MAX_TEAM_SIZE, isCodeShaped, seatsLeft } from '$lib/config/teams';
	import {
		JoinError,
		clearParticipation,
		createTeam,
		declareRandom,
		declareSolo,
		invite,
		joinTeam,
		leaveTeam,
		loadInvites,
		loadTeamRoster,
		parseEmails,
		revokeInvite,
		type TeamMember
	} from '$lib/participation';
	import {
		ProfilesParticipationOptions,
		type TeamInvitesResponse
	} from '$lib/utils/pocketbase-types';
	import PortalShell from '$lib/components/portal/PortalShell.svelte';
	import Card from '$lib/components/portal/Card.svelte';
	import Facepile from '$lib/components/portal/Facepile.svelte';
	import Badge from '$lib/components/portal/Badge.svelte';
	import Pill from '$lib/components/landing/Pill.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	const t = $derived(locale.t);
	const tm = $derived(t.portal.team);

	const team = $derived(participant.team);
	const mode = $derived(participant.profile?.participation);
	const isSolo = $derived(mode === ProfilesParticipationOptions.SOLO);
	const isRandom = $derived(mode === ProfilesParticipationOptions.RANDOM);
	/** Any commitment at all closes the other three routes. */
	const settled = $derived(!!team || isSolo || isRandom);

	/** Why the three routes a participant has not taken are closed to them. */
	const blocked = $derived(
		team ? tm.blocked.inTeam : isSolo ? tm.blocked.solo : isRandom ? tm.blocked.random : ''
	);

	const sections = $derived([
		{ id: 'estat', label: tm.status.title },
		{ id: 'crear', label: tm.create.title },
		{ id: 'unir', label: tm.join.title },
		{ id: 'solitari', label: tm.solo.title },
		{ id: 'aleatori', label: tm.random.title }
	]);

	let busy = $state('');
	let error = $state('');
	let notice = $state('');

	let teamName = $state('');
	let joinCode = $state('');
	let joinError = $state<keyof typeof tm.join.errors | ''>('');
	let inviteRaw = $state('');
	let soloName = $state('');
	let invites = $state<TeamInvitesResponse[]>([]);
	let roster = $state<TeamMember[]>([]);

	const taken = $derived((team?.size ?? 0) + invites.length);
	const free = $derived(team ? seatsLeft(taken) : 0);

	// Invitations belong to the team and are readable by its leader only, so they
	// are fetched when a team appears and dropped when it goes.
	$effect(() => {
		const id = team?.isLeader ? team.record.id : null;
		if (!id) {
			invites = [];
			return;
		}
		let live = true;
		loadInvites(id)
			.then((rows) => live && (invites = rows))
			.catch(() => live && (invites = []));
		return () => {
			live = false;
		};
	});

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

	async function onInvite(event: SubmitEvent) {
		event.preventDefault();
		const addresses = parseEmails(inviteRaw).slice(0, free);
		if (!addresses.length || !team) return;

		await run('invite', async () => {
			for (const address of addresses) await invite(team.record.id, address);
			invites = await loadInvites(team.record.id);
		});
		inviteRaw = '';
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

<svelte:head><title>{tm.title} — Datathon FME</title></svelte:head>

<PortalShell title={tm.title} name={participant.fullName} {sections}>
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
			{:else if isRandom}
				<Badge icon="shuffle" tone="neutral">{tm.status.badgeRandom}</Badge>
			{:else}
				<Badge icon="users" tone="warn">{tm.status.badgeNone}</Badge>
			{/if}
		{/snippet}

		{#if team}
			<dl class="grid gap-6 sm:grid-cols-2">
				<div>
					<dt class="text-[0.9375rem] text-graphite">{tm.mine.nameLabel}</dt>
					<dd class="mt-1 text-[1.05rem] text-slate">{team.record.name || '—'}</dd>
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
							class="inline-flex items-center gap-1.5 text-[0.8125rem] text-teal-700 hover:underline"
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
					<!-- The invitations are passed in so the free seats here and the
					     "team full" state of the invite card below come out of the same
					     count. They are loaded for a leader only; for anyone else the
					     list is empty and the seats are just the members. -->
					<div class="mt-3"><Facepile members={roster} invites={invites.length} /></div>
				{:else}
					<!-- The roster has not answered. The facepile already says how full the
					     team is, in avatars and in words, so the count only appears when
					     there is no facepile to say it. -->
					<p class="mt-3 text-[0.875rem] text-slate">{tm.mine.seats(team.size, MAX_TEAM_SIZE)}</p>
				{/if}
			</div>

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
		{:else if isSolo || isRandom}
			<p class="measure text-slate">
				{isSolo ? tm.solo.help : tm.random.help}
			</p>
			{#if isSolo && participant.profile?.participation_name}
				<p class="mt-5 text-[0.9375rem] text-graphite">
					{tm.solo.nameLabel}:
					<span class="text-slate">{participant.profile.participation_name}</span>
				</p>
			{/if}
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
				<Pill href="#aleatori" variant="outline" size="sm">{tm.random.title}</Pill>
			</div>
		{/if}
	</Card>

	<!-- 2. Found one -->
	<Card id="crear" title={tm.create.title}>
		{#if team?.isLeader}
			<p class="measure text-[0.9375rem] text-slate">{tm.create.codeHelp}</p>

			<form class="mt-8" onsubmit={onInvite}>
				<label for="invite" class="block text-[0.9375rem] text-graphite">
					{tm.create.inviteLabel}
				</label>
				<p class="mt-1 text-[0.875rem] text-slate">
					{free > 0 ? tm.create.inviteHelp(free) : tm.create.full}
				</p>
				<div class="mt-3 flex flex-wrap gap-2">
					<input
						id="invite"
						type="text"
						bind:value={inviteRaw}
						disabled={free === 0}
						placeholder={tm.create.invitePlaceholder}
						class="input min-w-0 flex-1"
					/>
					<Pill type="submit" variant="dark" size="sm" disabled={free === 0 || busy === 'invite'}>
						{tm.create.sendInvites}
					</Pill>
				</div>
			</form>

			{#if invites.length}
				<div class="mt-7">
					<p class="text-[0.9375rem] text-graphite">{tm.create.invited}</p>
					<ul class="mt-3 flex flex-col gap-2">
						{#each invites as row (row.id)}
							<li class="flex items-center gap-3 text-[0.9375rem] text-slate">
								<Icon name="mail" size="1rem" />
								<span class="min-w-0 truncate">{row.email}</span>
								<button
									type="button"
									aria-label="{tm.create.revoke}: {row.email}"
									onclick={() =>
										run('revoke', async () => {
											await revokeInvite(row.id);
											invites = await loadInvites(team.record.id);
										})}
									class="ml-auto text-teal-700 hover:underline"
								>
									<Icon name="trash" size="1rem" />
								</button>
							</li>
						{/each}
					</ul>
				</div>
			{/if}
		{:else if settled}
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
					<Pill type="submit" variant="dark" disabled={busy === 'create'}>{tm.create.submit}</Pill>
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

	<!-- 4. Enter alone -->
	<Card id="solitari" title={tm.solo.title}>
		{#if isSolo}
			<p class="measure text-slate">{tm.solo.help}</p>
		{:else if settled}
			<p class="measure text-slate">{blocked}</p>
		{:else}
			<form
				onsubmit={(event) => {
					event.preventDefault();
					run('solo', () => declareSolo(profileId, soloName));
				}}
			>
				<p class="text-[0.9375rem] text-graphite">{tm.solo.declare}</p>
				<p class="measure mt-2 text-[0.875rem] text-slate">{tm.solo.help}</p>

				<label for="solo-name" class="mt-7 block text-[0.9375rem] text-graphite">
					{tm.solo.nameLabel}
				</label>
				<input
					id="solo-name"
					type="text"
					required
					maxlength="100"
					bind:value={soloName}
					placeholder={tm.solo.namePlaceholder}
					class="input mt-3 w-full max-w-md"
				/>
				<div class="mt-6">
					<Pill type="submit" variant="dark" disabled={busy === 'solo'}>{tm.solo.confirm}</Pill>
				</div>
			</form>
		{/if}
	</Card>

	<!-- 5. Ask to be placed -->
	<Card id="aleatori" title={tm.random.title}>
		{#if isRandom}
			<p class="measure text-slate">{tm.random.help}</p>
		{:else if settled}
			<p class="measure text-slate">{blocked}</p>
		{:else}
			<p class="text-[0.9375rem] text-graphite">{tm.random.declare}</p>
			<p class="measure mt-2 text-[0.875rem] text-slate">{tm.random.help}</p>
			<div class="mt-6">
				<Pill
					variant="dark"
					disabled={busy === 'random'}
					onclick={() => run('random', () => declareRandom(profileId))}
				>
					{tm.random.confirm}
				</Pill>
			</div>
		{/if}
	</Card>
</PortalShell>
