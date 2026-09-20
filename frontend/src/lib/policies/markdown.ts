/**
 * A parser for exactly the Markdown the legal texts use, and nothing else.
 *
 * The three documents in `ca/` and `en/` were surveyed before this was written:
 * they contain headings, bullet lists, ordered lists, horizontal rules, bold
 * runs and links. No tables, no images, no code, no nesting, no italics. So this
 * parses those and refuses to grow — a general Markdown dependency would be a
 * lot of surface area for six static files.
 *
 * It returns typed blocks rather than an HTML string, so `PolicyDocument.svelte`
 * renders real elements and the page needs no `{@html}`. That matters here more
 * than usual: these are the documents a participant is asked to legally accept.
 */

export type Inline =
	| { kind: 'text'; text: string }
	| { kind: 'strong'; text: string }
	| { kind: 'link'; text: string; href: string };

export type Block =
	| { kind: 'heading'; level: 1 | 2 | 3; content: Inline[] }
	| { kind: 'paragraph'; content: Inline[] }
	| { kind: 'list'; ordered: boolean; items: Inline[][] }
	| { kind: 'rule' };

/** `**bold**` or `[label](href)`, whichever comes first. */
const INLINE = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)]+)\)/g;

function parseInline(source: string): Inline[] {
	const out: Inline[] = [];
	let last = 0;

	for (const match of source.matchAll(INLINE)) {
		const at = match.index ?? 0;
		if (at > last) out.push({ kind: 'text', text: source.slice(last, at) });

		if (match[1] !== undefined) {
			out.push({ kind: 'strong', text: match[1] });
		} else {
			out.push({ kind: 'link', text: match[2], href: match[3] });
		}

		last = at + match[0].length;
	}

	if (last < source.length) out.push({ kind: 'text', text: source.slice(last) });
	return out;
}

const HEADING = /^(#{1,3})\s+(.*)$/;
/**
 * Either marker opens a bullet. The texts are written with `- `, and accepting
 * only `* ` rendered every list in them as one run-on paragraph with the dashes
 * left inline.
 */
const BULLET = /^[*-]\s+(.*)$/;
const ORDERED = /^\d+\.\s+(.*)$/;

export function parseMarkdown(source: string): Block[] {
	const blocks: Block[] = [];
	// Paragraph lines and list items both accumulate until a blank line or a
	// different construct closes them, so both buffers are flushed in one place.
	let paragraph: string[] = [];
	let list: { ordered: boolean; items: string[] } | null = null;

	const flush = () => {
		if (paragraph.length) {
			blocks.push({ kind: 'paragraph', content: parseInline(paragraph.join(' ')) });
			paragraph = [];
		}
		if (list) {
			blocks.push({
				kind: 'list',
				ordered: list.ordered,
				items: list.items.map(parseInline)
			});
			list = null;
		}
	};

	for (const raw of source.split(/\r?\n/)) {
		const line = raw.trim();

		if (!line) {
			flush();
			continue;
		}

		if (line === '---') {
			flush();
			blocks.push({ kind: 'rule' });
			continue;
		}

		const heading = HEADING.exec(line);
		if (heading) {
			flush();
			blocks.push({
				kind: 'heading',
				level: heading[1].length as 1 | 2 | 3,
				content: parseInline(heading[2])
			});
			continue;
		}

		// `* ` is a bullet; `**` opening a line is bold text, which is why the
		// space is part of the pattern.
		const bullet = BULLET.exec(line);
		const ordered = ORDERED.exec(line);
		if (bullet || ordered) {
			const wantsOrdered = Boolean(ordered);
			if (paragraph.length) flush();
			if (list && list.ordered !== wantsOrdered) flush();
			list ??= { ordered: wantsOrdered, items: [] };
			list.items.push((bullet ?? ordered)![1]);
			continue;
		}

		if (list) flush();
		paragraph.push(line);
	}

	flush();
	return blocks;
}
