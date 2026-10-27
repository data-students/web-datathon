/**
 * Prints the programme to `static/` as one A4 PDF per language — the files behind
 * the "Descarregar Horari" button.
 *
 * Nothing here is typed twice: the hours come from `sections.schedule.panel` in
 * the dictionaries, the dates and venue from `factsheet`, and the logos and
 * their heights from SPONSORS and COLLABORATORS in `$lib/config/site`. Edit
 * those, then rerun:
 *
 *   npm i --no-save playwright && npx playwright install chromium
 *   node scripts/schedule-pdf.mjs
 *
 * The page is laid out in HTML with the site's own fonts and printed by Chromium,
 * so it reads as the same object as the website rather than a document about it.
 * Paper, not the night plate: this is a file people print.
 */

import { readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { transform } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const at = (path) => `${root}${path}`;

/** The dictionaries are TypeScript; their only import is a type, which esbuild drops. */
async function dictionary(locale) {
	const { code } = await transform(await readFile(at(`src/lib/i18n/${locale}.ts`), 'utf8'), {
		loader: 'ts',
		format: 'esm'
	});
	return (await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`))[
		locale
	];
}

/** SPONSORS and COLLABORATORS, read out of `site.ts` without bundling its image imports. */
async function logos() {
	const site = await readFile(at('src/lib/config/site.ts'), 'utf8');
	const files = Object.fromEntries(
		[...site.matchAll(/import (\w+) from '\$lib\/assets\/sponsors\/([^']+)'/g)].map((m) => [
			m[1],
			at(`src/lib/assets/sponsors/${m[2]}`)
		])
	);
	const list = (name) => {
		const body = site.match(new RegExp(`export const ${name} = \\[([\\s\\S]*?)\\] as const`))[1];
		return [...body.matchAll(/name: '([^']+)', src: (\w+), h: (\d+)/g)].map((m) => ({
			name: m[1],
			src: pathToFileURL(files[m[2]]).href,
			h: Number(m[3])
		}));
	};
	return { sponsors: list('SPONSORS'), collaborators: list('COLLABORATORS') };
}

const font = (file) => pathToFileURL(at(`node_modules/${file}`)).href;

const escape = (s) =>
	String(s).replace(
		/[&<>"]/g,
		(c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]
	);

function page(locale, t, { sponsors, collaborators }) {
	const s = t.sections.schedule;
	const day = (d) => `
		<section class="day">
			<h2>${escape(d.name)} <span class="kicker">${escape(d.date)}</span></h2>
			<ol>
				${d.items
					.map(
						(item) => `
					<li>
						<span class="time">${escape(item.time)}</span>
						<span>${escape(item.what)}${item.note ? ` <span class="note">— ${escape(item.note)}</span>` : ''}</span>
					</li>`
					)
					.join('')}
			</ol>
		</section>`;
	// Print shrinks the wall's pixel heights to what sits right on A4.
	const row = (label, list) => `
		<div class="logos">
			<p class="kicker">${escape(label)}</p>
			<ul>${list.map((l) => `<li><img src="${l.src}" alt="${escape(t.sponsors.alt(l.name))}" style="height:${(l.h * 0.62).toFixed(1)}px"></li>`).join('')}</ul>
		</div>`;

	return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<title>Datathon FME ${escape(t.factsheet.when.monthLabel.split(' ').pop())} · ${escape(s.title)}</title>
<style>
	@font-face { font-family: 'Bai Jamjuree'; font-weight: 400; src: url('${font('@fontsource/bai-jamjuree/files/bai-jamjuree-latin-400-normal.woff2')}'); }
	@font-face { font-family: 'Bai Jamjuree'; font-weight: 500; src: url('${font('@fontsource/bai-jamjuree/files/bai-jamjuree-latin-500-normal.woff2')}'); }
	@font-face { font-family: 'Bai Jamjuree'; font-weight: 600; src: url('${font('@fontsource/bai-jamjuree/files/bai-jamjuree-latin-600-normal.woff2')}'); }
	@font-face { font-family: 'Roboto Mono'; font-weight: 100 700; src: url('${font('@fontsource-variable/roboto-mono/files/roboto-mono-latin-wght-normal.woff2')}'); }

	@page { size: A4; margin: 0; }
	:root {
		--ink: #101828;
		--slate: #6b6b6b;
		--rule: #e4e4e4;
		--signal-ink: #0a7f99;
	}
	* { box-sizing: border-box; margin: 0; padding: 0; }
	html, body { width: 210mm; height: 297mm; }
	body {
		font-family: 'Bai Jamjuree', sans-serif;
		color: var(--ink);
		background: #fff;
		padding: 15mm 16mm 13mm;
		display: flex;
		flex-direction: column;
		-webkit-print-color-adjust: exact;
		print-color-adjust: exact;
	}
	.kicker {
		font-family: 'Roboto Mono', monospace;
		font-size: 7.5pt;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: var(--slate);
		font-weight: 400;
	}

	header { display: flex; justify-content: space-between; align-items: baseline; }
	.brand { font-weight: 600; font-size: 13pt; letter-spacing: -0.02em; }

	h1 {
		margin-top: 10mm;
		font-weight: 500;
		font-size: 50pt;
		line-height: 0.95;
		letter-spacing: -0.035em;
	}
	.venue { margin-top: 4mm; font-size: 10.5pt; line-height: 1.45; color: var(--slate); }
	.venue strong { color: var(--ink); font-weight: 500; }

	main {
		margin-top: 8mm;
		padding-top: 6mm;
		border-top: 1.5px solid var(--ink);
		display: grid;
		grid-template-columns: 1fr 1fr;
		column-gap: 10mm;
		align-items: start;
	}
	h2 {
		display: flex;
		align-items: baseline;
		gap: 3mm;
		font-weight: 500;
		font-size: 17pt;
		letter-spacing: -0.02em;
		margin-bottom: 3mm;
	}
	ol { list-style: none; }
	li {
		display: grid;
		grid-template-columns: 22mm 1fr;
		gap: 2.5mm;
		padding: 2mm 0;
		border-top: 0.75px solid var(--rule);
		font-size: 10pt;
		line-height: 1.35;
		break-inside: avoid;
	}
	.time {
		font-family: 'Roboto Mono', monospace;
		font-variant-numeric: tabular-nums;
		font-size: 8.75pt;
		line-height: 1.55;
		color: var(--signal-ink);
	}
	.note { color: var(--slate); white-space: nowrap; }

	footer { margin-top: auto; padding-top: 6mm; border-top: 0.75px solid var(--rule); display: grid; gap: 5mm; }
	.logos ul { list-style: none; display: flex; align-items: center; justify-content: space-between; margin-top: 3mm; }
	.logos li { display: block; padding: 0; border: 0; }
	.logos img { display: block; width: auto; filter: grayscale(1); opacity: 0.75; }
</style>
</head>
<body>
	<header>
		<span class="brand">Datathon FME</span>
		<span class="kicker">${escape(t.factsheet.when.secondary)}</span>
	</header>

	<h1>${escape(s.title)}</h1>
	<p class="venue"><strong>${escape(t.factsheet.where.primary)}</strong><br>${escape(t.factsheet.where.secondary)}</p>

	<main>${s.panel.days.map(day).join('')}</main>

	<footer>
		${row(t.sponsors.sponsors, sponsors)}
		${row(t.sponsors.collaborators, collaborators)}
	</footer>
</body>
</html>`;
}

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const browser = await chromium.launch();
const wall = await logos();

// Each file is named, in its own language, by `sections.schedule.file`.
for (const locale of ['ca', 'en']) {
	const t = await dictionary(locale);
	const file = `static${t.sections.schedule.file}`;
	const html = at(`.schedule-${locale}.html`);
	await writeFile(html, page(locale, t, wall));
	const tab = await browser.newPage();
	await tab.goto(pathToFileURL(html).href, { waitUntil: 'networkidle' });
	await tab.evaluate(() => document.fonts.ready);
	await tab.pdf({ path: at(file), format: 'A4', printBackground: true });
	await tab.close();
	await rm(html);
	console.log(file);
}

await browser.close();
