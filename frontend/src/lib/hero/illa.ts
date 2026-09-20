/**
 * Cerdà's plan, as geometry.
 *
 * One unit is one module of the Eixample — a 113.3 m block plus its 20 m street,
 * 133.3 m in all — so every look measures the city in the same numbers and a
 * block is the same object wherever it is drawn. Blocks sit on the integer
 * lattice; streets run down the half-integers.
 *
 * The chamfer is the whole point. A square grid is any city; the 45° cut at
 * every corner, which turns each crossing into a small square, is what makes a
 * plan read as Barcelona. The great avenues are the second half of that: the
 * Diagonal and the Meridiana run at 45° across the lattice and slice the blocks
 * they cross into the wedges and triangles the reference plates are full of, so
 * they are cut here for real rather than drawn over the top.
 */

export type Pt = [number, number];

/** Module, block and chamfer, in units of one module. */
export const MODULE = 1;
export const BLOCK = 113.3 / 133.3;
/** Leg of the corner cut: a 20 m chamfered façade across the diagonal. */
export const CHAMFER = 20 / Math.SQRT2 / 133.3;

/** The illa itself, centred on the origin, counter-clockwise. */
export function illa(size = BLOCK, cut = CHAMFER): Pt[] {
	const r = size / 2;
	const k = cut;
	return [
		[-r + k, -r],
		[r - k, -r],
		[r, -r + k],
		[r, r - k],
		[r - k, r],
		[-r + k, r],
		[-r, r - k],
		[-r, -r + k]
	];
}

export interface Avenue {
	/** Unit normal of the avenue's centre line. */
	nx: number;
	ny: number;
	/** Where that line sits: nx·x + ny·y = c. */
	c: number;
	half: number;
	/**
	 * Repeat the avenue every `period` modules along its normal. A look that
	 * travels over the plan for ever needs this: without it the Diagonal is
	 * crossed once and the city behind it is a plain lattice, and wrapping the
	 * lattice instead would leave a seam straight across the frame.
	 */
	period?: number;
}

const D = 1 / Math.SQRT2;
/** Where the Diagonal, the Meridiana and the Gran Via meet: Glòries. */
export const GLORIES: Pt = [6.5, 0.5];

export const AVENUES: Avenue[] = [
	// Gran Via runs with the grid, down a street line, so it widens rather than cuts.
	{ nx: 0, ny: 1, c: 0.5, half: 0.24 },
	// The Diagonal and the Meridiana cross it at 45°, and truncate what they meet.
	{ nx: D, ny: -D, c: (GLORIES[0] - GLORIES[1]) * D, half: 0.26 },
	{ nx: D, ny: D, c: (GLORIES[0] + GLORIES[1]) * D, half: 0.22 }
];

/** Radius of the plaça at Glòries, where all three meet and no block stands. */
export const GLORIES_R = 1.15;

/** The same three avenues, repeating — for the looks that never stop moving. */
export const ENDLESS_AVENUES: Avenue[] = [
	{ nx: 0, ny: 1, c: 0.5, half: 0.24, period: 17 },
	{ nx: D, ny: -D, c: 0, half: 0.26, period: 23 },
	{ nx: D, ny: D, c: 0, half: 0.2, period: 31 }
];

/** Sutherland–Hodgman against one half-plane: keeps the side where n·p ≤ d. */
export function clip(poly: Pt[], nx: number, ny: number, d: number): Pt[] {
	if (poly.length === 0) return poly;
	const out: Pt[] = [];
	for (let i = 0; i < poly.length; i++) {
		const a = poly[i];
		const b = poly[(i + 1) % poly.length];
		const da = nx * a[0] + ny * a[1] - d;
		const db = nx * b[0] + ny * b[1] - d;
		if (da <= 0) out.push(a);
		if (da * db < 0) {
			const s = da / (da - db);
			out.push([a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s]);
		}
	}
	return out;
}

/**
 * A block, less a square.
 *
 * The Eixample's places are openings, not absences: Catalunya, Universitat and
 * Tetuan are holes in the fabric whose edges are the cut-back façades of the
 * blocks around them. Clearing whole blocks instead leaves a ragged 2×2 gap
 * with nothing bounding it, which reads as missing data rather than as a square.
 *
 * Subtracting a convex hole from a convex block one edge at a time: the part
 * outside each of the hole's edges is a finished piece, and what is left inside
 * it goes on to be cut by the next. What survives every edge is the square
 * itself, and it is what gets dropped.
 */
export function subtractConvex(poly: Pt[], hole: Pt[]): Pt[][] {
	const out: Pt[][] = [];
	let rest = poly;
	for (let i = 0; i < hole.length && rest.length > 2; i++) {
		const a = hole[i];
		const b = hole[(i + 1) % hole.length];
		// Inward normal of a counter-clockwise edge is its left-hand normal.
		const nx = -(b[1] - a[1]);
		const ny = b[0] - a[0];
		const len = Math.hypot(nx, ny) || 1;
		const ux = nx / len;
		const uy = ny / len;
		const d = ux * a[0] + uy * a[1];
		const outside = clip(rest, ux, uy, d);
		if (outside.length > 2) out.push(outside);
		rest = clip(rest, -ux, -uy, -d);
	}
	return out;
}

/** A square's outline: flat faces onto the streets, corners onto the avenues. */
export function plazaOutline(centre: Pt, radius: number): Pt[] {
	return Array.from({ length: 8 }, (_, k) => {
		const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
		return [centre[0] + Math.cos(a) * radius, centre[1] + Math.sin(a) * radius] as Pt;
	});
}

export function area(poly: Pt[]): number {
	let a = 0;
	for (let i = 0; i < poly.length; i++) {
		const p = poly[i];
		const q = poly[(i + 1) % poly.length];
		a += p[0] * q[1] - q[0] * p[1];
	}
	return Math.abs(a) / 2;
}

export function centroid(poly: Pt[]): Pt {
	let x = 0;
	let y = 0;
	for (const p of poly) {
		x += p[0];
		y += p[1];
	}
	return [x / poly.length, y / poly.length];
}

/** The same polygon pulled in toward its own centre — a courtyard, or a roof. */
export function shrink(poly: Pt[], k: number): Pt[] {
	const [cx, cy] = centroid(poly);
	return poly.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k] as Pt);
}

export interface PlanOptions {
	/** Which avenues cut the lattice. `null` leaves a plain grid. */
	avenues?: Avenue[] | null;
	/** Clear the plaça at Glòries. Only meaningful for the anchored plan. */
	glories?: boolean;
	/**
	 * Clear a plaça of this radius wherever two avenues cross. Every one of the
	 * Eixample's squares is exactly that — Glòries, Universitat, Tetuan — and
	 * without them a cut grid is a cut grid rather than this city.
	 */
	plaza?: number;
	/** Fragments smaller than this are rubble, not blocks. */
	minArea?: number;
}

/** The member of a repeating family that runs nearest a point. */
export function nearestC(av: Avenue, x: number, y: number): number {
	if (!av.period) return av.c;
	return av.c + av.period * Math.round((av.nx * x + av.ny * y - av.c) / av.period);
}

/** Where two avenue lines cross, or null when they are parallel. */
export function crossing(a: Avenue, ca: number, b: Avenue, cb: number): Pt | null {
	const det = a.nx * b.ny - a.ny * b.nx;
	if (Math.abs(det) < 1e-6) return null;
	return [(ca * b.ny - a.ny * cb) / det, (a.nx * cb - ca * b.nx) / det];
}

/**
 * The block at lattice position (i, j) — usually one octagon, two pieces where
 * an avenue splits it, and nothing at all inside Glòries.
 */
export function blockAt(i: number, j: number, options: PlanOptions = {}): Pt[][] {
	const { avenues = AVENUES, glories = true, plaza = 0, minArea = 0.02 } = options;
	const base = illa().map(([x, y]) => [x + i, y + j] as Pt);
	if (!avenues) return [base];

	if (glories && Math.hypot(i - GLORIES[0], j - GLORIES[1]) < GLORIES_R) return [];

	// Whichever member of each family runs nearest this block is the only one
	// that can touch it.
	const lines = avenues.map((av) => nearestC(av, i, j));

	// Squares near enough to take a bite out of this block.
	const squares: Pt[] = [];
	if (plaza) {
		for (let a = 0; a < avenues.length; a++) {
			for (let b = a + 1; b < avenues.length; b++) {
				const square = crossing(avenues[a], lines[a], avenues[b], lines[b]);
				if (square && Math.hypot(i - square[0], j - square[1]) < plaza + 1) squares.push(square);
			}
		}
	}

	let pieces: Pt[][] = [base];
	for (let n = 0; n < avenues.length; n++) {
		const av = avenues[n];
		const c = lines[n];
		const next: Pt[][] = [];
		for (const piece of pieces) {
			const near = clip(piece, av.nx, av.ny, c - av.half);
			const far = clip(piece, -av.nx, -av.ny, -(c + av.half));
			if (near.length > 2) next.push(near);
			if (far.length > 2) next.push(far);
		}
		pieces = next;
	}

	for (const square of squares) {
		const hole = plazaOutline(square, plaza);
		pieces = pieces.flatMap((piece) => subtractConvex(piece, hole));
	}

	return pieces.filter((p) => area(p) >= minArea);
}

/** A block and the courtyard inside it, both fixed for as long as it stands. */
export interface Illa {
	/** The outline, on the plan's own lattice. */
	ring: Pt[];
	/** The same ring pulled in to the inner façade line. */
	yard: Pt[];
}

export interface PlanCacheOptions extends PlanOptions {
	/**
	 * How far in the courtyard sits, as a fraction of the block. An illa is a
	 * ring of flats about 25 m deep around a hole, and this is that hole.
	 */
	courtyard?: number;
}

/**
 * Blocks, kept between frames.
 *
 * A block's shape depends only on where it sits, never on time, so clipping it
 * against the avenues is work worth doing once. Rows are dropped as the camera
 * leaves them behind, which bounds the cache without ever clearing it all at
 * once and spiking a frame.
 *
 * The courtyard is cached with the outline for the same reason: derived from
 * the ring and fixed like it, it was the one piece of a block's geometry still
 * being rebuilt on every frame — an array per vertex, per block, sixty times a
 * second, for a shape that never moved.
 */
export class PlanCache {
	private rows = new Map<number, Map<number, Illa[]>>();

	constructor(private options: PlanCacheOptions = {}) {}

	at(i: number, j: number): Illa[] {
		let row = this.rows.get(j);
		if (!row) {
			row = new Map();
			this.rows.set(j, row);
		}
		let cell = row.get(i);
		if (!cell) {
			const { courtyard = 0.58 } = this.options;
			cell = blockAt(i, j, this.options).map((ring) => ({ ring, yard: shrink(ring, courtyard) }));
			row.set(i, cell);
		}
		return cell;
	}

	/** Forget every row before `j`. */
	pruneBefore(j: number) {
		for (const key of this.rows.keys()) if (key < j) this.rows.delete(key);
	}
}
