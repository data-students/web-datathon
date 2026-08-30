<script lang="ts">
	import { pb } from '$lib/utils/pocketbase';
	import { user } from '$lib/stores/auth';
	import type { ProfilesResponse } from '$lib/utils/pocketbase-types';
	import { ProfilesUniversityOptions, ProfilesDegreeOptions, ProfilesDietOptions } from '$lib/utils/pocketbase-types';

	let profile = $state<ProfilesResponse | null>(null);
	let loading = $state(true);
	let saving = $state(false);
	let error = $state('');
	let success = $state('');
	let name = $state('');
	let linkedIn = $state('');
	let github = $state('');
	let university = $state('');
	let degree = $state('');
	let enrollment = $state('');
	let diet = $state<string[]>([]);
	let photoFile = $state<File | null>(null);
	let cvFile = $state<File | null>(null);
	let photoPreview = $state('');

	const universityOptions = Object.values(ProfilesUniversityOptions);
	const degreeOptions = Object.values(ProfilesDegreeOptions);
	const dietOptions = Object.values(ProfilesDietOptions);

	const isRegistering = $derived(!profile);

	function titleCase(value: string) {
		return value
			.toLowerCase()
			.split(/[\s-]+/)
			.map((w) => w.charAt(0).toUpperCase() + w.slice(1))
			.join(value.includes('-') ? '-' : ' ');
	}

	$effect(() => {
		loadProfile();
	});

	async function loadProfile() {
		try {
			loading = true;
			const userId = $user?.id;
			if (!userId) return;

			const records = await pb.collection('profiles').getFullList<ProfilesResponse>({
				filter: `uid="${userId}"`
			});

			if (records.length > 0) {
				profile = records[0];
				name = profile.name || '';
				linkedIn = profile.linkedIn || '';
				github = profile.github || '';
				university = profile.university || '';
				degree = profile.degree || '';
				enrollment = profile.enrollment ? profile.enrollment.slice(0, 10) : '';
				diet = profile.diet || [];
			}
		} catch (err) {
			console.error('Error loading profile:', err);
			error = 'Failed to load your registration. Please refresh the page.';
		} finally {
			loading = false;
		}
	}

	function onPhotoChange(e: Event & { currentTarget: HTMLInputElement }) {
		const file = e.currentTarget.files?.[0] || null;
		photoFile = file;
		photoPreview = file ? URL.createObjectURL(file) : '';
	}

	function toggleDiet(option: string, checked: boolean) {
		diet = checked ? [...diet, option] : diet.filter((d) => d !== option);
	}

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		try {
			saving = true;
			error = '';
			success = '';

			const formData = new FormData();
			formData.append('name', name);
			formData.append('linkedIn', linkedIn);
			formData.append('github', github);
			formData.append('university', university);
			formData.append('degree', degree);
			formData.append('enrollment', enrollment);
			diet.forEach((d) => formData.append('diet', d));
			photoFile && formData.append('photo', photoFile);
			cvFile && formData.append('cv', cvFile);

			const isFirstSubmission = isRegistering;
			if (profile) {
				await pb.collection('profiles').update(profile.id, formData);
			} else {
				formData.append('uid', $user?.id || '');
				await pb.collection('profiles').create(formData);
			}

			success = isFirstSubmission
				? "Registration submitted! We've emailed you a confirmation — you're now pending review."
				: 'Your changes have been saved.';
			await loadProfile();
		} catch (err) {
			console.error('Error saving profile:', err);
			error = err instanceof Error ? err.message : 'Something went wrong while saving. Please try again.';
		} finally {
			saving = false;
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
			<h1 class="text-2xl font-semibold text-slate-900">
				{isRegistering ? 'Complete Your Registration' : 'Your Profile'}
			</h1>
			<p class="mt-1 text-sm text-slate-500">
				{isRegistering
					? 'Fill in your details to finish registering. Fields marked with * are required.'
					: 'Update your registration details below.'}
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

			<form onsubmit={handleSubmit} class="space-y-6">
				<section class="rounded-xl border border-slate-200 bg-white p-6">
					<h2 class="text-sm font-semibold tracking-wide text-slate-900 uppercase">Personal</h2>
					<div class="mt-4 flex items-center gap-4">
						<div class="h-16 w-16 shrink-0 overflow-hidden rounded-full bg-slate-100 ring-1 ring-slate-200">
							{#if photoPreview}
								<img src={photoPreview} alt="Selected profile" class="h-full w-full object-cover" />
							{:else}
								<div class="flex h-full w-full items-center justify-center text-xs text-slate-400">Photo</div>
							{/if}
						</div>
						<div class="flex-1">
							<label for="photo" class="block text-sm font-medium text-slate-700">Profile photo</label>
							<input
								type="file"
								id="photo"
								accept="image/*"
								onchange={onPhotoChange}
								class="mt-1 block w-full text-sm text-slate-500 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200"
							/>
						</div>
					</div>

					<div class="mt-4">
						<label for="name" class="block text-sm font-medium text-slate-700">Full name *</label>
						<input
							type="text"
							id="name"
							bind:value={name}
							required
							placeholder="Jane Doe"
							class="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-slate-500 focus:ring-1 focus:ring-slate-500 focus:outline-none"
						/>
					</div>
				</section>

				<section class="rounded-xl border border-slate-200 bg-white p-6">
					<h2 class="text-sm font-semibold tracking-wide text-slate-900 uppercase">Academic details</h2>
					<div class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
						<div>
							<label for="university" class="block text-sm font-medium text-slate-700">University *</label>
							<select
								id="university"
								bind:value={university}
								required
								class="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:ring-1 focus:ring-slate-500 focus:outline-none"
							>
								<option value="">Select university</option>
								{#each universityOptions as option (option)}
									<option value={option}>{option}</option>
								{/each}
							</select>
						</div>

						<div>
							<label for="degree" class="block text-sm font-medium text-slate-700">Degree *</label>
							<select
								id="degree"
								bind:value={degree}
								required
								class="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:ring-1 focus:ring-slate-500 focus:outline-none"
							>
								<option value="">Select degree</option>
								{#each degreeOptions as option (option)}
									<option value={option}>{titleCase(option)}</option>
								{/each}
							</select>
						</div>

						<div class="sm:col-span-2">
							<label for="enrollment" class="block text-sm font-medium text-slate-700">Enrollment date</label>
							<input
								type="date"
								id="enrollment"
								bind:value={enrollment}
								class="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:ring-1 focus:ring-slate-500 focus:outline-none sm:max-w-xs"
							/>
						</div>
					</div>
				</section>

				<section class="rounded-xl border border-slate-200 bg-white p-6">
					<h2 class="text-sm font-semibold tracking-wide text-slate-900 uppercase">Links</h2>
					<div class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
						<div>
							<label for="linkedIn" class="block text-sm font-medium text-slate-700">LinkedIn</label>
							<input
								type="url"
								id="linkedIn"
								bind:value={linkedIn}
								placeholder="https://linkedin.com/in/yourprofile"
								class="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-slate-500 focus:ring-1 focus:ring-slate-500 focus:outline-none"
							/>
						</div>
						<div>
							<label for="github" class="block text-sm font-medium text-slate-700">GitHub</label>
							<input
								type="url"
								id="github"
								bind:value={github}
								placeholder="https://github.com/yourusername"
								class="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-slate-500 focus:ring-1 focus:ring-slate-500 focus:outline-none"
							/>
						</div>
					</div>
				</section>

				<section class="rounded-xl border border-slate-200 bg-white p-6">
					<h2 class="text-sm font-semibold tracking-wide text-slate-900 uppercase">Dietary restrictions</h2>
					<div class="mt-4 flex flex-wrap gap-2">
						{#each dietOptions as option (option)}
							{@const checked = diet.includes(option)}
							<label
								class={`cursor-pointer rounded-full border px-3 py-1.5 text-sm transition-colors ${
									checked
										? 'border-slate-900 bg-slate-900 text-white'
										: 'border-slate-300 bg-white text-slate-600 hover:border-slate-400'
								}`}
							>
								<input
									type="checkbox"
									class="sr-only"
									checked={diet.includes(option)}
									onchange={(e) => toggleDiet(option, e.currentTarget.checked)}
								/>
								{titleCase(option)}
							</label>
						{/each}
					</div>
				</section>

				<section class="rounded-xl border border-slate-200 bg-white p-6">
					<h2 class="text-sm font-semibold tracking-wide text-slate-900 uppercase">CV</h2>
					<div class="mt-4">
						<label for="cv" class="block text-sm font-medium text-slate-700">Upload CV (PDF or image)</label>
						<input
							type="file"
							id="cv"
							accept=".pdf,image/*"
							onchange={(e) => (cvFile = e.currentTarget.files?.[0] || null)}
							class="mt-1 block w-full text-sm text-slate-500 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200"
						/>
						{#if cvFile}
							<p class="mt-2 text-sm text-slate-600">Selected: {cvFile.name}</p>
						{:else if profile?.cv}
							<p class="mt-2 text-sm text-slate-600">Current file on record: {profile.cv}</p>
						{/if}
					</div>
				</section>

				<button
					type="submit"
					disabled={saving}
					class="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
				>
					{#if saving}
						Saving...
					{:else if isRegistering}
						Submit Registration
					{:else}
						Save Changes
					{/if}
				</button>
			</form>

			{#if !isRegistering}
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
		{/if}
	</div>
</div>
