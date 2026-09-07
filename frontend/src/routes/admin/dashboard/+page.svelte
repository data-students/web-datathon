<script lang="ts">
	import { pb } from '$lib/utils/pocketbase';
	import {
		UsersStatusOptions,
		type ProfilesResponse,
		type UsersResponse,
		type TeamsResponse
	} from '$lib/utils/pocketbase-types';
	import { registrationFields } from '$lib/config/registration';
	import { locale } from '$lib/i18n/index.svelte';

	// Field labels moved out of `registration.ts` and into the dictionaries when
	// the form became bilingual, so the review list reads them the same way the
	// form does rather than keeping a second copy.
	const formCopy = $derived(locale.t.portal.form);
	const labelFor = (name: string) =>
		formCopy.fields[name as keyof typeof formCopy.fields]?.label ?? name;

	type Tab = 'applications' | 'teams';
	let tab = $state<Tab>('applications');

	interface Applicant {
		user: UsersResponse;
		profile: ProfilesResponse | null;
	}

	let applicants = $state<Applicant[]>([]);
	let teams = $state<TeamsResponse[]>([]);
	let loading = $state(true);
	let error = $state('');

	let statusFilter = $state('');
	let universityFilter = $state('');
	let search = $state('');

	let selected = $state<Applicant | null>(null);
	let busyTeamId = $state('');

	async function load() {
		loading = true;
		error = '';
		try {
			const [users, profiles, teamRecords] = await Promise.all([
				pb.collection('users').getFullList<UsersResponse>({ sort: 'created' }),
				pb.collection('profiles').getFullList<ProfilesResponse>(),
				pb.collection('teams').getFullList<TeamsResponse>({ sort: 'name' })
			]);

			const byUid = new Map(profiles.map((p) => [p.uid, p]));
			applicants = users.map((user) => ({ user, profile: byUid.get(user.id) ?? null }));
			teams = teamRecords;
		} catch (e) {
			error = e instanceof Error ? e.message : 'Could not load the dashboard';
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		load();
	});

	const userById = $derived(new Map(applicants.map((a) => [a.user.id, a])));

	const universities = $derived(
		Array.from(
			new Set(
				applicants
					.map((a) => a.profile?.university)
					.filter((v): v is NonNullable<typeof v> => !!v)
			)
		).sort()
	);

	const filteredApplicants = $derived(
		applicants.filter(({ user, profile }) => {
			if (statusFilter && user.status !== statusFilter) return false;
			if (universityFilter && profile?.university !== universityFilter) return false;
			if (search) {
				const q = search.toLowerCase();
				const haystack = `${profile?.name ?? ''} ${user.email}`.toLowerCase();
				if (!haystack.includes(q)) return false;
			}
			return true;
		})
	);

	function displayName(userId: string): string {
		const applicant = userById.get(userId);
		return applicant?.profile?.name || applicant?.user.email || userId;
	}

	// Select values are stored as enum keys. A reviewer reading a queue should
	// see "Prefer not to say", not PREFER_NOT_TO_SAY, so the same option map the
	// form renders from is used here.
	function readOption(fieldName: string, value: string): string {
		const map = (formCopy.options as Record<string, Record<string, string> | undefined>)[
			fieldName
		];
		return map?.[value] ?? value;
	}

	function displayValue(field: (typeof registrationFields)[number], value: unknown): string {
		if (field.kind === 'checkbox') return value ? 'Yes' : 'No';
		if (Array.isArray(value))
			return value.length ? value.map((v) => readOption(field.name, String(v))).join(', ') : '—';
		if (field.options && typeof value === 'string') return readOption(field.name, value);
		return String(value ?? '—');
	}

	async function deleteTeam(team: TeamsResponse) {
		if (!confirm(`Delete team "${team.name}"? This cannot be undone.`)) return;
		busyTeamId = team.id;
		error = '';
		try {
			await pb.collection('teams').delete(team.id);
			teams = teams.filter((t) => t.id !== team.id);
		} catch (e) {
			error = e instanceof Error ? e.message : 'Could not delete team';
		} finally {
			busyTeamId = '';
		}
	}
</script>

<svelte:window onkeydown={(e) => selected && e.key === 'Escape' && (selected = null)} />

<div class="mx-auto max-w-6xl px-4 py-8">
	<h1 class="text-2xl font-semibold tracking-tight">Admin Dashboard</h1>

	<div class="mt-4 flex gap-2 border-b border-border-subtle">
		<button
			type="button"
			onclick={() => (tab = 'applications')}
			class="px-4 py-2 text-sm font-medium {tab === 'applications'
				? 'border-b-2 border-ink text-ink'
				: 'text-ink-muted'}"
		>
			Applications
		</button>
		<button
			type="button"
			onclick={() => (tab = 'teams')}
			class="px-4 py-2 text-sm font-medium {tab === 'teams'
				? 'border-b-2 border-ink text-ink'
				: 'text-ink-muted'}"
		>
			Teams
		</button>
	</div>

	{#if error}<p class="mt-4 text-red-600">{error}</p>{/if}

	{#if loading}
		<p class="mt-6">Loading...</p>
	{:else if tab === 'applications'}
		<div class="mt-6 flex flex-wrap items-center gap-3">
			<input
				type="search"
				placeholder="Search name or email"
				bind:value={search}
				class="rounded-md border border-border-subtle bg-surface-raised px-3 py-1.5 text-sm"
			/>
			<select
				bind:value={statusFilter}
				class="rounded-md border border-border-subtle bg-surface-raised px-3 py-1.5 text-sm"
			>
				<option value="">All statuses</option>
				{#each Object.values(UsersStatusOptions) as s (s)}
					<option value={s}>{s}</option>
				{/each}
			</select>
			<select
				bind:value={universityFilter}
				class="rounded-md border border-border-subtle bg-surface-raised px-3 py-1.5 text-sm"
			>
				<option value="">All universities</option>
				{#each universities as u (u)}
					<option value={u}>{u}</option>
				{/each}
			</select>
			<span class="ml-auto text-sm text-ink-muted">{filteredApplicants.length} of {applicants.length}</span>
		</div>

		<div class="mt-4 overflow-x-auto rounded-lg border border-border-subtle bg-surface-raised">
			<table class="w-full text-left text-sm">
				<thead class="border-b border-border-subtle text-ink-muted">
					<tr>
						<th class="px-4 py-2 font-medium">Name</th>
						<th class="px-4 py-2 font-medium">Email</th>
						<th class="px-4 py-2 font-medium">Status</th>
						<th class="px-4 py-2 font-medium">University</th>
						<th class="px-4 py-2 font-medium">Degree</th>
					</tr>
				</thead>
				<tbody>
					{#each filteredApplicants as applicant (applicant.user.id)}
						<tr
							class="cursor-pointer border-b border-border-subtle last:border-0 hover:bg-surface"
							onclick={() => (selected = applicant)}
						>
							<td class="px-4 py-2">{applicant.profile?.name || '—'}</td>
							<td class="px-4 py-2">{applicant.user.email}</td>
							<td class="px-4 py-2">{applicant.user.status}</td>
							<td class="px-4 py-2">
								{applicant.profile?.university === 'OTHER'
									? applicant.profile?.university_other
									: applicant.profile?.university || '—'}
							</td>
							<td class="px-4 py-2">{applicant.profile?.degree_raw || '—'}</td>
						</tr>
					{:else}
						<tr><td colspan="5" class="px-4 py-6 text-center text-ink-muted">No matches</td></tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else}
		<ul class="mt-6 space-y-4">
			{#each teams as team (team.id)}
				<li class="rounded-lg border border-border-subtle bg-surface-raised p-5">
					<div class="flex items-start justify-between gap-4">
						<div>
							<h2 class="text-lg font-medium">{team.name || '(unnamed team)'}</h2>
							<p class="text-sm text-ink-muted">Code: {team.code}</p>
						</div>
						<button
							type="button"
							disabled={busyTeamId === team.id}
							onclick={() => deleteTeam(team)}
							class="rounded-md border border-red-200 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-60"
						>
							Delete
						</button>
					</div>
					<div class="mt-3 text-sm">
						<p><span class="text-ink-muted">Leader:</span> {team.leader ? displayName(team.leader) : '—'}</p>
						<p class="mt-1">
							<span class="text-ink-muted">Members ({team.team_members?.length ?? 0}/3):</span>
							{team.team_members?.length ? team.team_members.map(displayName).join(', ') : 'none'}
						</p>
					</div>
				</li>
			{:else}
				<p class="text-ink-muted">No teams yet.</p>
			{/each}
		</ul>
	{/if}

	{#if selected}
		<div
			class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
			role="button"
			tabindex="0"
			onclick={() => (selected = null)}
			onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (selected = null)}
		>
			<div
				class="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-surface-raised p-6 shadow-xl"
				role="dialog"
				aria-modal="true"
				tabindex="-1"
				onclick={(e) => e.stopPropagation()}
				onkeydown={(e) => e.stopPropagation()}
			>
				<div class="flex items-start justify-between gap-4">
					<h2 class="text-lg font-semibold">{selected.profile?.name || selected.user.email}</h2>
					<button
						type="button"
						onclick={() => (selected = null)}
						class="text-ink-muted hover:text-ink"
						aria-label="Close"
					>
						✕
					</button>
				</div>
				<p class="text-sm text-ink-muted">{selected.user.email} · {selected.user.status}</p>

				{#if selected.profile}
					{@const profile = selected.profile}
					<dl class="mt-4 space-y-2 text-sm">
						{#each registrationFields as field (field.name)}
							{@const value = (profile as unknown as Record<string, unknown>)[field.name]}
							{#if field.kind !== 'file' && (field.kind === 'checkbox' || (value !== undefined && value !== null && value !== '' && !(Array.isArray(value) && value.length === 0)))}
								<div>
									<dt class="text-ink-muted">{labelFor(field.name)}</dt>
									<dd>{displayValue(field, value)}</dd>
								</div>
							{/if}
						{/each}
					</dl>
					{#if profile.cv}
						<p class="mt-4 text-sm">
							<a
								class="underline"
								href={pb.files.getURL(profile, profile.cv)}
								target="_blank"
								rel="noreferrer"
							>
								Open CV
							</a>
						</p>
					{/if}
				{:else}
					<p class="mt-4 text-sm text-ink-muted">No application yet.</p>
				{/if}
			</div>
		</div>
	{/if}
</div>
