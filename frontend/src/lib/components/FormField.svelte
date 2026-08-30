<script lang="ts">
	import type { FormField } from '$lib/config/registration';

	let {
		field,
		value = $bindable(),
		file = $bindable(null)
	}: {
		field: FormField;
		value: unknown;
		file?: File | null;
	} = $props();

	const id = $derived(`field-${field.name}`);

	/** The yyyy-MM-dd slice a date input can actually display. */
	const dateValue = $derived(typeof value === 'string' ? value.slice(0, 10) : '');

	function toggleOption(option: string, checked: boolean) {
		const current = (value as string[]) ?? [];
		value = checked ? [...current, option] : current.filter((entry) => entry !== option);
	}
</script>

<div class="field">
	{#if field.kind === 'checkbox'}
		<label for={id}>
			<input {id} type="checkbox" bind:checked={value as boolean} />
			{field.label}{field.required ? ' *' : ''}
		</label>
	{:else}
		<label for={id}>{field.label}{field.required ? ' *' : ''}</label>

		{#if field.kind === 'select'}
			<select {id} bind:value>
				<option value="">—</option>
				{#each field.options ?? [] as option (option)}
					<option value={option}>{option}</option>
				{/each}
			</select>
		{:else if field.kind === 'multiselect'}
			{#each field.options ?? [] as option (option)}
				<label class="option">
					<input
						type="checkbox"
						checked={((value as string[]) ?? []).includes(option)}
						onchange={(e) => toggleOption(option, e.currentTarget.checked)}
					/>
					{option}
				</label>
			{/each}
		{:else if field.kind === 'textarea'}
			<textarea {id} bind:value={value as string} maxlength={field.maxLength}></textarea>
		{:else if field.kind === 'file'}
			<input
				{id}
				type="file"
				accept={field.accept}
				onchange={(e) => (file = e.currentTarget.files?.[0] ?? null)}
			/>
		{:else if field.kind === 'date'}
			<!-- PocketBase stores "2002-03-14 00:00:00.000Z"; a date input only
			     accepts "2002-03-14", and silently blanks anything else. -->
			<input {id} type="date" value={dateValue} oninput={(e) => (value = e.currentTarget.value)} />
		{:else if field.kind === 'email'}
			<input {id} type="email" bind:value={value as string} maxlength={field.maxLength} />
		{:else if field.kind === 'url'}
			<input {id} type="url" bind:value={value as string} maxlength={field.maxLength} />
		{:else}
			<input {id} type="text" bind:value={value as string} maxlength={field.maxLength} />
		{/if}
	{/if}

	{#if field.help}
		<small>{field.help}</small>
	{/if}
</div>

<style>
	.field {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		margin-bottom: 1rem;
	}

	.option {
		font-weight: normal;
	}

	small {
		color: #666;
	}
</style>
