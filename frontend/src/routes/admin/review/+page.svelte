<script lang="ts">
	import { pb } from '$lib/utils/pocketbase';
	import {
		UsersStatusOptions,
		type ProfilesResponse,
		type UsersResponse
	} from '$lib/utils/pocketbase-types';

	interface Application {
		user: UsersResponse;
		profile: ProfilesResponse | null;
	}

	let applications = $state<Application[]>([]);
	let loading = $state(true);
	let busyId = $state('');
	let error = $state('');

	async function load() {
		loading = true;
		error = '';
		try {
			const users = await pb.collection('users').getFullList<UsersResponse>({
				filter: pb.filter('status = {:status}', { status: UsersStatusOptions.PENDING }),
				sort: 'created'
			});

			// Profiles are fetched in one request rather than one per applicant.
			const profiles = users.length
				? await pb.collection('profiles').getFullList<ProfilesResponse>({
						filter: users.map((user) => pb.filter('uid = {:uid}', { uid: user.id })).join(' || ')
					})
				: [];

			applications = users.map((user) => ({
				user,
				profile: profiles.find((profile) => profile.uid === user.id) ?? null
			}));
		} catch (e) {
			error = e instanceof Error ? e.message : 'Could not load the queue';
		} finally {
			loading = false;
		}
	}

	// Staff cannot PATCH a participant directly — users.updateRule stays closed so
	// that reviewing cannot also change somebody's email or password. The decision
	// goes through the one endpoint that exists for it.
	async function decide(userId: string, decision: UsersStatusOptions) {
		busyId = userId;
		error = '';
		try {
			await pb.send(`/api/applications/${userId}/review`, {
				method: 'POST',
				body: { decision }
			});
			applications = applications.filter((application) => application.user.id !== userId);
		} catch (e) {
			error = e instanceof Error ? e.message : 'Could not save the decision';
		} finally {
			busyId = '';
		}
	}

	$effect(() => {
		load();
	});
</script>

<h1 class="text-2xl font-semibold tracking-tight">Review applications</h1>

{#if error}<p class="mt-4 text-red-600">{error}</p>{/if}

{#if loading}
	<p class="mt-4">Loading...</p>
{:else if applications.length === 0}
	<p class="mt-4 text-ink-muted">Nothing waiting for review.</p>
{:else}
	<ul class="mt-6 space-y-4">
		{#each applications as { user, profile } (user.id)}
			<li class="rounded-lg border border-border-subtle bg-surface-raised p-5">
				<h2 class="text-lg font-medium">{profile?.name || '(no name given)'}</h2>
				<p class="text-sm text-ink-muted">{user.email}</p>

				{#if profile}
					<dl class="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
						<div>
							<dt class="inline text-ink-muted">Studying:</dt>
							{profile.study_level || '—'}
						</div>
						<div>
							<dt class="inline text-ink-muted">University:</dt>
							{profile.university === 'OTHER'
								? profile.university_other
								: profile.university || '—'}
						</div>
						<div>
							<dt class="inline text-ink-muted">Degree:</dt>
							{profile.degree_raw || '—'}
							<span class="text-ink-muted">({profile.degree_field || '—'})</span>
						</div>
						<div>
							<dt class="inline text-ink-muted">First hackathon:</dt>
							{profile.first_hackathon || '—'}
						</div>
						<div class="sm:col-span-2">
							<dt class="inline text-ink-muted">Level:</dt>
							{profile.skill_level || '—'}
						</div>
						<div class="sm:col-span-2">
							<dt class="inline text-ink-muted">Motivation:</dt>
							{profile.motivation || '—'}
						</div>
					</dl>

					{#if profile.cv}
						<p class="mt-2 text-sm">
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
				{/if}

				<div class="mt-4 flex flex-wrap gap-2">
					<button
						type="button"
						disabled={busyId === user.id}
						onclick={() => decide(user.id, UsersStatusOptions.VERIFIED)}
					>
						Approve
					</button>
					<button
						type="button"
						disabled={busyId === user.id}
						onclick={() => decide(user.id, UsersStatusOptions.REJECTED)}
					>
						Reject
					</button>
					<button
						type="button"
						disabled={busyId === user.id}
						onclick={() => decide(user.id, UsersStatusOptions.DRAFT)}
					>
						Send back for changes
					</button>
				</div>
			</li>
		{/each}
	</ul>
{/if}
