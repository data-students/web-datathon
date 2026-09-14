/**
 * The flight camera the perspective looks share.
 *
 * One vanishing point, a horizon near the top of the frame, and a ground plane
 * the city sits on. The only thing that varies is altitude, and it varies for a
 * reason: how much city fits across the bottom of the frame depends on the eye
 * height alone — the canvas width cancels out of the projection — so a portrait
 * phone at a desktop's altitude would look at two blocks through a letterbox. It
 * climbs instead, and brings the horizon and the far plane with it.
 */

import type { Pt } from './illa';

const FOCAL = 1.05;

export class Flight {
	/** Eye height above the ground, in modules. */
	eye: number;
	/** Where the horizon sits, as a fraction of canvas height. */
	horizon: number;
	/** Nearest ground the frame can show; anything closer is drawn off the bottom. */
	near: number;
	far: number;

	private w = 1;
	private h = 1;

	constructor(
		private baseEye = 3,
		private baseHorizon = 0.17,
		/** Depth of field, as a multiple of the near plane. */
		private depth = 6.8,
		/** Which lane the camera rides down, so the vanishing point is a street. */
		private lane = 0.5
	) {
		this.eye = baseEye;
		this.horizon = baseHorizon;
		this.near = (FOCAL * baseEye) / (1 - baseHorizon);
		this.far = this.near * depth;
	}

	fit(w: number, h: number) {
		this.w = w;
		this.h = h;
		const portrait = Math.min(3, Math.max(1, h / (w * 0.6)));
		this.eye = this.baseEye * portrait;
		this.horizon = this.baseHorizon + 0.035 * (portrait - 1);
		this.near = (FOCAL * this.eye) / (1 - this.horizon);
		this.far = this.near * this.depth;
	}

	/** 1 on a landscape frame, up to 3 on a tall one. */
	get portrait(): number {
		return this.eye / this.baseEye;
	}

	/** How many screen pixels one module measures at depth z. */
	scale(z: number): number {
		return (FOCAL / z) * this.h;
	}

	project(x: number, z: number, lift = 0): Pt {
		const s = this.scale(z);
		return [this.w * 0.5 + (x - this.lane) * s, this.h * this.horizon + (this.eye - lift) * s];
	}

	/**
	 * The strip of ground the frame can see at depth z, in modules, with one
	 * block of margin either side.
	 *
	 * It is centred on the lane, not on the origin: the camera rides a street
	 * some way off the plan's zero, and a range measured from zero clips whatever
	 * lies past the lane on one side while drawing off-screen blocks on the
	 * other. At the near rows, where the strip is only a few modules wide, that
	 * takes a visible bite out of one edge of the frame.
	 */
	lateral(z: number): [number, number] {
		const half = (this.w * 0.5) / this.scale(z) + 1;
		return [this.lane - half, this.lane + half];
	}
}
