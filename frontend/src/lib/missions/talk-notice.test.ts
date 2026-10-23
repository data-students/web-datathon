// Run with `bun test src/lib/missions` from frontend/.
// The talk notice has no flag: these fail if its words or its place go.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ca } from '../i18n/ca';
import { en } from '../i18n/en';

test('the talk notice says what the organisers wrote, in both languages', () => {
	assert.equal(
		ca.portal.missions.talkNotice,
		"Per recollir els premis has d'anar com a mínim a una de les tres xerrades."
	);
	assert.match(en.portal.missions.talkNotice, /at least one of the three talks/);
});

test('the progress card always shows the talk notice', () => {
	const src = readFileSync(
		new URL('../components/missions/MissionProgress.svelte', import.meta.url),
		'utf8'
	);
	assert.match(src, /import TalkNotice from '\.\/TalkNotice\.svelte'/);
	// Outside any {#if}: the last thing in the card, after every branch closes.
	assert.match(src, /\{\/if\}\s*<TalkNotice[^>]*\/>\s*<\/div>\s*$/);
});
