/**
 * Geometry of the Eixample drawing the missions are laid out on.
 *
 * Ported from activities_datathon/src/lib/eixample-geometry.js (its design
 * spec: docs/design-spec.md, "Eixample v2"). Only what the missions map uses
 * came across; the logo animation (v1) stayed behind.
 *
 * Coordinates are the original logo's, viewBox "0 0 438 460". Kept free of
 * `$lib` imports so `bun test` can load it without SvelteKit.
 */

export type Pt = [number, number];

/** Extrusion depth of every block. */
export const H = 6;
/** Perspective lean of the grid: each row up shifts to the right. */
export const SHEAR = 0.45;

export const fmt = (pts: readonly Pt[]) =>
	pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

/** A chamfered Cerdà block: the corner cut is ~18% of the side, shortened in depth. */
export function octagon(cx: number, cy: number, w: number, d: number): Pt[] {
	const hw = w / 2;
	const hd = d / 2;
	const ch = w * 0.18;
	const cv = Math.min(ch * 0.7, d * 0.3);
	const pts: Pt[] = [
		[cx - hw + ch, cy - hd],
		[cx + hw - ch, cy - hd],
		[cx + hw, cy - hd + cv],
		[cx + hw, cy + hd - cv],
		[cx + hw - ch, cy + hd],
		[cx - hw + ch, cy + hd],
		[cx - hw, cy + hd - cv],
		[cx - hw, cy - hd + cv]
	];
	return pts.map(([x, y]) => [x + (cy - y) * SHEAR, y]);
}

/** Sutherland–Hodgman against the half-plane s·(n·p − k) ≥ 0. */
export function clip(poly: readonly Pt[], [nx, ny]: Pt, k: number, s: 1 | -1): Pt[] {
	const f = ([x, y]: Pt) => s * (nx * x + ny * y - k);
	const out: Pt[] = [];
	poly.forEach((p, i) => {
		const q = poly[(i + 1) % poly.length];
		const fp = f(p);
		const fq = f(q);
		if (fp >= 0) out.push(p);
		if (fp * fq < 0) {
			const t = fp / (fp - fq);
			out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
		}
	});
	return out;
}

export interface Block {
	/** SVG path: the top face plus the visible (downward-facing) walls. */
	d: string;
	/** Vertices drawn as dots. */
	dots: Pt[];
	top: Pt[];
}

/**
 * Top face plus the extrusion of the edges that face down — the only ones the
 * viewer sees. `skip(i)` leaves an edge flat (the Diagonal wall is drawn as an
 * element of its own); `flat` draws only the outline (the edge blocks I2, I9).
 */
export function block(
	top: Pt[],
	{ skip = () => false, flat = false }: { skip?: (i: number) => boolean; flat?: boolean } = {}
): Block {
	const n = top.length;
	// Winding: clockwise in screen coordinates gives a positive area.
	let area = 0;
	for (let i = 0; i < n; i++) {
		const [x1, y1] = top[i];
		const [x2, y2] = top[(i + 1) % n];
		area += x1 * y2 - x2 * y1;
	}
	const sign = area > 0 ? 1 : -1;
	const down = top.map((p, i) => {
		const q = top[(i + 1) % n];
		// Outward normal's y component; screen y grows downwards.
		const ny = -sign * (q[0] - p[0]);
		return ny > 1e-6;
	});
	let d = `M${fmt(top).replaceAll(' ', 'L')}Z`;
	if (flat) return { d, dots: [], top };
	const base = new Set<number>();
	down.forEach((isDown, i) => {
		if (!isDown || skip(i)) return;
		const p = top[i];
		const q = top[(i + 1) % n];
		d += `M${p[0].toFixed(1)},${p[1].toFixed(1)}l0,${H}L${q[0].toFixed(1)},${(q[1] + H).toFixed(1)}l0,${-H}`;
		base.add(i).add((i + 1) % n);
	});
	const dots: Pt[] = [...top, ...[...base].map((i): Pt => [top[i][0], top[i][1] + H])];
	return { d, dots, top };
}

// The Diagonal: from (175,222) to (290,312).
const D0: Pt = [175, 222];
const D1: Pt = [290, 312];
const len = Math.hypot(D1[0] - D0[0], D1[1] - D0[1]);
/** Normal of the Diagonal, pointing down-left. */
export const nrm: Pt = [-(D1[1] - D0[1]) / len, (D1[0] - D0[0]) / len];
export const k0 = nrm[0] * D0[0] + nrm[1] * D0[1];
/** Clearance between a block and the Diagonal. */
export const GAP = 4 + 3;

/** Perspective rows: [y, w, d] of the top face; d + H is the block's drawn depth. */
export const ROWS: readonly (readonly [y: number, w: number, d: number])[] = [
	[163, 42, 24],
	[195, 50, 28],
	[238, 56, 34],
	[290, 64, 44]
];

type Cut = 'split' | 'upper';

/** [name, row, x, cut]. `split` is I10 (cut in two), `upper` is I14 (a trapezoid). */
export const ILLES: readonly (readonly [string, number, number, Cut?])[] = [
	['I1', 0, 120],
	['I2', 0, 172],
	['I3', 0, 218],
	['I4', 1, 102],
	['I5', 1, 210],
	['I6', 1, 268],
	['I7', 1, 323],
	['I8', 2, 80],
	['I9', 2, 145],
	['I10', 2, 205, 'split'],
	['I11', 2, 268],
	['I12', 2, 330],
	['I13', 3, 198],
	['I14', 3, 265, 'upper'],
	['I15', 3, 345]
];

/**
 * The top faces of one block, already cut by the Diagonal.
 * Order: [upper-right piece, lower-left piece].
 */
export function illaParts(row: number, x: number, cut?: Cut, gap = GAP): Pt[][] {
	const [y, w, d] = ROWS[row];
	const oct = octagon(x, y, w, d);
	let parts: Pt[][];
	if (cut === 'split') parts = [clip(oct, nrm, k0 - gap, -1), clip(oct, nrm, k0 + gap, 1)];
	else if (cut === 'upper') parts = [clip(oct, nrm, k0 - GAP, -1)];
	else parts = [oct];
	return parts.filter((p) => p.length > 2);
}

/* ------------------------------------------------------------------ */
/*  Inventory and order of appearance                                  */
/* ------------------------------------------------------------------ */

/** One piece of the Sagrada Família: it draws, and grows in, as a unit. */
export interface Tower {
	/** Closed silhouettes, filled with paper so the blocks behind are hidden. */
	shapes: string[];
	lines: Pt[][];
	/** [cx, cy, rx, ry] */
	rings: [number, number, number, number][];
	/** Joints, at the map's usual dot size. */
	dots: Pt[];
	/** The small joints of the finials. */
	pins: Pt[];
	/** Opposite corners of what it covers, for the map's bounds. */
	box: [Pt, Pt];
}

export interface Element {
	id: string;
	type: 'casella' | 'sagrada-familia' | 'forat' | 'altre';
	/** Order of appearance, and index into the element list. */
	i: number;
	row: number;
	/** Whether a mission can sit on it. */
	slot?: boolean;
	flat?: boolean;
	parts?: Pt[][];
	/** Edge left without a wall, or -1. */
	skip?: number;
	/** Pre-built path, for the Diagonal walls. */
	d?: string;
	dots?: Pt[];
	towers?: Tower[];
}

// Seen up close the Diagonal is not a line but the gap between the pieces of
// I10 and I14; the double line is the wall of the upper piece, drawn as its own
// element (H1, H2).
const GAP2 = 5.5;
const onCut = (p: Pt) => Math.abs(nrm[0] * p[0] + nrm[1] * p[1] - (k0 - GAP2)) < 1e-6;
const cutEdge = (top: Pt[]) =>
	top.findIndex((p, i) => onCut(p) && onCut(top[(i + 1) % top.length]));

const illa = (name: string) => {
	const found = ILLES.find(([n]) => n === name);
	if (!found) throw new Error(`Unknown block ${name}`);
	return found;
};

type Draft = Omit<Element, 'i'>;

const tile = (id: string, opts: { flat?: boolean } = {}): Draft => {
	const [, row, x] = illa(id);
	return {
		id,
		type: 'casella',
		slot: !opts.flat,
		row,
		flat: !!opts.flat,
		parts: illaParts(row, x)
	};
};

// k: 0 = upper-right (its Diagonal edge is the wall, not extruded here), 1 = lower-left.
const piece = (id: string, from: string, k: 0 | 1): Draft => {
	const [, row, x] = illa(from);
	const part = illaParts(row, x, 'split', GAP2)[k];
	return {
		id,
		type: 'casella',
		slot: false,
		row,
		parts: [part],
		skip: k === 0 ? cutEdge(part) : -1
	};
};

const wall = (id: string, from: string): Draft => {
	const [, row, x] = illa(from);
	const top = illaParts(row, x, 'split', GAP2)[0];
	const i = cutEdge(top);
	const p = top[i];
	const q = top[(i + 1) % top.length];
	const d = `M${p[0].toFixed(1)},${p[1].toFixed(1)}l0,${H}L${q[0].toFixed(1)},${(q[1] + H).toFixed(1)}l0,${-H}`;
	return {
		id,
		type: 'forat',
		row,
		d,
		dots: [
			[p[0], p[1] + H],
			[q[0], q[1] + H]
		]
	};
};

/* ------------------------------------------------------------------ */
/*  Sagrada Família                                                    */
/* ------------------------------------------------------------------ */

const r2 = (n: number) => Math.round(n * 100) / 100;
const empty = (): Omit<Tower, 'box'> => ({ shapes: [], lines: [], rings: [], dots: [], pins: [] });

/**
 * A spindle tower: a shaft that narrows a little, then a parabolic top to a
 * point. Short upright slits stand for the perforated shafts; `bands` are the
 * horizontal rings (by default one, where the shaft turns into the top).
 */
function spire(x: number, yb: number, w: number, top: number, slits = 3, bands?: number[]) {
	const t = empty();
	const ys = yb - (yb - top) * 0.55;
	const ws = w * 0.82;
	const c = top + (ys - top) * 0.3;
	t.shapes.push(
		`M${r2(x - w / 2)},${r2(yb)} L${r2(x - ws / 2)},${r2(ys)} Q${r2(x - ws / 2)},${r2(c)} ${r2(x)},${r2(top)} ` +
			`Q${r2(x + ws / 2)},${r2(c)} ${r2(x + ws / 2)},${r2(ys)} L${r2(x + w / 2)},${r2(yb)}`
	);
	for (let i = 0; i < slits; i++) {
		const y = ys + (yb - ys) * ((i + 0.6) / (slits + 0.4));
		t.lines.push([
			[x, r2(y - 1.4)],
			[x, r2(y + 1.4)]
		]);
	}
	for (const k of bands ?? [ys]) {
		const half = (w - (w - ws) * ((yb - k) / (yb - ys))) / 2;
		t.lines.push([
			[r2(x - half), k],
			[r2(x + half), k]
		]);
	}
	t.dots.push([x - w / 2, yb], [x + w / 2, yb]);
	// The finials reach at most 8 above the point.
	return {
		...t,
		box: [
			[x - w / 2, top - 8],
			[x + w / 2, yb]
		] as [Pt, Pt]
	};
}

type Finial = (t: Tower, x: number, y: number) => void;
const cross =
	(s = 1): Finial =>
	(t, x, y) => {
		const top: Pt = [x, r2(y - 7 * s)];
		const l: Pt = [r2(x - 2.6 * s), r2(y - 4.6 * s)];
		const r: Pt = [r2(x + 2.6 * s), l[1]];
		t.lines.push([[x, y], top], [l, r]);
		t.pins.push(top, l, r);
	};
/** Eight rays: the logo's dandelion, which on the real temple is Mary's star. */
const star: Finial = (t, x, y) => {
	const c: Pt = [x, y - 3];
	for (let k = 0; k < 8; k++) {
		const a = (Math.PI / 4) * k - Math.PI / 2;
		const p: Pt = [r2(c[0] + 3 * Math.cos(a)), r2(c[1] + 3 * Math.sin(a))];
		t.lines.push([c, p]);
		t.pins.push(p);
	}
};
const oval: Finial = (t, x, y) => void t.rings.push([x, y - 2.6, 1.5, 2.6]);
const ball: Finial = (t, x, y) => void t.rings.push([x, y - 3, 2.6, 2.6]);
/** Puts a finial on the point of a spire. */
function crowned(tower: Tower, finial: Finial) {
	const [[x0, y0], [x1]] = tower.box;
	finial(tower, (x0 + x1) / 2, y0 + 8);
	return tower;
}

/** A pointed portal; `gable` adds the tall pointed crown over the middle one. */
function portal(t: Tower, x: number, yb: number, a: number, h: number, gable = 0) {
	if (gable) {
		const g = `M${r2(x - a - 1.5)},${yb - h} L${x},${yb - h - gable} L${r2(x + a + 1.5)},${yb - h}`;
		t.shapes.push(g);
		t.pins.push([x, yb - h - gable]);
	}
	t.shapes.push(
		`M${r2(x - a)},${yb} L${r2(x - a)},${yb - h} Q${r2(x - a)},${r2(yb - h - a)} ${x},${r2(yb - h - a * 1.5)} ` +
			`Q${r2(x + a)},${r2(yb - h - a)} ${r2(x + a)},${yb - h} L${r2(x + a)},${yb}`
	);
}

/** Ground line under the temple, level with the blocks of its row. */
const G = 216;

/**
 * Sagrada Família, between I4 and I5: the logo's five tops on towers in the
 * real proportions, at ~0.53 units a metre from the ground line. Jesus in the
 * middle (172.5 m → 91) with the cross and the logo's lattice; two towers of
 * the central cluster (135–138 m → 71, 73) with the oval and the ring; two bell
 * towers of the façade (~100 m → 54) with the cross and the star; the façade
 * with its three portals in front. Drawn back to front, so each silhouette
 * hides what is behind it.
 */
export const SAGRADA: Tower[] = (() => {
	const centre = spire(156, G - 8, 7, G - 91, 5, [G - 50, G - 30]);
	centre.lines.push(
		[
			[153.4, G - 64],
			[158.6, G - 64]
		],
		[
			[153.9, G - 68],
			[158.1, G - 68]
		]
	);
	const facade: Tower = {
		...empty(),
		box: [
			[131, G - 38],
			[181, G]
		]
	};
	facade.shapes.push(`M133,${G} L133,${G - 18} L179,${G - 18} L179,${G}`);
	facade.lines.push([
		[131, G],
		[181, G]
	]);
	facade.dots.push([131, G], [181, G]);
	portal(facade, 146, G, 3, 5);
	portal(facade, 156, G, 4.5, 7, 20);
	portal(facade, 166, G, 3, 5);
	return [
		crowned(spire(147, G - 6, 5.5, G - 71, 4), oval),
		crowned(spire(165, G - 6, 5.5, G - 73, 4), ball),
		crowned(centre, cross(1.1)),
		facade,
		crowned(spire(137, G, 6.5, G - 54), cross(0.7)),
		crowned(spire(175, G, 6.5, G - 54), star)
	];
})();

// End piece of the Diagonal: a small block against the lower piece of I14.
const R_TOP = octagon(282, 309, 10, 7);

/** Every element in order of appearance. `slot`: a mission can sit on it. */
export const ELEMENTS: readonly Element[] = (
	[
		tile('I1'),
		tile('I2', { flat: true }),
		tile('I3'),
		tile('I4'),
		{ id: 'SF', type: 'sagrada-familia', row: 1, towers: SAGRADA },
		tile('I5'),
		tile('I6'),
		tile('I7'),
		tile('I8'),
		tile('I9', { flat: true }),
		piece('I10a', 'I10', 1),
		piece('I10b', 'I10', 0),
		wall('H1', 'I10'),
		tile('I11'),
		tile('I12'),
		tile('I13'),
		piece('I14a', 'I14', 1),
		piece('I14b', 'I14', 0),
		wall('H2', 'I14'),
		{ id: 'R', type: 'altre', row: 3, slot: false, parts: [R_TOP] },
		tile('I15')
	] satisfies Draft[]
).map((e, i) => ({ ...e, i }));

/**
 * Mission → tile, in the order of MISSIONS; the final mission gets the large
 * I15. Eleven missions fill every slot tile; the edge blocks, the cut pieces
 * and the end piece never carry one.
 */
export const MISSION_TILES = ['I1', 'I3', 'I4', 'I5', 'I6', 'I7', 'I8', 'I11', 'I12', 'I13', 'I15'];

/** Places the missions; with more missions than tiles the grid grows below. */
export function layout(missions: readonly { id: string }[]) {
	const elements: Element[] = [...ELEMENTS];
	// With more missions than the fixed placement, the empty I13 fills first.
	const tiles =
		missions.length > MISSION_TILES.length
			? ELEMENTS.filter((e) => e.slot).map((e) => e.id)
			: [...MISSION_TILES];
	const extra = missions.length - tiles.length;
	if (extra > 0) {
		console.warn(`[eixample] ${extra} more missions than tiles: extending the grid`);
		const [, w, d] = ROWS[3];
		for (let j = 0; j < extra; j++) {
			const row = 4 + Math.floor(j / 4);
			const y = ROWS[3][0] + (row - 3) * 52;
			const x = 120 + (j % 4) * 76 - (row - 3) * 26;
			const id = `X${j + 1}`;
			elements.push({
				id,
				type: 'casella',
				slot: true,
				row,
				parts: [octagon(x, y, w, d)],
				i: elements.length
			});
			tiles.push(id);
		}
	}
	const byId = new Map(elements.map((e) => [e.id, e]));
	const assign = new Map(missions.map((m, k) => [m.id, byId.get(tiles[k])!]));
	return { elements, assign };
}

/**
 * The highest element index the drawing has reached: that of the furthest
 * mission shown (see onMap in missions.ts), or -1. Once the last mission is
 * shown the drawing is complete.
 */
export function frontier<M extends { id: string }>(
	missions: readonly M[],
	assign: Map<string, Element>,
	isShown: (m: M) => boolean,
	total: number
): number {
	let f = -1;
	missions.forEach((m, k) => {
		if (!isShown(m)) return;
		f = Math.max(f, k === missions.length - 1 ? total - 1 : assign.get(m.id)!.i);
	});
	return f;
}

/** Bounding box of every drawn point, as a viewBox [x, y, w, h]. */
export function bounds(elements: readonly Element[], pad = 8): [number, number, number, number] {
	const pts: Pt[] = [];
	for (const e of elements) {
		for (const p of e.parts ?? []) for (const [x, y] of p) pts.push([x, y], [x, y + H]);
		for (const t of e.towers ?? []) pts.push(...t.box);
		for (const p of e.dots ?? []) pts.push(p);
	}
	const xs = pts.map((p) => p[0]);
	const ys = pts.map((p) => p[1]);
	const x = Math.floor(Math.min(...xs) - pad);
	const y = Math.floor(Math.min(...ys) - pad);
	return [x, y, Math.ceil(Math.max(...xs) + pad - x), Math.ceil(Math.max(...ys) + pad - y)];
}
