/**
 * The three legal documents, in both languages.
 *
 * They are real obligations, not copy: the registration form asks every
 * applicant to accept them, and `application.go` stamps that acceptance with
 * the server's clock and a policy version. Until these routes existed the
 * footer linked to three 404s and the consent checkbox linked to nothing.
 *
 * The Markdown is imported with `?raw` and parsed in the browser, so the texts
 * stay editable as prose. They are carried over from the fifth edition's site;
 * the only edit made on the way in was repairing internal links, which had been
 * mangled to `google.com/search?q=/terms/ca` in the English files.
 */

import type { Locale } from '$lib/i18n/index.svelte';
import { parseMarkdown, type Block } from './markdown';

import caLegal from './ca/legal.md?raw';
import caPrivacy from './ca/privacy.md?raw';
import caTerms from './ca/terms.md?raw';
import enLegal from './en/legal.md?raw';
import enPrivacy from './en/privacy.md?raw';
import enTerms from './en/terms.md?raw';

export type PolicyKey = 'privacy' | 'terms' | 'legal';

const sources: Record<PolicyKey, Record<Locale, string>> = {
	privacy: { ca: caPrivacy, en: enPrivacy },
	terms: { ca: caTerms, en: enTerms },
	legal: { ca: caLegal, en: enLegal }
};

/**
 * The path each document lives at. The footer and the registration consent both
 * link here, so the two cannot drift apart — and a renamed route is one edit.
 */
export const POLICY_ROUTES: Record<PolicyKey, string> = {
	privacy: '/privacitat',
	terms: '/condicions',
	legal: '/avis-legal'
};

// Terms is 234 lines; re-parsing it on every keystroke of a locale toggle is
// waste with no upside, and the input never changes at runtime.
const parsed = new Map<string, Block[]>();

export function policyBlocks(key: PolicyKey, locale: Locale): Block[] {
	const id = `${key}:${locale}`;
	let blocks = parsed.get(id);
	if (!blocks) {
		blocks = parseMarkdown(sources[key][locale]);
		parsed.set(id, blocks);
	}
	return blocks;
}
