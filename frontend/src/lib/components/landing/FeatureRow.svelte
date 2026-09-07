<script lang="ts">
	/**
	 * One numbered row of the editorial ladder: a portrait plate on one side, a
	 * narrow text measure on the other, alternating down the page.
	 *
	 * The comp centres the text block inside its grid column rather than flushing
	 * it to the column edge — that inset is what keeps the two halves from reading
	 * as a two-up card, so it lives here rather than being re-guessed per section.
	 */
	import type { Snippet } from 'svelte';

	let {
		id,
		n,
		title,
		reverse = false,
		body,
		action,
		plate
	}: {
		id: string;
		n: string;
		title: string;
		reverse?: boolean;
		body: Snippet;
		action?: Snippet;
		plate: Snippet;
	} = $props();
</script>

<section {id} class="shell scroll-mt-28 pt-[var(--rhythm)]">
	<div class="grid items-center gap-10 md:grid-cols-2 md:gap-11">
		<div class={reverse ? 'md:order-2' : ''}>
			<div class="mx-auto max-w-[29rem] md:px-2">
				<p class="kicker text-signal-ink">{n}.</p>
				<h2
					class="mt-4 text-[clamp(1.75rem,3.4vw,3rem)] leading-[1.05] font-normal tracking-[-0.03em] text-balance"
				>
					{title}
				</h2>
				<div class="mt-5 text-[1rem] leading-[1.55] text-slate">
					{@render body()}
				</div>
				{#if action}
					<div class="mt-8">{@render action()}</div>
				{/if}
			</div>
		</div>

		<div class={reverse ? 'md:order-1' : ''}>
			{@render plate()}
		</div>
	</div>
</section>
