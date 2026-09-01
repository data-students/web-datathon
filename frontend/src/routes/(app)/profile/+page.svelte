<script lang="ts">
	import { pb, refreshAuth } from '$lib/utils/pocketbase';
	import { user } from '$lib/stores/auth';
	import type { ProfilesResponse, UsersResponse } from '$lib/utils/pocketbase-types';
	import { registrationForm, registrationFields, isFieldActive, type FormValues } from '$lib/config/registration';
	import FormField from '$lib/components/FormField.svelte';

	let profile = $state<ProfilesResponse | null>(null);
	let values = $state<FormValues>({});
	let files = $state<Record<string, File | null>>({});
	let loading = $state(true);
	let saving = $state(false);
	let submitting = $state(false);
	let error = $state('');
	let success = $state('');

	const currentUser = $derived($user as UsersResponse | null);
	const status = $derived(currentUser?.status ?? '');
	const isDraft = $derived(status === 'DRAFT' || status === '');

	const statusLabel: Record<string, string> = {
		DRAFT: 'Draft — not yet submitted',
		PENDING: 'Submitted — pending review',
		VERIFIED: 'Verified',
		REJECTED: 'Not accepted'
	};

	$effect(() => {
		loadProfile();
	});

	function populateValues(record: ProfilesResponse | null) {
		const next: FormValues = {};
		for (const field of registrationFields) {
			if (field.kind === 'file') continue;
			const raw = record ? (record as unknown as Record<string, unknown>)[field.name] : undefined;
			if (field.kind === 'multiselect') {
				next[field.name] = Array.isArray(raw) ? raw : [];
			} else if (field.kind === 'checkbox') {
				next[field.name] = !!raw;
			} else {
				next[field.name] = raw ?? '';
			}
		}
		values = next;
	}

	async function loadProfile() {
		const userId = $user?.id;
		if (!userId) return;

		loading = true;
		error = '';
		try {
			const records = await pb.collection('profiles').getFullList<ProfilesResponse>({
				filter: `uid="${userId}"`
			});
			profile = records[0] || null;
			populateValues(profile);
		} catch (err) {
			console.error('Error loading profile:', err);
			error = 'Failed to load your registration. Please refresh the page.';
		} finally {
			loading = false;
		}
	}

	function buildFormData(): FormData {
		const formData = new FormData();
		for (const field of registrationFields) {
			if (!isFieldActive(field, values)) continue;

			if (field.kind === 'file') {
				const file = files[field.name];
				if (file) formData.append(field.name, file);
				continue;
			}

			// privacy_accepted_at is a date column standing in for a checkbox: the
			// server stamps its own timestamp once it sees any non-empty value.
			if (field.name === 'privacy_accepted_at') {
				formData.append(field.name, values[field.name] ? new Date().toISOString() : '');
				continue;
			}

			if (field.kind === 'multiselect') {
				const selected = (values[field.name] as string[]) ?? [];
				selected.forEach((v) => formData.append(field.name, v));
				continue;
			}

			const v = values[field.name];
			formData.append(field.name, v === undefined || v === null ? '' : String(v));
		}
		return formData;
	}

	async function saveDraft(): Promise<boolean> {
		try {
			saving = true;
			error = '';
			success = '';

			const formData = buildFormData();

			if (profile) {
				profile = await pb.collection('profiles').update<ProfilesResponse>(profile.id, formData);
			} else {
				formData.append('uid', $user?.id || '');
				profile = await pb.collection('profiles').create<ProfilesResponse>(formData);
			}
			files = {};
			return true;
		} catch (err) {
			console.error('Error saving profile:', err);
			error = err instanceof Error ? err.message : 'Something went wrong while saving. Please try again.';
			return false;
		} finally {
			saving = false;
		}
	}

	async function handleSaveDraft(e: SubmitEvent) {
		e.preventDefault();
		if (await saveDraft()) {
			success = 'Draft saved.';
		}
	}

	async function handleSubmitRegistration() {
		submitting = true;
		error = '';
		success = '';
		try {
			if (!(await saveDraft())) return;

			await pb.send('/api/applications/submit', { method: 'POST' });
			await refreshAuth();
			success = "Registration submitted! We've emailed you a confirmation — you're now pending review.";
		} catch (err) {
			console.error('Error submitting registration:', err);
			error = err instanceof Error ? err.message : 'Could not submit your registration.';
		} finally {
			submitting = false;
		}
	}

	async function handleDelete() {
		if (!confirm('Are you sure you want to delete your account? This cannot be undone.')) return;
		try {
			const userId = $user?.id;
			if (!userId) return;
			await pb.collection('users').delete(userId);
			pb.authStore.clear();
			window.location.href = '/';
		} catch (err) {
			console.error('Error deleting account:', err);
			error = 'Failed to delete your account. Please try again.';
		}
	}
</script>

<div class="min-h-screen bg-slate-50 px-4 py-10">
	<div class="mx-auto max-w-2xl">
		<div class="mb-6">
			<h1 class="text-2xl font-semibold text-slate-900">Your Registration</h1>
			<p class="mt-1 text-sm text-slate-500">
				Save your progress as you go — fields marked with * are required before you submit.
			</p>
		</div>

		{#if loading}
			<div class="flex items-center justify-center rounded-xl border border-slate-200 bg-white py-16">
				<div
					class="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-slate-600"
					aria-label="Loading"
				></div>
			</div>
		{:else}
			<div class="mb-4 inline-block rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600">
				Status: {statusLabel[status] ?? 'Draft — not yet submitted'}
			</div>

			{#if error}
				<div class="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
					{error}
				</div>
			{/if}
			{#if success}
				<div class="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
					{success}
				</div>
			{/if}

			<form onsubmit={handleSaveDraft} class="space-y-6">
				{#each registrationForm as section (section.title)}
					<section class="rounded-xl border border-slate-200 bg-white p-6">
						<h2 class="text-sm font-semibold tracking-wide text-slate-900 uppercase">{section.title}</h2>
						<div class="mt-4">
							{#each section.fields as field (field.name)}
								{#if isFieldActive(field, values)}
									<FormField {field} bind:value={values[field.name]} bind:file={files[field.name]} />
									{#if field.name === 'cv' && profile?.cv}
										<p class="-mt-3 mb-3 text-sm text-slate-500">Current file on record: {profile.cv}</p>
									{/if}
								{/if}
							{/each}
						</div>
					</section>
				{/each}

				<div class="flex flex-col gap-3 sm:flex-row">
					<button
						type="submit"
						disabled={saving || submitting}
						class="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
					>
						{saving ? 'Saving...' : 'Save Draft'}
					</button>

					{#if isDraft}
						<button
							type="button"
							onclick={handleSubmitRegistration}
							disabled={saving || submitting}
							class="flex-1 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
						>
							{submitting ? 'Submitting...' : 'Submit Registration'}
						</button>
					{/if}
				</div>
			</form>

			<div class="mt-8 rounded-xl border border-red-200 bg-white p-6">
				<h2 class="text-sm font-semibold tracking-wide text-red-700 uppercase">Danger zone</h2>
				<p class="mt-1 text-sm text-slate-500">Permanently delete your account and registration data.</p>
				<button
					type="button"
					onclick={handleDelete}
					class="mt-3 rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-50"
				>
					Delete Account
				</button>
			</div>
		{/if}
	</div>
</div>
