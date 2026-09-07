/**
 * The hero's data landscape.
 *
 * The approved comp shows a rendered 3D surface — dense turquoise contour lines
 * rolling into a horizon, lit from behind by warm amber, with gold points caught
 * on the ridges. This draws that surface for real rather than shipping a picture
 * of one: the same image at any viewport size, at any pixel ratio, and it moves.
 *
 * Everything is 2D canvas on purpose. The scene is a height field sampled on a
 * grid and drawn back-to-front, which needs no depth buffer and no shader
 * pipeline, and costs about a thousandth of the bundle a WebGL renderer would.
 *
 * The one number that matters for performance is `rows`: each row is one stroked
 * polyline, so cost is linear in it. `quality` trades rows for frame budget and
 * is chosen by the caller from screen size, not measured here.
 */

export type Quality = 'high' | 'low' | 'still';

interface Grid {
	rows: number;
	cols: number;
}

const GRIDS: Record<Exclude<Quality, 'still'>, Grid> = {
	high: { rows: 186, cols: 240 },
	low: { rows: 78, cols: 120 }
};

/** Camera. Distances are in the same arbitrary units as the height field. */
const NEAR = 1.18;
const FAR = 11;
const FOCAL = 1.05;
/** How far above the surface the eye sits; sets how much of the field is visible. */
const EYE = 0.6;
/** Fraction of canvas height the horizon sits at. */
const HORIZON = 0.17;
/** Half-width of the field in world units at the near plane. */
const SPAN = 3.4;

/**
 * A crest, not a wave: folding a sine about zero and squaring it turns the
 * smooth trough into a sharp ridge. Summing octaves of these is what gives the
 * comp's landscape its jagged silhouette instead of a rolling dune.
 */
const ridge = (v: number) => {
	const a = 1 - Math.abs(v);
	return a * a;
};

/**
 * Height of the surface at (x, z) and time t.
 *
 * Four ridged octaves supply the relief, a slow envelope decides where the
 * mountains bunch up and where the field lies flat, and a gentle base swell keeps
 * the flat parts from reading as dead. Amplitude falls off toward the horizon so
 * the far field stays calm and the wordmark always has quiet ground to sit on.
 */
function height(x: number, z: number, t: number): number {
	const envelope = 0.5 + 0.5 * ridge(Math.sin(x * 0.26 + z * 0.12 - t * 0.05));
	const r1 = ridge(Math.sin(x * 0.86 + z * 0.34 + t * 0.2)) * 0.46;
	const r2 = ridge(Math.sin(x * 2.05 - z * 0.7 - t * 0.15)) * 0.2;
	const r3 = ridge(Math.sin(x * 4.6 + z * 0.6 + t * 0.1)) * 0.085;
	const r4 = ridge(Math.sin(x * 9.7 + z * 1.1 - t * 0.08)) * 0.036;
	const base = Math.sin(x * 0.42 + z * 0.95 + t * 0.12) * 0.13;
	// The octave sum is strictly positive; centring it keeps the eye level useful.
	return ((r1 + r2 + r3 + r4) * envelope - 0.27 + base) * Math.exp(-z * 0.08);
}

interface Mote {
	/** Position along the field, in the same coordinates as the grid. */
	x: number;
	z: number;
	/** Per-mote phase so they do not pulse in unison. */
	phase: number;
	size: number;
	warm: boolean;
}

export class Terrain {
	private ctx: CanvasRenderingContext2D;
	private raf = 0;
	private t = 0;
	private last = 0;
	private width = 0;
	private height = 0;
	private dpr = 1;
	private motes: Mote[] = [];
	private running = false;

	constructor(
		private canvas: HTMLCanvasElement,
		private quality: Quality
	) {
		const ctx = canvas.getContext('2d', { alpha: false });
		if (!ctx) throw new Error('2D canvas is unavailable');
		this.ctx = ctx;
		this.seedMotes();
	}

	private get grid(): Grid {
		return GRIDS[this.quality === 'still' ? 'high' : this.quality];
	}

	private seedMotes() {
		// A fixed pseudo-random sequence: the composition should be the same for
		// every visitor, not reshuffled on each load.
		let seed = 0x2f6f2b;
		const rand = () => {
			seed = (seed * 1103515245 + 12345) & 0x7fffffff;
			return seed / 0x7fffffff;
		};
		const count = this.quality === 'low' ? 60 : 190;
		const bands = 16;
		this.motes = Array.from({ length: count }, (_, i) => {
			const band = (i % bands) / bands;
			return {
				x: (rand() * 2 - 1) * SPAN * 1.1,
				z: NEAR + (0.06 + band * 0.82) * (FAR - NEAR),
				phase: rand() * Math.PI * 2,
				size: 0.7 + rand() * 2.4,
				warm: rand() > 0.22
			};
		});
	}

	/** Screen position of a world point, or null when it is behind the eye. */
	private project(x: number, z: number, h: number): [number, number, number] | null {
		if (z <= 0.05) return null;
		const s = (FOCAL / z) * this.height;
		return [this.width * 0.5 + x * s, this.height * HORIZON + (EYE - h) * s, s];
	}

	resize() {
		const rect = this.canvas.getBoundingClientRect();
		this.dpr = Math.min(2, window.devicePixelRatio || 1);
		this.width = Math.max(1, Math.round(rect.width));
		this.height = Math.max(1, Math.round(rect.height));
		this.canvas.width = Math.round(this.width * this.dpr);
		this.canvas.height = Math.round(this.height * this.dpr);
		this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
		this.draw();
	}

	/** The warm light the mesh is read against. Painted before every frame. */
	private paintGround() {
		const { ctx, width: w, height: h } = this;
		ctx.fillStyle = '#04070a';
		ctx.fillRect(0, 0, w, h);

		// Low amber sun behind the left ridges, and a colder spill on the right —
		// the two light sources the comp's render has.
		const warm = ctx.createRadialGradient(w * 0.13, h * 0.3, 0, w * 0.13, h * 0.3, h * 1.35);
		warm.addColorStop(0, 'rgba(228, 150, 26, 0.72)');
		warm.addColorStop(0.22, 'rgba(168, 104, 14, 0.42)');
		warm.addColorStop(0.52, 'rgba(88, 52, 8, 0.2)');
		warm.addColorStop(1, 'rgba(0, 0, 0, 0)');
		ctx.fillStyle = warm;
		ctx.fillRect(0, 0, w, h);

		const cool = ctx.createRadialGradient(w * 0.78, h * 0.06, 0, w * 0.78, h * 0.06, h * 1.15);
		cool.addColorStop(0, 'rgba(16, 150, 156, 0.42)');
		cool.addColorStop(0.5, 'rgba(10, 78, 84, 0.16)');
		cool.addColorStop(1, 'rgba(0, 0, 0, 0)');
		ctx.fillStyle = cool;
		ctx.fillRect(0, 0, w, h);
	}

	/** Contour lines, far row first, so nearer ridges occlude the ones behind. */
	private paintMesh() {
		const { ctx } = this;
		const { rows, cols } = this.grid;
		ctx.lineJoin = 'round';
		ctx.lineCap = 'round';

		for (let r = rows - 1; r >= 0; r--) {
			// Rows are spaced quadratically so the near field gets the detail.
			const k = r / (rows - 1);
			const z = NEAR + (FAR - NEAR) * k ** 1.55;
			const depth = 1 - k;

			ctx.beginPath();
			let started = false;
			for (let c = 0; c < cols; c++) {
				const u = c / (cols - 1);
				const x = (u * 2 - 1) * SPAN * (0.85 + z * 0.16);
				const p = this.project(x, z, height(x, z, this.t));
				if (!p) continue;
				if (!started) {
					ctx.moveTo(p[0], p[1]);
					started = true;
				} else ctx.lineTo(p[0], p[1]);
			}
			if (!started) continue;

			// Near lines are brighter, thicker and cooler; distance drains them into
			// the amber haze rather than into gray.
			const a = 0.13 + depth * depth * 0.58;
			const g = 172 + depth * 74;
			const b = 168 + depth * 70;
			ctx.strokeStyle = `rgba(${Math.round(34 + depth * 28)}, ${Math.round(g)}, ${Math.round(b)}, ${a})`;
			ctx.lineWidth = 0.4 + depth * 0.5;
			ctx.stroke();
		}
	}

	/** Gold and cyan points caught on the surface. Additive, so they read as light. */
	private paintMotes() {
		const { ctx } = this;
		ctx.globalCompositeOperation = 'lighter';
		for (const m of this.motes) {
			const h = height(m.x, m.z, this.t);
			const p = this.project(m.x, m.z, h);
			if (!p) continue;
			const [sx, sy, s] = p;
			if (sx < -40 || sx > this.width + 40) continue;
			const pulse = 0.5 + 0.5 * Math.sin(this.t * 0.7 + m.phase);
			const radius = Math.min(3.4, Math.max(0.35, m.size * s * 0.0035));
			const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, radius * 4.5);
			const core = m.warm ? '255, 198, 104' : '150, 240, 240';
			glow.addColorStop(0, `rgba(${core}, ${0.95 * pulse})`);
			glow.addColorStop(0.28, `rgba(${core}, ${0.3 * pulse})`);
			glow.addColorStop(1, `rgba(${core}, 0)`);
			ctx.fillStyle = glow;
			ctx.beginPath();
			ctx.arc(sx, sy, radius * 4.5, 0, Math.PI * 2);
			ctx.fill();
		}
		ctx.globalCompositeOperation = 'source-over';
	}

	/** Sinks the bottom of the frame into black so the stats band below joins it. */
	private paintFalloff() {
		const { ctx, width: w, height: h } = this;
		const fade = ctx.createLinearGradient(0, h * 0.5, 0, h);
		fade.addColorStop(0, 'rgba(4, 7, 10, 0)');
		fade.addColorStop(0.42, 'rgba(4, 8, 10, 0.62)');
		fade.addColorStop(0.72, 'rgba(4, 9, 11, 0.9)');
		fade.addColorStop(1, 'rgba(4, 10, 11, 0.985)');
		ctx.fillStyle = fade;
		ctx.fillRect(0, h * 0.5, w, h * 0.5);
	}

	private draw() {
		this.paintGround();
		this.paintMesh();
		this.paintMotes();
		this.paintFalloff();
	}

	private frame = (now: number) => {
		if (!this.running) return;
		// Advance by real elapsed time so a dropped frame does not slow the drift,
		// clamped so a backgrounded tab does not jump the surface on return.
		const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0;
		this.last = now;
		this.t += dt;
		this.draw();
		this.raf = requestAnimationFrame(this.frame);
	};

	start() {
		if (this.running || this.quality === 'still') return;
		this.running = true;
		this.last = 0;
		this.raf = requestAnimationFrame(this.frame);
	}

	stop() {
		this.running = false;
		cancelAnimationFrame(this.raf);
	}

	destroy() {
		this.stop();
	}
}
