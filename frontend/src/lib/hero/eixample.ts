/**
 * The hero: l'Eixample settling out of a swell.
 *
 * Every edition takes a piece of Barcelona; this one takes Cerdà's plan. Far off
 * the street grid is still weather — the blocks ride a swell and nothing is
 * level. As it comes forward the amplitude drains out of it and the same lines
 * lock into the Eixample, chamfer by chamfer, until the ground under the
 * wordmark is a plan.
 *
 * That is the event, drawn: forty-eight hours of unstructured data arriving and
 * leaving with a shape. It is also the previous edition's surface keeping its
 * word — same hairlines, same two lights, same horizon — while doing the one
 * thing that surface could not, which is resolve.
 *
 * **What makes it Barcelona and not graph paper.** A chamfered lattice on its
 * own is still a lattice. What names this city is the hierarchy laid over it:
 * the Diagonal cutting at 45° and leaving wedges and triangles where it passes,
 * the Gran Via crossing it, the wide longitudinal streets every few modules, and
 * a plaça opened wherever two of them meet.
 *
 * All of that is **cut into the geometry**, and none of it is painted. An avenue
 * was tried as a lit ribbon over the drawing and read as exactly that — a
 * coloured band laid on top, muddying the line work underneath. The city is
 * line, so an avenue is line too: the width of its gap, the wedges it leaves in
 * the blocks it crosses, and the square it opens where it meets another.
 *
 * Everything is 2D canvas on purpose. The scene is a plan on a ground plane
 * drawn back-to-front, which needs no depth buffer and no shader pipeline, and
 * costs about a thousandth of the bundle a WebGL renderer would.
 */

import { CanvasLook, type Quality } from './canvas';
import { PlanCache, type Avenue, type Illa } from './illa';
import { Flight } from './camera';
import { GOLD, SIGNAL, SKY, TEAL, paintFalloff, paintGlow, paintGround, rgba } from './atmosphere';

const D = 1 / Math.SQRT2;

/**
 * The three that break the grid. Periods are short and coprime so one of each is
 * almost always in frame — a Diagonal crossed once a minute is a detail, not an
 * identity — and the widths are the real hierarchy: 90 m avenue, 75 m, 53 m, and
 * 20 m everywhere else.
 */
const AVENUES: Avenue[] = [
	// La Diagonal: the only one that cuts the blocks instead of spacing them.
	{ nx: D, ny: -D, c: 0, half: 0.34, period: 11 },
	// La Gran Via, across it.
	{ nx: 0, ny: 1, c: 0.5, half: 0.28, period: 13 },
	// Passeig de Gràcia and its like: wider streets with the grid, not against it.
	{ nx: 1, ny: 0, c: 0.5, half: 0.2, period: 7 }
];

/**
 * Half-width of the square opened where two avenues meet. The blocks around it
 * are cut back to its edge rather than removed, so it reads as a plaça and not
 * as a hole in the drawing.
 */
const PLAZA = 0.78;

/** Modules travelled per second. */
const SPEED = 0.55;

/**
 * Tallest the swell gets, as a share of the camera's relief (`Flight.relief`),
 * which grows a little on a tall screen so a camera that has climbed does not
 * look down on a sea gone flat, and not so much that the crests become spikes.
 */
const AMPLITUDE = 0.44;

/**
 * How much of the depth of field a row spends arriving, as a fraction of it.
 *
 * The stroke alpha is a smoothstep across this, so a row resolves out of the
 * ground it is drawn on. Without it the curve below has to carry the birth on
 * its own, and it cannot: `(1 - depth) ** 0.45` is steepest exactly where a row
 * is born, so the far field popped into existence instead of arriving.
 */
const BIRTH = 0.24;

/**
 * Under this, an alpha lands on nothing. Whatever it gates — a courtyard, a
 * whole row — is skipped rather than drawn, which is how the fade pays for
 * itself: the rows still being born are the widest ones in the frame.
 */
const MIN_ALPHA = 0.006;

/**
 * The lane the flight rides: a plain street midway between two of the wide
 * longitudinal avenues. Riding one of those instead put a 53 m corridor straight
 * up the middle of the frame with nothing in it.
 */
const LANE = 3.5;

/**
 * A crest rather than a roll: folding a sine about zero and squaring it is what
 * gave the previous edition's surface its ridges, and it is kept so the far
 * field of this one reads as the same weather.
 */
const ridge = (v: number) => {
	const a = 1 - Math.abs(v);
	return a * a;
};

function swell(x: number, y: number, t: number): number {
	const r1 = ridge(Math.sin(x * 0.42 + y * 0.2 + t * 0.35)) * 0.62;
	const r2 = ridge(Math.sin(x * 0.95 - y * 0.36 - t * 0.28)) * 0.26;
	const r3 = ridge(Math.sin(x * 2.1 + y * 0.5 + t * 0.2)) * 0.1;
	return r1 + r2 + r3 - 0.42;
}

const smooth = (k: number) => {
	const c = Math.min(1, Math.max(0, k));
	return c * c * (3 - 2 * c);
};

export class Eixample extends CanvasLook {
	private plan = new PlanCache({ avenues: AVENUES, glories: false, plaza: PLAZA, courtyard: 0.58 });
	private flight: Flight;
	/** Width of the drawing's one hairline. Settled per frame, not per block. */
	private hairline = 1;

	constructor(canvas: HTMLCanvasElement, quality: Quality) {
		super(canvas, quality);
		this.flight = new Flight(3.4, 0.16, quality === 'low' ? 5 : 6.4, LANE);
	}

	protected get stillPose() {
		return 7;
	}

	protected layout() {
		this.flight.fit(this.w, this.h);
	}

	/**
	 * How much swell is left in the lines at this depth: 1 open sea, 0 plan.
	 *
	 * The front where it happens drifts slowly back and forth, so the picture is
	 * never twice the same distance from being a plan.
	 */
	private looseness(z: number): number {
		const { near, far } = this.flight;
		const front = near + (far - near) * (0.34 + 0.16 * Math.sin(this.t * 0.11));
		const width = (far - near) * 0.3;
		return smooth((z - front + width) / (width * 2));
	}

	private lift(px: number, py: number, travel: number, amplitude: number): number {
		return swell(px, py, this.t) * amplitude * this.looseness(py - travel);
	}

	/**
	 * One block, outline and courtyard, riding the swell it stands on.
	 *
	 * Both alphas are handed in: they depend on the row's depth and swell alone,
	 * so the whole row shares them and `paint` settles them once.
	 */
	private paintBlock(block: Illa, travel: number, amplitude: number, edge: number, yard: number) {
		const { ctx, flight } = this;
		const { ring } = block;

		ctx.beginPath();
		let sum = 0;
		for (let n = 0; n < ring.length; n++) {
			const [px, py] = ring[n];
			// Every vertex rides its own point of the swell, so a block out at sea
			// is tilted and buckled, not merely raised.
			const rise = this.lift(px, py, travel, amplitude);
			sum += rise;
			const [sx, sy] = flight.project(px, py - travel, rise);
			if (n === 0) ctx.moveTo(sx, sy);
			else ctx.lineTo(sx, sy);
		}
		ctx.closePath();

		const heat = Math.min(1, Math.max(0, sum / ring.length / (amplitude * 0.55)));
		ctx.strokeStyle = heat > 0.55 ? rgba(SKY, edge * (0.6 + heat)) : rgba(TEAL, edge);
		ctx.lineWidth = this.hairline;
		ctx.stroke();

		// The courtyard, once the block has settled enough to have one. An illa is
		// a ring of flats about 25 m deep around a hole, and drawing that hole is
		// most of the difference between this and a chamfered rectangle. It fades
		// out with distance and with swell, so the far field stays weather.
		if (yard > MIN_ALPHA) {
			const inner = block.yard;
			ctx.beginPath();
			for (let n = 0; n < inner.length; n++) {
				const [px, py] = inner[n];
				const [sx, sy] = flight.project(px, py - travel, this.lift(px, py, travel, amplitude));
				if (n === 0) ctx.moveTo(sx, sy);
				else ctx.lineTo(sx, sy);
			}
			ctx.closePath();
			ctx.strokeStyle = rgba(TEAL, yard);
			ctx.lineWidth = 0.6;
			ctx.stroke();
		}

		return heat;
	}

	protected paint() {
		const { ctx, w, h, flight } = this;
		paintGround(ctx, w, h, { warmX: 0.12, warmY: 0.3, coolX: 0.82, coolY: 0.04 });

		const travel = this.t * SPEED;
		const amplitude = AMPLITUDE * flight.relief;
		this.hairline = Math.min(1.2, Math.max(0.4, flight.scale(flight.near) * 0.0045));

		const first = Math.floor(travel + flight.near);
		const last = Math.ceil(travel + flight.far);
		this.plan.pruneBefore(first - 3);

		ctx.lineJoin = 'round';
		const crests: [number, number, number][] = [];

		// Far row first, so a near block always draws over the one behind it.
		for (let j = last; j >= first; j--) {
			const z = j - travel;
			if (z < flight.near * 0.5) continue;
			const depth = Math.min(1, (z - flight.near) / (flight.far - flight.near));
			const loose = this.looseness(z);

			// How hard the row is drawn, decided once for all of it. `born` is what
			// makes a row arrive rather than appear; the curve beside it is the
			// falloff that was always here, now reaching zero instead of a floor.
			const born = smooth((1 - depth) / BIRTH);
			const edge = 0.9 * (1 - depth) ** 0.45 * born * (0.6 + 0.4 * loose);
			if (edge < MIN_ALPHA) continue;
			const yard = edge * (1 - loose) * (1 - depth) ** 0.9 * 0.8;

			const [from, to] = flight.lateral(z);

			for (let i = Math.floor(from); i <= Math.ceil(to); i++) {
				for (const block of this.plan.at(i, j)) {
					const heat = this.paintBlock(block, travel, amplitude, edge, yard);
					if (heat > 0.86 && z < flight.near * 3.5) {
						const [px, py] = block.ring[0];
						const p = flight.project(px, py - travel, this.lift(px, py, travel, amplitude));
						crests.push([p[0], p[1], heat]);
					}
				}
			}
		}

		ctx.globalCompositeOperation = 'lighter';
		for (const [cx, cy, k] of crests) paintGlow(ctx, cx, cy, 26, k > 0.94 ? GOLD : SIGNAL, 0.2 * k);
		ctx.globalCompositeOperation = 'source-over';

		// A tall frame gives the type less room above it, so the night it sits on
		// starts higher: the dateline is teal on a lit ground and needs the dark.
		paintFalloff(ctx, w, h, 0.46 - 0.05 * (flight.tall - 1));
	}
}
