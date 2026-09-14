<script lang="ts">
	/**
	 * Mounts the hero art and keeps it cheap.
	 *
	 * Three things decide what actually runs: the visitor's motion preference (one
	 * still frame, no loop), the viewport width (a phone gets the cheaper grid),
	 * and whether the hero is on screen at all — scrolling past it stops the loop,
	 * so the rest of the page never competes with a canvas nobody can see.
	 */
	import { onMount } from 'svelte';
	import { Eixample } from '$lib/hero/eixample';
	import type { Quality } from '$lib/hero/canvas';

	let { label }: { label: string } = $props();

	let canvas: HTMLCanvasElement;

	onMount(() => {
		const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
		const pick = (): Quality =>
			reduced.matches ? 'still' : window.innerWidth < 768 ? 'low' : 'high';

		let art = new Eixample(canvas, pick());
		art.resize();
		art.start();

		// A quality change means a different renderer, not a different setting.
		const rebuild = () => {
			art.destroy();
			art = new Eixample(canvas, pick());
			art.resize();
			if (visible) art.start();
		};

		let visible = true;
		const io = new IntersectionObserver(
			([entry]) => {
				visible = entry.isIntersecting;
				visible ? art.start() : art.stop();
			},
			{ threshold: 0 }
		);
		io.observe(canvas);

		let quality = pick();
		const ro = new ResizeObserver(() => {
			const next = pick();
			if (next !== quality) {
				quality = next;
				rebuild();
			} else art.resize();
		});
		ro.observe(canvas);

		reduced.addEventListener('change', () => {
			quality = pick();
			rebuild();
		});

		return () => {
			io.disconnect();
			ro.disconnect();
			art.destroy();
		};
	});
</script>

<div class="absolute inset-0" role="img" aria-label={label}>
	<canvas bind:this={canvas} class="h-full w-full" aria-hidden="true"></canvas>
</div>
