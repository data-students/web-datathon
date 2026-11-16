<script lang="ts">
	/**
	 * Qualcomm challenge leaderboard: the private test's final results.
	 *
	 * Unlisted on purpose. Nothing on the site links here, it is not in the
	 * sitemap and, because robots.txt is public and would name it, it is not
	 * there either: the `noindex` meta below is what keeps it out of search.
	 * Data is hardcoded in `$lib/content/qualcommLeaderboard`.
	 */
	import { onMount } from 'svelte';
	import { locale } from '$lib/i18n/index.svelte';
	import SiteNav from '$lib/components/landing/SiteNav.svelte';
	import SiteFooter from '$lib/components/landing/SiteFooter.svelte';
	import {
		QUALCOMM_PROBLEMS,
		QUALCOMM_RANDOM,
		QUALCOMM_TEAMS,
		QUALCOMM_TOTAL,
		type Outcome
	} from '$lib/content/qualcommLeaderboard';

	const copy = {
		ca: {
			title: 'Classificació Qualcomm',
			kicker: 'Repte Qualcomm · Test privat · 20 problemes',
			standings: 'Classificació',
			rank: '#',
			team: 'Equip',
			correct: 'Encerts',
			accuracy: 'Precisió',
			notOk: 'Timeouts / errors',
			mean: 'Mitjana s / problema',
			max: 'Màx. s',
			accuracyTitle: 'Precisió per equip',
			random: 'Atzar 20%',
			breakdownTitle: "D'on surten els punts",
			eng: 'Anglès /10',
			cat: 'Català /10',
			textOnly: 'Només text /16',
			figure: 'Amb figura /4',
			levels03: 'Nivells 0–3 /11',
			levels47: 'Nivells 4–7 /9',
			gridTitle: 'Cada resposta',
			outcome: { c: 'Correcta', w: 'Lletra incorrecta', t: 'Timeout o error' },
			level: 'N'
		},
		en: {
			title: 'Qualcomm Leaderboard',
			kicker: 'Qualcomm challenge · Private test · 20 problems',
			standings: 'Standings',
			rank: '#',
			team: 'Team',
			correct: 'Correct',
			accuracy: 'Accuracy',
			notOk: 'Timeouts / errors',
			mean: 'Mean s / problem',
			max: 'Max s',
			accuracyTitle: 'Accuracy per team',
			random: 'Random 20%',
			breakdownTitle: 'Where the points came from',
			eng: 'English /10',
			cat: 'Catalan /10',
			textOnly: 'Text only /16',
			figure: 'With figure /4',
			levels03: 'Levels 0–3 /11',
			levels47: 'Levels 4–7 /9',
			gridTitle: 'Every answer',
			outcome: { c: 'Correct', w: 'Wrong letter', t: 'Timeout or error' },
			level: 'L'
		}
	} as const;

	const c = $derived(copy[locale.current]);
	const pct = (n: number) => `${((100 * n) / QUALCOMM_TOTAL).toFixed(0)}%`;
	const fmt = (n: number) => n.toFixed(1);

	const breakdownCols = ['eng', 'cat', 'textOnly', 'figure', 'levels03', 'levels47'] as const;

	/** The first column of each level, where its label goes. */
	const levelStarts = QUALCOMM_PROBLEMS.map(
		(p, i) => i === 0 || QUALCOMM_PROBLEMS[i - 1].level !== p.level
	);

	/**
	 * The nav is fixed, and the places banner above it comes and goes: it waits
	 * for the server, wraps on a phone and can be dismissed. So the slab is
	 * pushed down by the header's measured height rather than a guess. Until
	 * this runs (the prerendered HTML) the classes' fallback leaves room for
	 * the nav plus a one-line banner.
	 */
	let headerClear = $state<number | null>(null);

	onMount(() => {
		const header = document.querySelector('header.fixed');
		if (!header) return;
		const measure = () => (headerClear = header.getBoundingClientRect().height + 24);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(header);
		return () => observer.disconnect();
	});
</script>

<svelte:head>
	<title>{c.title} | Datathon FME</title>
	<meta name="robots" content="noindex, nofollow, noarchive" />
</svelte:head>

<SiteNav />

<main class="flex flex-col gap-[var(--rhythm)] pb-[var(--rhythm)]">
	<!-- Night slab: the title and the standings, the one thing people come for. -->
	<section
		class="px-[clamp(0.75rem,1.6vw,1.5rem)] pt-40 sm:pt-44"
		style:padding-top={headerClear === null ? undefined : `${headerClear}px`}
	>
		<div
			class="on-night mx-auto max-w-[var(--shell)] rounded-[clamp(1.25rem,2.6vw,2.5rem)] bg-night px-[clamp(1.25rem,5vw,5rem)] py-[clamp(2.5rem,5vw,4.5rem)] text-white"
		>
			<p class="kicker text-signal">{c.kicker}</p>
			<h1 class="type-title text-cooling mt-4 text-balance">{c.title}</h1>

			<h2 class="sr-only">{c.standings}</h2>
			<div class="mt-10 overflow-x-auto [color-scheme:dark]">
				<table class="standings w-full min-w-[40rem] text-left tabular-nums">
					<thead>
						<tr>
							<th scope="col">{c.rank}</th>
							<th scope="col">{c.team}</th>
							<th scope="col" class="num">{c.correct}</th>
							<th scope="col" class="num">{c.accuracy}</th>
							<th scope="col" class="num">{c.notOk}</th>
							<th scope="col" class="num">{c.mean}</th>
							<th scope="col" class="num">{c.max}</th>
						</tr>
					</thead>
					<tbody>
						{#each QUALCOMM_TEAMS as t (t.team)}
							<tr class:podium={t.rank <= 3}>
								<td class="rank">{t.rank}</td>
								<td class="team">{t.team}</td>
								<td class="num">{t.correct} / {QUALCOMM_TOTAL}</td>
								<td class="num">{pct(t.correct)}</td>
								<td class="num">
									<span class="flag" class:flag-on={t.notOk > 0}>{t.notOk}</span>
								</td>
								<td class="num">{fmt(t.meanSeconds)}</td>
								<td class="num">{fmt(t.maxSeconds)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	</section>

	<!-- Accuracy bars, with the random-guess line. -->
	<section class="shell">
		<h2 class="type-section text-graphite">{c.accuracyTitle}</h2>
		<div class="mt-8 rounded-card border border-black/10 p-[clamp(1rem,3vw,2rem)]">
			<div
				class="bars"
				role="img"
				aria-label={QUALCOMM_TEAMS.map((t) => `${t.team} ${pct(t.correct)}`).join(', ')}
			>
				<div class="bars-axis" aria-hidden="true">
					<span></span>
					<div class="bars-scale">
						{#each [0, 25, 50, 75, 100] as tick (tick)}
							<span style="left: {tick}%">{tick}%</span>
						{/each}
					</div>
				</div>
				{#each QUALCOMM_TEAMS as t (t.team)}
					<div class="bar-row">
						<span class="bar-label">{t.team}</span>
						<div class="bar-track">
							<div
								class="bar"
								class:bar-low={t.correct / QUALCOMM_TOTAL <= QUALCOMM_RANDOM}
								style="width: {(100 * t.correct) / QUALCOMM_TOTAL}%"
							></div>
							<span class="bar-value" style="left: {(100 * t.correct) / QUALCOMM_TOTAL}%"
								>{pct(t.correct)}</span
							>
						</div>
					</div>
				{/each}
				<!-- Spans the bar rows only, over the same track the bars draw in. -->
				<div class="bars-overlay" aria-hidden="true">
					<i style="left: {QUALCOMM_RANDOM * 100}%"><em>{c.random}</em></i>
				</div>
			</div>
		</div>
	</section>

	<!-- Correct answers by slice of the test. -->
	<section class="shell">
		<h2 class="type-section text-graphite">{c.breakdownTitle}</h2>
		<div class="mt-8 overflow-x-auto rounded-card border border-black/10">
			<table class="breakdown w-full min-w-[44rem] text-left tabular-nums">
				<thead>
					<tr>
						<th scope="col">{c.team}</th>
						{#each breakdownCols as col (col)}
							<th scope="col" class="num">{c[col]}</th>
						{/each}
					</tr>
				</thead>
				<tbody>
					{#each QUALCOMM_TEAMS as t (t.team)}
						<tr>
							<td class="team">{t.team}</td>
							{#each breakdownCols as col (col)}
								<td class="num">{t.breakdown[col]}</td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>

	<!-- Every team × problem, coloured by outcome. -->
	<section class="shell">
		<h2 class="type-section text-graphite">{c.gridTitle}</h2>
		<ul class="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[0.875rem] text-slate">
			{#each ['c', 'w', 't'] as const as o (o)}
				<li class="flex items-center gap-2"><i class="cell cell-{o} legend"></i>{c.outcome[o]}</li>
			{/each}
		</ul>
		<div class="mt-6 overflow-x-auto rounded-card border border-black/10 p-[clamp(1rem,3vw,2rem)]">
			<div class="grid-chart" style="--cols: {QUALCOMM_PROBLEMS.length}">
				{#each QUALCOMM_TEAMS as t (t.team)}
					<span class="grid-label">{t.team}</span>
					{#each QUALCOMM_PROBLEMS as p, i (p.id)}
						{@const o = t.outcomes[i] as Outcome}
						<i
							class="cell cell-{o}"
							title="{t.team} · {p.id} ({p.language}): {c.outcome[o]}"
							aria-label="{t.team}, {p.id}: {c.outcome[o]}"
						></i>
					{/each}
				{/each}
				<span></span>
				{#each QUALCOMM_PROBLEMS as p, i (p.id)}
					<span class="grid-level">{levelStarts[i] ? `${c.level}${p.level}` : ''}</span>
				{/each}
			</div>
		</div>
	</section>
</main>

<SiteFooter />

<style>
	/* ---- standings, on night ---- */
	.standings th {
		font-family: var(--font-mono);
		font-size: 0.75rem;
		font-weight: 400;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: rgb(255 255 255 / 0.55);
		padding: 0 0.75rem 0.9rem;
		border-bottom: 1px solid rgb(255 255 255 / 0.14);
		white-space: nowrap;
	}

	.standings td {
		padding: 0.95rem 0.75rem;
		border-bottom: 1px solid rgb(255 255 255 / 0.08);
		font-size: 1rem;
		color: rgb(255 255 255 / 0.82);
		white-space: nowrap;
	}

	.standings tr:last-child td {
		border-bottom: 0;
	}

	.standings .rank {
		width: 3rem;
		font-size: 1.5rem;
		letter-spacing: -0.03em;
		color: rgb(255 255 255 / 0.55);
	}

	.standings .team {
		font-size: 1.125rem;
		font-weight: 500;
		color: #ffffff;
	}

	.standings .podium .rank {
		color: var(--color-teal-500);
	}

	.flag {
		display: inline-block;
		min-width: 2rem;
		padding: 0.1rem 0.6rem;
		border-radius: 9999px;
		border: 1px solid rgb(255 255 255 / 0.2);
		text-align: center;
		font-size: 0.8125rem;
		color: rgb(255 255 255 / 0.55);
	}

	.flag-on {
		border-color: #f2b544;
		color: #f2b544;
	}

	.num {
		text-align: right;
	}

	/* ---- bars ---- */
	.bars {
		--label: clamp(6.5rem, 18vw, 10rem);
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		position: relative;
		padding-bottom: 1.75rem;
	}

	.bars-axis,
	.bar-row {
		display: grid;
		grid-template-columns: var(--label) 1fr;
		gap: 0.75rem;
		align-items: center;
	}

	.bars-scale {
		position: relative;
		height: 1.25rem;
		margin-right: 3rem;
	}

	.bars-scale span {
		position: absolute;
		transform: translateX(-50%);
		font-family: var(--font-mono);
		font-size: 0.75rem;
		color: var(--color-slate);
	}

	.bar-label {
		font-size: 0.9375rem;
		font-weight: 500;
		color: var(--color-graphite);
		text-align: right;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.bar-track {
		position: relative;
		height: 1.75rem;
		margin-right: 3rem;
		background: repeating-linear-gradient(90deg, rgb(4 10 11 / 0.06) 0 1px, transparent 1px 25%);
	}

	.bar {
		height: 100%;
		border-radius: 0 6px 6px 0;
		background: linear-gradient(90deg, var(--color-teal-700), var(--color-teal-500));
	}

	.bar-low {
		background: var(--color-slate-soft);
	}

	.bar-value {
		position: absolute;
		top: 50%;
		transform: translate(0.5rem, -50%);
		font-family: var(--font-mono);
		font-size: 0.8125rem;
		color: var(--color-graphite);
	}

	/* The random-guess line: laid over the track column (label width + gap on
	   the left, the value gutter on the right), from under the axis to the foot. */
	.bars-overlay {
		position: absolute;
		top: 1.85rem;
		bottom: 0;
		left: calc(var(--label) + 0.75rem);
		right: 3rem;
		pointer-events: none;
	}

	.bars-overlay i {
		position: absolute;
		top: 0;
		bottom: 1.5rem;
		border-left: 2px dashed var(--color-signal-ink);
	}

	.bars-overlay em {
		position: absolute;
		bottom: -1.5rem;
		left: 0;
		transform: translateX(-50%);
		font-family: var(--font-mono);
		font-style: normal;
		font-size: 0.75rem;
		color: var(--color-signal-ink);
		white-space: nowrap;
	}

	/* ---- breakdown ---- */
	.breakdown th {
		font-family: var(--font-mono);
		font-size: 0.75rem;
		font-weight: 400;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--color-slate);
		padding: 1rem 1rem 0.75rem;
		border-bottom: 1px solid rgb(4 10 11 / 0.1);
		white-space: nowrap;
	}

	.breakdown td {
		padding: 0.8rem 1rem;
		border-bottom: 1px solid rgb(4 10 11 / 0.06);
		color: var(--color-graphite);
		white-space: nowrap;
	}

	.breakdown tr:last-child td {
		border-bottom: 0;
	}

	.breakdown .team {
		font-weight: 500;
	}

	/* ---- answer grid ---- */
	.grid-chart {
		display: grid;
		grid-template-columns: max-content repeat(var(--cols), minmax(1.1rem, 1fr));
		gap: 4px;
		align-items: center;
		min-width: 34rem;
	}

	.grid-label {
		padding-right: 0.75rem;
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--color-graphite);
		text-align: right;
		white-space: nowrap;
	}

	.grid-level {
		font-family: var(--font-mono);
		font-size: 0.6875rem;
		color: var(--color-slate);
		padding-top: 0.35rem;
	}

	.cell {
		display: block;
		aspect-ratio: 1;
		border-radius: 4px;
		max-height: 1.9rem;
	}

	.cell.legend {
		width: 0.85rem;
		height: 0.85rem;
	}

	.cell-c {
		background: var(--color-teal-500);
	}

	.cell-w {
		background: var(--color-paper-sunk);
		box-shadow: inset 0 0 0 1px rgb(4 10 11 / 0.08);
	}

	.cell-t {
		background: var(--color-caution);
	}
</style>
