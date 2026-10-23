<script lang="ts">
	/**
	 * An applicant's CV, read beside their application instead of in another
	 * tab. It slides over the right of the screen and leaves the record's left
	 * edge in view, so the reviewer never loses whose CV it is.
	 *
	 * The file is protected and its token short-lived, so the URL is fetched
	 * each time the sheet opens rather than kept. The browser's own PDF viewer
	 * does the reading; "Open in a new tab" is there for a browser that will
	 * not show a PDF in a frame.
	 */
	import { admin } from '$lib/content/admin';
	import { fileUrl } from '$lib/files';
	import type { ProfilesResponse } from '$lib/utils/pocketbase-types';
	import Icon from '$lib/components/landing/Icon.svelte';

	let {
		profile,
		onclose
	}: {
		/** The profile whose CV to show, or null when the sheet is closed. */
		profile: ProfilesResponse | null;
		onclose: () => void;
	} = $props();

	let url = $state('');
	let failed = $state(false);
	let closeButton = $state<HTMLButtonElement | null>(null);

	$effect(() => {
		const current = profile;
		url = '';
		failed = false;
		if (!current?.cv) return;
		let live = true;
		fileUrl(current, current.cv)
			.then((resolved) => live && (url = resolved))
			.catch(() => live && (failed = true));
		closeButton?.focus();
		return () => {
			live = false;
		};
	});

	const open = $derived(!!profile?.cv);
</script>

<button
	type="button"
	tabindex="-1"
	aria-hidden="true"
	onclick={onclose}
	class="fixed inset-0 z-40 bg-night/20 transition-opacity duration-200 {open
		? 'opacity-100'
		: 'pointer-events-none opacity-0'}"
></button>

<aside
	aria-label={profile?.name ? admin.cv.title(profile.name) : admin.cv.title('')}
	aria-hidden={!open}
	inert={!open}
	class="fixed inset-y-0 right-0 z-50 flex w-[min(46rem,100vw)] flex-col border-l border-border-subtle bg-paper-sunk shadow-[-24px_0_48px_-24px_rgba(4,10,11,0.25)] transition-transform duration-300 ease-out-expo {open
		? 'translate-x-0'
		: 'translate-x-[102%]'}"
>
	<div
		class="flex items-center gap-3 border-b border-border-subtle bg-surface-raised px-4 py-2.5 text-[0.875rem]"
	>
		<span class="min-w-0 flex-1 truncate font-medium">
			{profile?.name ? admin.cv.title(profile.name) : ''}
		</span>
		{#if url}
			<a
				href={url}
				target="_blank"
				rel="noopener noreferrer"
				class="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-ink-muted transition-colors duration-150 hover:bg-surface hover:text-ink"
			>
				{admin.cv.newTab}
				<Icon name="arrow-up-right" size="0.85rem" />
			</a>
		{/if}
		<button
			bind:this={closeButton}
			type="button"
			onclick={onclose}
			class="inline-flex items-center gap-2 rounded-md px-2.5 py-1.5 text-ink-muted transition-colors duration-150 hover:bg-surface hover:text-ink"
		>
			{admin.cv.close}
			<kbd class="rounded border border-current px-1 font-mono text-[0.625rem]">Esc</kbd>
		</button>
	</div>

	<div class="min-h-0 flex-1">
		{#if failed}
			<p class="p-8 text-center text-[0.9375rem] text-danger" role="alert">{admin.cv.failed}</p>
		{:else if url}
			<iframe title={admin.cv.title(profile?.name ?? '')} src={url} class="size-full border-0"
			></iframe>
		{:else if open}
			<p class="p-8 text-center text-[0.9375rem] text-ink-muted" aria-busy="true">
				{admin.cv.loading}
			</p>
		{/if}
	</div>
</aside>
