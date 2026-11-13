<script lang="ts">
	/**
	 * Who is coming, on one sheet of A4, to print or send.
	 *
	 * It is made to leave the committee, so it reads as the same object as the
	 * printed schedule (`scripts/schedule-pdf.mjs`): paper, the site's two faces,
	 * the sponsors along the foot. The figures are whatever the server says right
	 * now, and only the folded totals in `statsSheet`: no names, no notes, nothing
	 * about diet or accessibility, and no group small enough to point at a person.
	 *
	 * Words come from the dictionaries, since a sponsor may read either language.
	 * The browser's print dialog makes the PDF, and the page title names the file.
	 */
	import { locale, LOCALES, LOCALE_NAMES } from '$lib/i18n/index.svelte';
	import { optionLabel } from '$lib/answers';
	import { admin } from '$lib/content/admin';
	import { SPONSORS } from '$lib/config/site';
	import { loadPeople } from '$lib/review';
	import { cohorts, OTHERS, SMALLEST_PUBLISHED_GROUP, statsSheet, UNANSWERED } from '$lib/overview';
	import type { Person } from '$lib/config/review';
	import Icon from '$lib/components/landing/Icon.svelte';

	let people = $state<Person[]>([]);
	let loaded = $state(false);
	let error = $state('');

	$effect(() => {
		loadPeople()
			.then((result) => {
				people = result.people;
				loaded = true;
			})
			.catch((e) => {
				error = e instanceof Error ? e.message : admin.register.failed;
			});
	});

	const t = $derived(locale.t.statsSheet);
	const form = $derived(locale.t.portal.form);
	const sheet = $derived(statsSheet(cohorts(people).confirmed));
	const pct = (n: number) => (sheet.total ? Math.round((n / sheet.total) * 100) : 0);

	const today = new Date();
	const day = $derived(
		new Intl.DateTimeFormat(locale.current === 'ca' ? 'ca' : 'en-GB', {
			day: 'numeric',
			month: 'long',
			year: 'numeric'
		}).format(today)
	);

	type Row = { key: string; n: number };
	const common = (key: string, named: (key: string) => string) =>
		key === OTHERS ? t.others : key === UNANSWERED ? t.unanswered : named(key);
	const option = (question: string) => (key: string) => optionLabel(form, question, key);

	/** Two columns, set by hand: the sheet has a fixed height and they share it out. */
	const columns = $derived([
		[
			{ title: t.universities, rows: sheet.universities, label: (key: string) => key },
			{ title: t.fields, rows: sheet.fields, label: (key: string) => fieldName(key) },
			{ title: t.levels, rows: sheet.levels, label: option('study_level') }
		],
		[
			{ title: t.genders, rows: sheet.genders, label: option('gender') },
			{ title: t.bachelorYears, rows: sheet.bachelorYears, label: t.yearName },
			{ title: t.masterYears, rows: sheet.masterYears, label: t.yearName }
		]
	]);

	/** The sheet is a fixed height: with few rows, each takes more of it. */
	const ROOMY_UP_TO = 13;
	const roomy = $derived(
		Math.max(
			...columns.map((column) => column.reduce((sum, group) => sum + group.rows.length, 0))
		) <= ROOMY_UP_TO
	);

	const fieldName = (key: string) => admin.fields[key as keyof typeof admin.fields] ?? key;
	const barOf = (rows: Row[]) => Math.max(1, ...rows.map((row) => row.n));

	/** A hidden number is not to be read off its bar, so all of them are drawn alike. */
	const drawn = (n: number) => Math.max(n, SMALLEST_PUBLISHED_GROUP);
</script>

<svelte:head>
	<title>{t.filename(today.toISOString().slice(0, 10))}</title>
</svelte:head>

<div class="toolbar">
	<a href="/admin/dashboard" class="tool">
		<Icon name="arrow-right" size="0.95rem" class="rotate-180" />
		{t.back}
	</a>
	<div class="group" role="group">
		{#each LOCALES as code (code)}
			<button
				type="button"
				class="tool"
				aria-pressed={locale.current === code}
				onclick={() => locale.set(code)}
			>
				{LOCALE_NAMES[code]}
			</button>
		{/each}
	</div>
	<button
		type="button"
		class="tool primary"
		disabled={!loaded || !sheet.total}
		onclick={() => window.print()}
	>
		<Icon name="download" size="0.95rem" />
		{t.print}
	</button>
</div>

{#if error}
	<p class="message" role="alert">{error}</p>
{:else if !loaded}
	<p class="message" aria-busy="true">{admin.register.loading}</p>
{:else if !sheet.total}
	<p class="message">{t.empty}</p>
{:else}
	<div class="paper">
		<article class="sheet">
			<header>
				<span class="brand">Datathon FME</span>
				<span class="kicker">{locale.t.factsheet.when.secondary}</span>
			</header>

			<h1>{t.title}</h1>
			<p class="as-of">{t.asOf(day)}</p>

			<dl class="figures">
				<div>
					<dt>{t.figures.participants}</dt>
					<dd>{sheet.total}</dd>
				</div>
				<div>
					<dt>{t.figures.places}</dt>
					<dd>{sheet.places}</dd>
				</div>
				<div>
					<dt>{t.figures.teams}</dt>
					<dd>{sheet.teams}</dd>
				</div>
				<div>
					<dt>{t.figures.firstTimers}</dt>
					<dd>{pct(sheet.firstTimers)}%</dd>
				</div>
			</dl>

			<main class:roomy>
				{#each columns as column, index (index)}
					<div class="column">
						{#each column as group (group.title)}
							{#if group.rows.length}
								{@const top = barOf(group.rows)}
								<section>
									<h2>{group.title}</h2>
									<ul>
										{#each group.rows as row (row.key)}
											<li>
												<span class="name">{common(row.key, group.label)}</span>
												<span class="track">
													<span
														class="bar"
														style="width: {Math.max(
															2,
															(drawn(row.n) / Math.max(top, SMALLEST_PUBLISHED_GROUP)) * 100
														)}%"
													></span>
												</span>
												<span class="value">
													{row.n < SMALLEST_PUBLISHED_GROUP
														? t.fewerThan(SMALLEST_PUBLISHED_GROUP)
														: row.n}
												</span>
											</li>
										{/each}
									</ul>
								</section>
							{/if}
						{/each}
					</div>
				{/each}
			</main>

			<footer>
				<div class="logos">
					<p class="kicker">{locale.t.sponsors.sponsors}</p>
					<ul>
						{#each SPONSORS as logo (logo.name)}
							<li>
								<img
									src={logo.src}
									alt={locale.t.sponsors.alt(logo.name)}
									style="height: {(logo.h * 0.62).toFixed(1)}px"
								/>
							</li>
						{/each}
					</ul>
				</div>
			</footer>
		</article>
	</div>
{/if}

<style>
	/* Print sizes in pt and mm, as the schedule's are: this is a sheet of paper
	   that happens to be on a screen, and the screen is only where it is checked. */
	@page {
		size: A4;
		margin: 0;
	}

	:global(body) {
		background: var(--color-paper-sunk);
	}

	.toolbar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		padding: 1rem;
	}
	.group {
		display: flex;
		gap: 0.25rem;
	}
	.tool {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		border: 1px solid var(--color-border-subtle);
		border-radius: 0.375rem;
		background: #fff;
		padding: 0.375rem 0.75rem;
		font-size: 0.875rem;
		color: var(--color-ink);
		transition: border-color 150ms;
	}
	.tool:hover {
		border-color: rgb(16 24 40 / 0.25);
	}
	.tool[aria-pressed='true'],
	.primary {
		border-color: var(--color-ink);
		background: var(--color-ink);
		color: #fff;
	}
	.tool:disabled {
		opacity: 0.5;
	}
	.message {
		padding: 4rem 1rem;
		text-align: center;
		color: var(--color-ink-muted);
	}

	.sheet {
		display: flex;
		flex-direction: column;
		width: 210mm;
		height: 297mm;
		margin: 0 auto 2rem;
		padding: 15mm 16mm 13mm;
		overflow: hidden;
		background: #fff;
		color: #101828;
		font-family: 'Bai Jamjuree', sans-serif;
		-webkit-print-color-adjust: exact;
		print-color-adjust: exact;
	}
	/* A sheet of A4 does not reflow: on a phone it scrolls inside its own frame. */
	.paper {
		overflow-x: auto;
	}

	.kicker {
		font-family: 'Roboto Mono', monospace;
		font-size: 7.5pt;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: #6b6b6b;
	}
	.sheet > header {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
	}
	.brand {
		font-weight: 600;
		font-size: 13pt;
		letter-spacing: -0.02em;
	}
	h1 {
		margin-top: 9mm;
		font-weight: 500;
		font-size: 38pt;
		line-height: 1;
		letter-spacing: -0.035em;
	}
	.as-of {
		margin-top: 3mm;
		font-size: 10.5pt;
		color: #6b6b6b;
	}

	.figures {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		column-gap: 6mm;
		margin-top: 7mm;
		padding-top: 5mm;
		border-top: 1.5px solid #101828;
	}
	.figures dt {
		font-size: 8.5pt;
		line-height: 1.25;
		color: #6b6b6b;
	}
	.figures dd {
		margin-top: 1mm;
		font-weight: 500;
		font-size: 25pt;
		line-height: 1;
		letter-spacing: -0.03em;
	}

	main {
		flex: 1;
		display: grid;
		grid-template-columns: 1fr 1fr;
		column-gap: 10mm;
		min-height: 0;
		margin: 7mm 0 7mm;
		padding-top: 7mm;
		border-top: 0.75px solid #e4e4e4;
	}
	.column {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 6mm;
	}
	h2 {
		margin-bottom: 2.5mm;
		font-weight: 500;
		font-size: 13pt;
		letter-spacing: -0.015em;
	}
	section li {
		display: grid;
		grid-template-columns: 38mm 1fr 8mm;
		align-items: center;
		gap: 2mm;
		padding: 1.7mm 0;
		font-size: 9.5pt;
		line-height: 1.25;
	}
	.roomy h2 {
		margin-bottom: 3mm;
		font-size: 15pt;
	}
	.roomy li {
		padding: 2.5mm 0;
		font-size: 10.5pt;
	}
	.roomy .track {
		height: 3.5mm;
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.track {
		height: 2.5mm;
	}
	.bar {
		display: block;
		height: 100%;
		border-radius: 0 1mm 1mm 0;
		background: #21918c;
	}
	.value {
		text-align: right;
		font-family: 'Roboto Mono', monospace;
		font-variant-numeric: tabular-nums;
		font-size: 8.75pt;
		color: #0a7f99;
	}

	.sheet > footer {
		margin-top: auto;
		padding-top: 4mm;
		border-top: 0.75px solid #e4e4e4;
	}
	.logos ul {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-top: 3mm;
	}
	.logos img {
		display: block;
		width: auto;
		filter: grayscale(1);
		opacity: 0.75;
	}

	@media print {
		:global(body) {
			background: #fff;
		}
		.toolbar {
			display: none;
		}
		.sheet {
			margin: 0;
		}
	}
</style>
