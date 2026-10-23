// Run with `bun test src/lib/missions` from frontend/.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MISSIONS, onMap, withSettings } from './missions';
import { ELEMENTS, MISSION_TILES, layout, frontier, block } from './geometry';

const { elements, assign } = layout(MISSIONS);
const tileOf = (id: string) => assign.get(id)!.i;
const reach = (now: string, done = new Set<string>()) => {
	const shown = onMap(withSettings([]), done, new Date(now));
	return frontier(MISSIONS, assign, (m) => shown.has(m.id), elements.length);
};

test('inventory: 21 elements in order, 17 tile shapes, Sagrada Família, 2 gaps, end piece', () => {
	assert.equal(ELEMENTS.length, 21);
	ELEMENTS.forEach((e, i) => assert.equal(e.i, i));
	assert.equal(ELEMENTS.filter((e) => e.type === 'casella').length, 17);
	assert.deepEqual(
		ELEMENTS.filter((e) => e.type !== 'casella').map((e) => e.id),
		['SF', 'H1', 'H2', 'R']
	);
	// The upper-right pieces leave their Diagonal edge to the wall element.
	assert.ok(ELEMENTS.filter((e) => /^I1[04]b$/.test(e.id)).every((e) => (e.skip ?? -1) >= 0));
	for (const e of ELEMENTS.filter((x) => x.type === 'casella')) {
		assert.ok(
			e.parts?.every((p) => p.length > 2),
			e.id
		);
	}
});

test('every mission gets its own slot tile, the final one the last tile', () => {
	assert.equal(new Set(MISSION_TILES).size, MISSION_TILES.length);
	const used = MISSIONS.map((m) => assign.get(m.id)!);
	assert.ok(
		used.every((e) => e && e.slot),
		'only slot tiles carry missions'
	);
	assert.equal(new Set(used.map((e) => e.id)).size, MISSIONS.length);
	assert.equal(used.at(-1)!.i, elements.length - 1);
	// In the order of MISSIONS the tiles move forward.
	used.reduce((previous, e) => (assert.ok(e.i > previous), e.i), -1);
});

test('frontier follows the clock, one mission ahead, the same for everybody', () => {
	assert.equal(
		frontier(MISSIONS, assign, () => false, elements.length),
		-1
	);
	// Before anything opens, the first mission is already on the map.
	assert.equal(reach('2026-11-14T08:00:00+01:00'), tileOf('checkin'));
	assert.equal(reach('2026-11-14T09:30:00+01:00'), tileOf('github'));
	// Done or not changes nothing: at 15:30 the map reaches the third talk for
	// all, and at 16:30 the VR.
	assert.equal(reach('2026-11-14T15:30:00+01:00'), tileOf('xerrada3'));
	assert.equal(
		reach('2026-11-14T15:30:00+01:00', new Set(['checkin', 'github'])),
		tileOf('xerrada3')
	);
	assert.equal(reach('2026-11-14T16:30:00+01:00'), tileOf('vr'));
	// A mission done ahead of its time (opened by hand) pulls the map along.
	assert.equal(reach('2026-11-14T09:30:00+01:00', new Set(['wikirace'])), tileOf('snack'));
	assert.equal(reach('2026-11-15T09:30:00+01:00'), elements.length - 1);
});

test('more missions than tiles extends the grid', () => {
	const many = Array.from({ length: 15 }, (_, k) => ({ id: `m${k}` }));
	const warn = console.warn;
	console.warn = () => {};
	const grid = layout(many);
	console.warn = warn;
	assert.equal(grid.elements.length, 21 + 4); // 11 slot tiles + 4 new ones
	assert.equal(new Set(many.map((m) => grid.assign.get(m.id)!.id)).size, 15);
});

test('block extrudes only the downward edges', () => {
	// A square drawn clockwise: only its bottom edge faces the viewer.
	const square = block([
		[0, 0],
		[10, 0],
		[10, 10],
		[0, 10]
	]);
	assert.equal((square.d.match(/l0,6/g) ?? []).length, 1);
	assert.equal(square.dots.length, 6);
	assert.equal(
		block(
			[
				[0, 0],
				[10, 0],
				[10, 10],
				[0, 10]
			],
			{ flat: true }
		).dots.length,
		0
	);
});
