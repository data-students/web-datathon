<script lang="ts">
	/**
	 * Twenty-three real answers, in five categories, in both languages.
	 *
	 * Two behaviours the comp implies but cannot show: the search filters across
	 * every category at once and opens what it finds, and the answers are stored
	 * as typed segments rather than HTML strings, so an email inside an answer is
	 * a real link and nothing here ever renders unescaped markup.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { faqs, type FaqQuestion } from '$lib/content/faqs';
	import { ANCHORS } from '$lib/config/site';
	import Icon from './Icon.svelte';

	const t = $derived(locale.t);
	const tree = $derived(faqs[locale.current]);

	let query = $state('');
	let openCategories = $state<Set<string>>(new Set());
	let openQuestions = $state<Set<string>>(new Set());

	const normalise = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

	const plain = (q: FaqQuestion) => q.q + ' ' + q.a.map((s) => s.v).join(' ');

	const searching = $derived(query.trim().length > 0);

	const results = $derived.by(() => {
		if (!searching) return tree;
		const needle = normalise(query.trim());
		return tree
			.map((cat) => ({
				...cat,
				questions: cat.questions.filter((q) => normalise(plain(q)).includes(needle))
			}))
			.filter((cat) => cat.questions.length > 0);
	});

	const hits = $derived(results.reduce((n, c) => n + c.questions.length, 0));

	// The first category is open on arrival, as in the comp. A search overrides
	// that: everything it matched is open, because a hidden hit is not a hit.
	$effect(() => {
		if (!searching && openCategories.size === 0 && tree.length) {
			openCategories = new Set([tree[0].id]);
			// The comp opens an answer rather than showing a wall of shut rows; with
			// fifteen real questions in this category, the first one carries that.
			openQuestions = new Set([`${tree[0].id}:0`]);
		}
	});

	const categoryOpen = (id: string) => searching || openCategories.has(id);
	const questionOpen = (key: string) => searching || openQuestions.has(key);

	function toggle(set: Set<string>, key: string) {
		const next = new Set(set);
		next.has(key) ? next.delete(key) : next.add(key);
		return next;
	}

	const allOpen = $derived(openCategories.size === tree.length);
	function toggleAll() {
		openCategories = allOpen ? new Set() : new Set(tree.map((c) => c.id));
	}
</script>

<section id={ANCHORS.faq} class="shell scroll-mt-28 pt-[var(--rhythm)]">
	<h2
		class="text-center text-[clamp(2.25rem,6.2vw,5.6rem)] leading-[0.98] font-normal tracking-[-0.038em]"
	>
		<span class="block text-ink-muted">{t.faq.lead}</span>
		<span class="block text-teal-600">{t.faq.accent}</span>
	</h2>

	<div class="mx-auto mt-9 max-w-[45rem]">
		<div class="relative">
			<span
				class="pointer-events-none absolute inset-y-0 left-5 grid place-items-center text-slate"
			>
				<Icon name="search" size="1.05rem" />
			</span>
			<input
				id="faq-search"
				type="search"
				bind:value={query}
				placeholder={t.faq.search}
				aria-label={t.nav.searchLabel}
				class="h-14 w-full rounded-full border border-black/12 bg-white pr-6 pl-14 text-[0.9375rem] shadow-[0_16px_40px_-28px_rgba(0,0,0,0.55)] transition-colors placeholder:text-slate hover:border-black/25 focus:border-teal-700 focus:outline-none"
			/>
		</div>
		{#if searching}
			<p class="mt-3 pl-5 text-[0.8125rem] text-slate" role="status">{t.faq.results(hits)}</p>
		{/if}
	</div>

	<div class="mx-auto mt-10 max-w-[62rem]">
		{#each results as category (category.id)}
			<div>
				<h3>
					<button
						type="button"
						onclick={() => (openCategories = toggle(openCategories, category.id))}
						aria-expanded={categoryOpen(category.id)}
						class="flex w-full items-center justify-between gap-4 border-b border-teal-700 py-4 text-left text-[1.0625rem] font-medium tracking-[-0.012em] transition-colors hover:text-teal-700"
					>
						{category.title}
						<span
							class="shrink-0 text-black transition-transform duration-300 ease-out-expo {categoryOpen(
								category.id
							)
								? 'rotate-90'
								: ''}"
						>
							<Icon name="chevron-right" size="1.05rem" />
						</span>
					</button>
				</h3>

				{#if categoryOpen(category.id)}
					<ul class="mt-5 mb-9 flex flex-col gap-2.5">
						{#each category.questions as item, i (item.q)}
							{@const key = `${category.id}:${i}`}
							{@const isOpen = questionOpen(key)}
							<li class="overflow-hidden rounded-lg">
								<button
									type="button"
									onclick={() => (openQuestions = toggle(openQuestions, key))}
									aria-expanded={isOpen}
									aria-controls={`answer-${key}`}
									class="flex w-full items-center justify-between gap-5 bg-paper-sunk px-5 py-4 text-left text-[1rem] font-medium transition-colors hover:bg-[#e7e7e7] sm:px-6"
								>
									{item.q}
									<span
										class="shrink-0 transition-transform duration-300 ease-out-expo {isOpen
											? 'rotate-180'
											: ''}"
									>
										<Icon name="chevron-down" size="1.05rem" />
									</span>
								</button>
								{#if isOpen}
									<div
										id={`answer-${key}`}
										class="px-5 pt-4 pb-5 text-[1rem] leading-[1.6] text-slate sm:px-6"
									>
										<p>
											{#each item.a as seg, si (si)}{#if seg.t === 'b'}<strong
														class="font-semibold text-graphite">{seg.v}</strong
													>{:else if seg.t === 'mail'}<a
														href={`mailto:${seg.v}`}
														class="text-teal-700 underline decoration-teal-700/40 hover:decoration-teal-700"
														>{seg.v}</a
													>{:else}{seg.v}{/if}{/each}
										</p>
									</div>
								{/if}
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		{:else}
			<div class="py-14 text-center">
				<p class="text-[1.0625rem] font-medium">{t.faq.empty} “{query.trim()}”.</p>
				<p class="mt-2 text-[0.9375rem] text-slate">{t.faq.emptyHint}</p>
			</div>
		{/each}
	</div>

	{#if !searching}
		<div class="mt-10 text-center">
			<button
				type="button"
				onclick={toggleAll}
				class="rounded-md bg-paper-sunk px-5 py-2.5 text-[0.875rem] font-medium transition-colors hover:bg-[#e4e4e4]"
			>
				{allOpen ? t.faq.collapseAll : t.faq.expandAll}
			</button>
		</div>
	{/if}
</section>
