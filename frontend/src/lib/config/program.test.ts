// Run with `bun test src/lib` from frontend/.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SUNDAY_PROGRAM } from './program';

const hour = (iso: string) =>
	new Date(iso).toLocaleTimeString('en-GB', {
		timeZone: 'Europe/Madrid',
		hour: '2-digit',
		minute: '2-digit'
	});

test("Sunday's programme: the agreed hours, in order (docs/PLAN_DIA_D_V2.md §0)", () => {
	assert.deepEqual(
		SUNDAY_PROGRAM.map((i) => [i.key, hour(i.from), i.until ? hour(i.until) : null]),
		[
			['breakfast', '09:00', null],
			['submissions', '12:00', null],
			['lunch', '13:00', null],
			['demos', '14:00', '17:00'],
			['ceremony', '17:30', null]
		]
	);
	const starts = SUNDAY_PROGRAM.map((i) => Date.parse(i.from));
	assert.deepEqual(
		starts,
		[...starts].sort((a, b) => a - b)
	);
	assert.ok(SUNDAY_PROGRAM.every((i) => i.from.startsWith('2026-11-15')));
});
