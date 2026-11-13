<script lang="ts">
	/**
	 * How the reviewers have voted on one application, as two marked numbers.
	 *
	 * The marks carry the meaning and the colour only repeats it, so the count
	 * still reads without colour. A side nobody has voted on is dimmed rather
	 * than hidden, so the two numbers always sit in the same place down a list.
	 * `ink-muted` is already the muted tone (5.3:1 on this surface); halving its
	 * opacity on top of that dropped the "0" to 2:1, so the opacity is gone and
	 * the colour alone carries the de-emphasis.
	 */
	import { admin } from '$lib/content/admin';
	import type { Tally } from '$lib/config/review';
	import Icon from '$lib/components/landing/Icon.svelte';

	let { votes }: { votes: Tally } = $props();

	const label = $derived(
		votes.for || votes.against
			? admin.tally.label
					.replace('{for}', String(votes.for))
					.replace('{against}', String(votes.against))
			: admin.tally.none
	);
</script>

<span class="inline-flex items-center gap-3 text-[0.8125rem] tabular-nums" title={label}>
	<span class="sr-only">{label}</span>
	<span
		aria-hidden="true"
		class="inline-flex items-center gap-1 {votes.for ? 'text-teal-700' : 'text-ink-muted'}"
	>
		<Icon name="check" size="0.9rem" />{votes.for}
	</span>
	<span
		aria-hidden="true"
		class="inline-flex items-center gap-1 {votes.against ? 'text-danger' : 'text-ink-muted'}"
	>
		<Icon name="close" size="0.9rem" />{votes.against}
	</span>
</span>
