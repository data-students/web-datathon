/**
 * Consent and notice copy, resolved.
 *
 * Both name things outside themselves — the two policy documents, the address
 * to write to about photographs — and both do it with `{placeholders}` rather
 * than a fixed sentence, so each language keeps its own word order.
 *
 * That leaves two readers wanting different things from one string: the field
 * itself, which should make those names reachable, and the list of unanswered
 * questions, which only has to say which question is unanswered. Resolving the
 * placeholders in one place is what keeps the second from printing `{privacy}`
 * at somebody.
 */

import { EMAILS } from '$lib/config/site';
import { POLICY_ROUTES } from '$lib/policies';

export interface LabelPart {
	text: string;
	/** Present when this part names something the reader can open. */
	href?: string;
}

export interface PolicyReadings {
	privacy: string;
	terms: string;
}

const PLACEHOLDER = /\{(privacy|terms|contact)\}/g;

/** The label split into plain runs and the links its placeholders stand for. */
export function labelParts(label: string, policy: PolicyReadings): LabelPart[] {
	const parts: LabelPart[] = [];
	let last = 0;

	for (const match of label.matchAll(PLACEHOLDER)) {
		const at = match.index ?? 0;
		if (at > last) parts.push({ text: label.slice(last, at) });

		const key = match[1] as 'privacy' | 'terms' | 'contact';
		if (key === 'contact') {
			parts.push({ text: EMAILS.registrations, href: `mailto:${EMAILS.registrations}` });
		} else {
			parts.push({ text: policy[key], href: POLICY_ROUTES[key] });
		}

		last = at + match[0].length;
	}

	if (last < label.length) parts.push({ text: label.slice(last) });
	return parts;
}

/** The same label as prose, for somewhere a link would be noise. */
export const plainLabel = (label: string, policy: PolicyReadings): string =>
	labelParts(label, policy)
		.map((part) => part.text)
		.join('');
