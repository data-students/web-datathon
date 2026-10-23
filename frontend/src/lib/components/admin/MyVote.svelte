<script lang="ts">
	/**
	 * The signed-in reviewer's vote on one application, as a pair of toggles.
	 *
	 * Pressing the other side changes the vote; pressing the side already
	 * pressed takes it back, which returns the application to this reviewer's
	 * queue. Nothing is sent to the applicant either way until the batch goes.
	 */
	import { admin } from '$lib/content/admin';
	import { Vote } from '$lib/config/review';
	import Icon from '$lib/components/landing/Icon.svelte';

	let {
		mine,
		disabled = false,
		onvote
	}: {
		mine: Vote | null;
		disabled?: boolean;
		onvote: (vote: Vote | null) => void;
	} = $props();

	const sides = [
		{ vote: Vote.FOR, icon: 'check', on: 'border-teal-700 bg-teal-700 text-white' },
		{ vote: Vote.AGAINST, icon: 'close', on: 'border-danger bg-danger text-white' }
	] as const;
</script>

<div role="group" aria-label={admin.pool.yourVote} class="inline-flex gap-1">
	{#each sides as side (side.vote)}
		{@const pressed = mine === side.vote}
		<button
			type="button"
			{disabled}
			aria-pressed={pressed}
			title={pressed ? admin.pool.retract : admin.queue.votes[side.vote]}
			onclick={() => onvote(pressed ? null : side.vote)}
			class="grid size-8 place-items-center rounded-md border transition-colors duration-150 disabled:opacity-50 {pressed
				? side.on
				: 'border-border-subtle text-ink-muted hover:border-ink/25 hover:bg-surface hover:text-ink'}"
		>
			<span class="sr-only">{pressed ? admin.pool.retract : admin.queue.votes[side.vote]}</span>
			<Icon name={side.icon} size="0.95rem" />
		</button>
	{/each}
</div>
