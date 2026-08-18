<script lang="ts">
	import { pb } from '$lib/utils/pocketbase';
	import { user } from '$lib/stores/auth';
	import type { ProfilesResponse } from '$lib/utils/pocketbase-types';
	import { ProfilesUniversityOptions, ProfilesDegreeOptions, ProfilesDietOptions } from '$lib/utils/pocketbase-types';

	let profile = $state<ProfilesResponse | null>(null);
	let loading = $state(true);
	let saving = $state(false);
	let message = $state('');
	let name = $state('');
	let linkedIn = $state('');
	let github = $state('');
	let university = $state('');
	let degree = $state('');
	let enrollment = $state('');
	let diet = $state<string[]>([]);
	let photoFile = $state<File | null>(null);
	let cvFile = $state<File | null>(null);

	const universityOptions = Object.values(ProfilesUniversityOptions);
	const degreeOptions = Object.values(ProfilesDegreeOptions);
	const dietOptions = Object.values(ProfilesDietOptions);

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
				enrollment = profile.enrollment || '';
				diet = profile.diet || [];
			}
		} catch (error) {
			console.error('Error loading profile:', error);
			message = 'Error loading profile';
		} finally {
			loading = false;
		}
	}

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		try {
			saving = true;
			message = '';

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

			const isFirstSubmission = !profile;
			if (profile) {
				await pb.collection('profiles').update(profile.id, formData);
			} else {
				formData.append('uid', $user?.id || '');
				await pb.collection('profiles').create(formData);
			}

			message = isFirstSubmission
				? 'Registration submitted! Check your email for confirmation.'
				: 'Profile saved successfully!';
			await loadProfile();
		} catch (error) {
			console.error('Error saving profile:', error);
			message = 'Error saving profile';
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
		} catch (error) {
			console.error('Error deleting account:', error);
			message = 'Error deleting account';
		}
	}
</script>

<div>
	<h1>{profile ? 'Profile Editor' : 'Complete Your Registration'}</h1>
	{#if !profile && !loading}
		<p>Fill in the details below to finish registering. Name, university, and degree are required.</p>
	{/if}

	{#if loading}
		<p>Loading...</p>
	{:else}
		<form onsubmit={handleSubmit}>
			<div>
				<label for="name">Name</label>
				<input type="text" id="name" bind:value={name} required />
			</div>

			<div>
				<label for="university">University</label>
				<select id="university" bind:value={university} required>
					<option value="">Select university</option>
					{#each universityOptions as option (option)}
						<option value={option}>{option}</option>
					{/each}
				</select>
			</div>

			<div>
				<label for="degree">Degree</label>
				<select id="degree" bind:value={degree} required>
					<option value="">Select degree</option>
					{#each degreeOptions as option (option)}
						<option value={option}>{option}</option>
					{/each}
				</select>
			</div>

			<div>
				<label for="enrollment">Enrollment Date</label>
				<input type="date" id="enrollment" bind:value={enrollment} />
			</div>

			<div>
				<label for="linkedIn">LinkedIn</label>
				<input type="url" id="linkedIn" bind:value={linkedIn} placeholder="https://linkedin.com/in/yourprofile" />
			</div>

			<div>
				<label for="github">GitHub</label>
				<input type="url" id="github" bind:value={github} placeholder="https://github.com/yourusername" />
			</div>

			<div>
				<p>Dietary Restrictions</p>
				{#each dietOptions as option (option)}
					<label>
						<input
							type="checkbox"
							checked={diet.includes(option)}
							onchange={(e) => {
								diet = e.currentTarget.checked 
									? [...diet, option] 
									: diet.filter(d => d !== option);
							}}
						/>
						{option}
					</label>
				{/each}
			</div>

			<div>
				<label for="photo">Profile Photo</label>
				<input
					type="file"
					id="photo"
					accept="image/*"
					onchange={(e) => photoFile = e.currentTarget.files?.[0] || null}
				/>
				{#if profile?.photo}
					<p>Current: {profile.photo}</p>
				{/if}
			</div>

			<div>
				<label for="cv">CV (PDF or Image)</label>
				<input
					type="file"
					id="cv"
					accept=".pdf,image/*"
					onchange={(e) => cvFile = e.currentTarget.files?.[0] || null}
				/>
				{#if profile?.cv}
					<p>Current: {profile.cv}</p>
				{/if}
			</div>

			<button type="submit" disabled={saving}>
				{saving ? 'Saving...' : 'Save Profile'}
			</button>

			<button type="button" onclick={handleDelete}>
				Delete Account
			</button>

			{#if message}
				<p>{message}</p>
			{/if}
		</form>
	{/if}
</div>

