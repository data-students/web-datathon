/**
 * The loop every hero renderer shares.
 *
 * The hero art is one full-bleed 2D canvas, sized to its own box, redrawn on a
 * clamped real-time delta and stopped whenever it is off screen. Only the
 * painting differs between looks, so only `paint` is abstract: a look declares
 * what a frame is and inherits the rest — device pixel ratio, resize, the
 * motion-preference still frame, and a loop that does not lurch when the tab
 * comes back from the background.
 */

export type Quality = 'high' | 'low' | 'still';

/** What `HeroCanvas` needs from a look, and all it needs. */
export interface Renderer {
	resize(): void;
	start(): void;
	stop(): void;
	destroy(): void;
}

export abstract class CanvasLook implements Renderer {
	protected ctx: CanvasRenderingContext2D;
	/** CSS pixels, not backing-store pixels: everything is drawn in these. */
	protected w = 0;
	protected h = 0;
	protected dpr = 1;
	/** Seconds since the look started, or a fixed pose when motion is off. */
	protected t = 0;
	/** Seconds since the previous frame, already clamped. */
	protected delta = 0;

	private raf = 0;
	private last = 0;
	private running = false;

	constructor(
		protected canvas: HTMLCanvasElement,
		protected quality: Quality
	) {
		const ctx = canvas.getContext('2d', { alpha: false });
		if (!ctx) throw new Error('2D canvas is unavailable');
		this.ctx = ctx;
		this.t = quality === 'still' ? this.stillPose : 0;
	}

	/**
	 * Where a still frame is taken from. A look whose composition is empty at
	 * t = 0 — anything that fills up, sweeps or accumulates — overrides this so
	 * the reduced-motion visitor gets the same picture, just not moving.
	 */
	protected get stillPose(): number {
		return 6;
	}

	/** One frame at the current `t`. */
	protected abstract paint(): void;

	/** Recompute anything derived from canvas size. Called before every repaint. */
	protected layout(): void {}

	resize() {
		const rect = this.canvas.getBoundingClientRect();
		this.dpr = Math.min(2, window.devicePixelRatio || 1);
		this.w = Math.max(1, Math.round(rect.width));
		this.h = Math.max(1, Math.round(rect.height));
		this.canvas.width = Math.round(this.w * this.dpr);
		this.canvas.height = Math.round(this.h * this.dpr);
		this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
		this.layout();
		this.paint();
	}

	private frame = (now: number) => {
		if (!this.running) return;
		// Advance by elapsed time so a dropped frame does not slow the drift,
		// clamped so a backgrounded tab does not jump the scene on return.
		const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0;
		this.last = now;
		this.delta = dt;
		this.t += dt;
		this.paint();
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
