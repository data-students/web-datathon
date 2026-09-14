/**
 * The plan, flat, as SVG path data.
 *
 * The hero flies over this geometry. A surface that needs the city standing
 * still — a plate with nothing in it yet — wants the same blocks seen from
 * straight above, and wants them as markup rather than a canvas: no loop, no
 * resize observer, no second authored moment competing with the hero, and sharp
 * at any size for the cost of a string.
 *
 * The blocks come from `illa.ts` unchanged, so the chamfers, the Diagonal's
 * wedges and the plaça are the same objects the hero draws, not a redrawing of
 * them.
 */

import { blockAt, shrink, type PlanOptions, type Pt } from './illa';

/** A window onto the lattice, in modules. */
export interface PlanExtent {
	x0: number;
	x1: number;
	y0: number;
	y1: number;
}

/** Three decimals is under a metre at this scale, and halves the path string. */
const fmt = (n: number) => String(Math.round(n * 1000) / 1000);

const pathOf = (polys: Pt[][]) =>
	polys.map((poly) => `M${poly.map(([x, y]) => `${fmt(x)} ${fmt(y)}`).join('L')}Z`).join('');

/**
 * Block outlines and their courtyards, as two paths so a look can weight them
 * apart — the ring of flats around a hole is most of what separates an illa
 * from a chamfered rectangle, and it reads best fainter than the façade.
 */
export function planPaths(
	extent: PlanExtent,
	options: PlanOptions = {},
	courtyard = 0.58
): { blocks: string; yards: string } {
	const blocks: Pt[][] = [];
	const yards: Pt[][] = [];

	for (let j = Math.floor(extent.y0); j <= Math.ceil(extent.y1); j++) {
		for (let i = Math.floor(extent.x0); i <= Math.ceil(extent.x1); i++) {
			for (const piece of blockAt(i, j, options)) {
				blocks.push(piece);
				yards.push(shrink(piece, courtyard));
			}
		}
	}

	return { blocks: pathOf(blocks), yards: pathOf(yards) };
}
