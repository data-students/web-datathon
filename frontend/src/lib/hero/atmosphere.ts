/**
 * The light the hero is read against, shared by every look.
 *
 * The approved comp lights its scene twice: a low amber sun behind the left of
 * the frame and a colder teal spill high on the right. That pairing is what
 * makes the hero read as a place rather than as a pattern on black, so it
 * belongs to the surface, not to any one renderer — a look changes the subject,
 * never the light.
 */

export const NIGHT = '#040a0b';

/** The landing palette, as canvas strings. Values match `app.css`. */
export const TEAL = '12, 188, 194';
export const TEAL_DEEP = '33, 145, 140';
export const SKY = '177, 222, 242';
export const SIGNAL = '0, 192, 232';
export const AMBER = '228, 150, 26';
export const GOLD = '255, 198, 104';

export const rgba = (channels: string, alpha: number) => `rgba(${channels}, ${alpha})`;

export interface GroundLight {
	/** Sun position, in fractions of the canvas box. */
	warmX?: number;
	warmY?: number;
	warmStrength?: number;
	coolX?: number;
	coolY?: number;
	coolStrength?: number;
}

/** Night, then the two lights. Painted before anything else in the frame. */
export function paintGround(
	ctx: CanvasRenderingContext2D,
	w: number,
	h: number,
	light: GroundLight = {}
) {
	const {
		warmX = 0.13,
		warmY = 0.3,
		warmStrength = 1,
		coolX = 0.78,
		coolY = 0.06,
		coolStrength = 1
	} = light;

	ctx.fillStyle = '#04070a';
	ctx.fillRect(0, 0, w, h);

	const warm = ctx.createRadialGradient(w * warmX, h * warmY, 0, w * warmX, h * warmY, h * 1.35);
	warm.addColorStop(0, rgba(AMBER, 0.72 * warmStrength));
	warm.addColorStop(0.22, rgba('168, 104, 14', 0.42 * warmStrength));
	warm.addColorStop(0.52, rgba('88, 52, 8', 0.2 * warmStrength));
	warm.addColorStop(1, 'rgba(0, 0, 0, 0)');
	ctx.fillStyle = warm;
	ctx.fillRect(0, 0, w, h);

	const cool = ctx.createRadialGradient(w * coolX, h * coolY, 0, w * coolX, h * coolY, h * 1.15);
	cool.addColorStop(0, rgba('16, 150, 156', 0.42 * coolStrength));
	cool.addColorStop(0.5, rgba('10, 78, 84', 0.16 * coolStrength));
	cool.addColorStop(1, 'rgba(0, 0, 0, 0)');
	ctx.fillStyle = cool;
	ctx.fillRect(0, 0, w, h);
}

/**
 * Sinks the bottom of the frame into black. The wordmark and the figures below
 * it sit on this, so it is what keeps type legible over any subject; `from` is
 * how far down the fade starts.
 */
export function paintFalloff(ctx: CanvasRenderingContext2D, w: number, h: number, from = 0.5) {
	const top = h * from;
	const fade = ctx.createLinearGradient(0, top, 0, h);
	fade.addColorStop(0, 'rgba(4, 7, 10, 0)');
	fade.addColorStop(0.42, 'rgba(4, 8, 10, 0.62)');
	fade.addColorStop(0.72, 'rgba(4, 9, 11, 0.9)');
	fade.addColorStop(1, 'rgba(4, 10, 11, 0.985)');
	ctx.fillStyle = fade;
	ctx.fillRect(0, top, w, h - top);
}

/** A soft point of light. Additive, so several of them read as one glow. */
export function paintGlow(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	radius: number,
	channels: string,
	alpha: number
) {
	const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
	glow.addColorStop(0, rgba(channels, alpha));
	glow.addColorStop(0.3, rgba(channels, alpha * 0.32));
	glow.addColorStop(1, rgba(channels, 0));
	ctx.fillStyle = glow;
	ctx.beginPath();
	ctx.arc(x, y, radius, 0, Math.PI * 2);
	ctx.fill();
}

/** Deterministic noise, so the composition is identical for every visitor. */
export function rng(seed: number): () => number {
	let s = seed >>> 0;
	return () => {
		s = (s + 0x6d2b79f5) >>> 0;
		let x = Math.imul(s ^ (s >>> 15), 1 | s);
		x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
		return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
	};
}
