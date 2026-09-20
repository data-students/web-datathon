<script lang="ts">
	/**
	 * A legal document, rendered for reading.
	 *
	 * These are long — the terms run 234 lines — and somebody arrives here from a
	 * checkbox they are being asked to tick, so the job is comprehension, not
	 * expression: one column at a real measure, headings that let you find
	 * section 7 without reading sections 1 to 6, and nothing else on the page
	 * competing for attention.
	 *
	 * Blocks come from `$lib/policies`, already parsed, so this renders real
	 * elements and the page needs no `{@html}`.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { policyBlocks, type PolicyKey } from '$lib/policies';
	import SiteNav from '$lib/components/landing/SiteNav.svelte';
	import SiteFooter from '$lib/components/landing/SiteFooter.svelte';

	let { document: key }: { document: PolicyKey } = $props();

	const blocks = $derived(policyBlocks(key, locale.current));
	// The `#` heading is the document's own title; it becomes the page title and
	// the h1, and is not repeated in the body.
	const title = $derived(
		blocks
			.flatMap((block) => (block.kind === 'heading' && block.level === 1 ? block.content : []))
			.map((span) => span.text)
			.join('')
	);
	const body = $derived(blocks.filter((block) => !(block.kind === 'heading' && block.level === 1)));
</script>

<svelte:head>
	<title>{title} | Datathon FME</title>
</svelte:head>

<SiteNav />

<main class="shell pt-12 pb-24">
	<article class="policy">
		<h1>{title}</h1>

		{#each body as block, i (i)}
			{#if block.kind === 'rule'}
				<hr />
			{:else if block.kind === 'heading' && block.level === 2}
				<h2>
					{#each block.content as span, j (j)}{@render inline(span)}{/each}
				</h2>
			{:else if block.kind === 'heading'}
				<h3>
					{#each block.content as span, j (j)}{@render inline(span)}{/each}
				</h3>
			{:else if block.kind === 'paragraph'}
				<p>
					{#each block.content as span, j (j)}{@render inline(span)}{/each}
				</p>
			{:else if block.ordered}
				<ol>
					{#each block.items as item, j (j)}
						<li>
							{#each item as span, k (k)}{@render inline(span)}{/each}
						</li>
					{/each}
				</ol>
			{:else}
				<ul>
					{#each block.items as item, j (j)}
						<li>
							{#each item as span, k (k)}{@render inline(span)}{/each}
						</li>
					{/each}
				</ul>
			{/if}
		{/each}
	</article>
</main>

<SiteFooter />

{#snippet inline(span: { kind: string; text: string; href?: string })}
	{#if span.kind === 'link' && span.href}
		<a href={span.href} target={span.href.startsWith('/') ? undefined : '_blank'} rel="noreferrer"
			>{span.text}</a
		>
	{:else if span.kind === 'strong'}
		<strong>{span.text}</strong>
	{:else}
		{span.text}
	{/if}
{/snippet}

<style>
	/* ~70ch of Bai Jamjuree at 1rem. Long-form reading is the whole job here, so
	   this is wider than the landing's 30rem column and narrower than the shell. */
	.policy {
		max-width: 35rem;
		margin-inline: auto;
		color: var(--color-slate);
		font-size: 1rem;
		line-height: 1.65;
	}

	.policy h1 {
		color: var(--color-graphite);
		font-size: clamp(1.9rem, 4vw, 2.75rem);
		font-weight: 600;
		line-height: 1.1;
		letter-spacing: -0.03em;
		text-wrap: balance;
		margin-bottom: 2.5rem;
	}

	/* More space above a heading than below it: the gap belongs to the section
	   that is starting, not to the one that just ended. */
	.policy h2 {
		color: var(--color-graphite);
		font-size: 1.35rem;
		font-weight: 600;
		line-height: 1.25;
		letter-spacing: -0.02em;
		text-wrap: balance;
		margin-top: 3rem;
		margin-bottom: 0.75rem;
	}

	.policy h3 {
		color: var(--color-graphite);
		font-size: 1.05rem;
		font-weight: 600;
		line-height: 1.35;
		margin-top: 2rem;
		margin-bottom: 0.5rem;
	}

	.policy p {
		margin-block: 0.9rem;
	}

	.policy ul,
	.policy ol {
		margin-block: 0.9rem;
		padding-inline-start: 1.5rem;
		display: flex;
		flex-direction: column;
		gap: 0.45rem;
	}

	.policy ul {
		list-style: disc;
	}

	.policy ol {
		list-style: decimal;
	}

	.policy strong {
		color: var(--color-graphite);
		font-weight: 600;
	}

	.policy a {
		color: var(--color-teal-700);
		text-decoration: underline;
	}

	.policy hr {
		margin-block: 2.5rem;
		border: 0;
		border-top: 1px solid rgba(4, 10, 11, 0.12);
	}
</style>
