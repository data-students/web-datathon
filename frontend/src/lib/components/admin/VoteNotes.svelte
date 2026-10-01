<script lang="ts">
	/**
	 * The reasons staff gave for their votes on one application, unsigned.
	 *
	 * Each note carries the side it argues for, in that side's colour, so a
	 * split vote reads as the disagreement it is: two short arguments, side by
	 * side. Who wrote them is left out, as it is from the counts; only the
	 * reader's own note is marked, so they can tell it apart.
	 *
	 * `excludeMine` hides the reader's own note where it is already on screen in
	 * the field that edits it.
	 */
	import { admin } from '$lib/content/admin';
	import { Vote, type VoteNote } from '$lib/config/review';
	import Icon from '$lib/components/landing/Icon.svelte';

	let {
		notes,
		excludeMine = false,
		compact = false
	}: { notes: VoteNote[]; excludeMine?: boolean; compact?: boolean } = $props();

	const shown = $derived(notes.filter((note) => !(excludeMine && note.mine)));
</script>

{#if shown.length}
	<ul class="flex flex-col {compact ? 'gap-1' : 'gap-2'}">
		{#each shown as note, index (index)}
			{@const side = note.vote === Vote.FOR}
			<li
				class="flex items-start gap-2 {compact
					? 'text-[0.78125rem]'
					: 'text-[0.90625rem]'} leading-[1.45]"
			>
				<span
					class="mt-[0.2em] inline-flex shrink-0 items-center {side
						? 'text-teal-700'
						: 'text-danger'}"
					title={admin.notes.side[note.vote]}
				>
					<Icon name={side ? 'check' : 'close'} size={compact ? '0.8rem' : '0.9rem'} />
					<span class="sr-only">{admin.notes.side[note.vote]}:</span>
				</span>
				<span class="min-w-0 break-words whitespace-pre-line">
					{#if note.mine}<span class="text-ink-muted">{admin.notes.you} ·</span
						>{' '}{/if}{note.text}
				</span>
			</li>
		{/each}
	</ul>
{/if}
