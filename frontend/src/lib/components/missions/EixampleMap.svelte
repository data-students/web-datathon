<script lang="ts">
	/**
	 * The missions drawn as the Eixample from the Datathon logo.
	 *
	 * Rewritten from activities_datathon's EixampleMissions.svelte for this
	 * site's paper cards: ink lines on white, state carried by the site's own
	 * state colours. The drawing reaches one mission past the last whose time has
	 * come (lib/missions onMap), the same for everybody; on load it is painted
	 * still, and only what the clock reaches while the page is open draws itself
	 * in.
	 *
	 * The map is an enhancement, not the only way in: every tile is a focusable
	 * button with its state in words, and the page lists the same missions as
	 * plain buttons below it.
	 */
	import { untrack } from 'svelte';
	import { locale } from '$lib/i18n/index.svelte';
	import { onMap, status, type MissionId, type MissionState } from '$lib/missions/missions';
	import { block, bounds, frontier, layout, type Pt } from '$lib/missions/geometry';
	import MissionIcon from './MissionIcon.svelte';
	import StateMark from './StateMark.svelte';

	let {
		missions,
		done,
		now,
		selectedId = null,
		onselect
	}: {
		missions: readonly MissionState[];
		done: ReadonlySet<string>;
		now: Date;
		selectedId?: MissionId | null;
		onselect: (id: MissionId) => void;
	} = $props();

	const t = $derived(locale.t);
	const m = $derived(t.portal.missions);

	const geo = $derived(layout(missions));
	const box = $derived(bounds(geo.elements));
	const viewBox = $derived(box.join(' '));
	const statusOf = $derived(new Map(missions.map((x) => [x.id, status(x, done, now)])));
	const missionAt = $derived(new Map(missions.map((x) => [geo.assign.get(x.id)!.id, x])));
	const shown = $derived(onMap(missions, done, now));
	const reach = $derived(
		frontier(missions, geo.assign, (x) => shown.has(x.id), geo.elements.length)
	);

	// Only what appears after the first paint animates: arriving at the page
	// should show where you are, not replay the whole weekend.
	let previous = untrack(() => reach);
	let start = $state(Infinity);
	$effect.pre(() => {
		const current = reach;
		if (current > previous) start = previous + 1;
		previous = current;
	});

	// The state mark sits on the tile's upper-right corner, clear of its label.
	const corner = (pts: Pt[]): Pt => pts.reduce((a, p) => (p[0] - p[1] > a[0] - a[1] ? p : a));
	const MARK = 9;

	const centroid = (pts: Pt[]): Pt => [
		pts.reduce((a, p) => a + p[0], 0) / pts.length,
		pts.reduce((a, p) => a + p[1], 0) / pts.length
	];

	// The tiles drawn so far, by where their labels go: in % of the drawing, so
	// the labels sit on the SVG at a fixed type size whatever it is scaled to.
	const tiles = $derived(
		missions.flatMap((mission) => {
			const e = geo.assign.get(mission.id)!;
			if (e.i > reach) return [];
			const [cx, cy] = centroid(e.parts![0]);
			const [x, y, w, h] = box;
			return [
				{
					mission,
					cx,
					cy,
					row: e.row,
					i: e.i,
					left: ((cx - x) / w) * 100,
					top: ((cy - y) / h) * 100,
					// Under the icon, from 640 px up.
					below: ((cy + 4.5 - y) / h) * 100
				}
			];
		})
	);

	/*
	 * A tap on the drawing goes to the nearest tile. On a 360 px phone the top
	 * rows are ~25 px tall and ~26 px apart, so no tile can have a 44 px target
	 * of its own; this way the whole map is target, and every tile gets the area
	 * closer to it than to any other. Touch only: a mouse points precisely, and
	 * a click on blank paper should do nothing. The list below is the full-size
	 * way in, and the keyboard reaches each tile as before.
	 */
	let touch = false;
	function nearest(event: MouseEvent) {
		if (!touch || (event.target as Element).closest('.mission')) return;
		const svg = event.currentTarget as SVGSVGElement;
		const at = new DOMPoint(event.clientX, event.clientY).matrixTransform(
			svg.getScreenCTM()!.inverse()
		);
		let best: MissionId | null = null;
		let distance = 30;
		for (const t of tiles) {
			const d = Math.hypot(t.cx - at.x, t.cy - at.y);
			if (d < distance) [best, distance] = [t.mission.id, d];
		}
		if (best) onselect(best);
	}

	function choose(event: KeyboardEvent, id: MissionId) {
		if (event.key !== 'Enter' && event.key !== ' ') return;
		event.preventDefault();
		onselect(id);
	}

	const legend = ['done', 'open', 'scheduled', 'inactive'] as const;
</script>

<div class="map select-none">
	<ul class="flex flex-wrap gap-x-4 gap-y-2 text-[0.8125rem] text-slate" aria-hidden="true">
		{#each legend as key (key)}
			<li class="flex items-center gap-1.5">
				<StateMark state={key} size="0.875rem" />
				{m.status[key]}
			</li>
		{/each}
	</ul>

	<!-- Below 640 px the drawing runs to the card's edges (its padding is
	     1.25rem there): every unit of width is tile size. -->
	<div class="relative mt-4 max-sm:-mx-5">
		<!-- Touch only: tiles take keys and clicks themselves; see nearest(). -->
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
		<svg
			{viewBox}
			class="block h-auto w-full overflow-visible"
			role="group"
			aria-label={m.map}
			onpointerdown={(event) => (touch = event.pointerType !== 'mouse')}
			onclick={nearest}
		>
			{#each geo.elements as e (e.id)}
				{#if e.i <= reach}
					{@const mission = missionAt.get(e.id)}
					{@const enter = e.i >= start}
					{#if mission && e.parts}
						{@const s = statusOf.get(mission.id) ?? 'scheduled'}
						{@const b = block(e.parts[0])}
						{@const [cx, cy] = centroid(e.parts[0])}
						{@const [mx, my] = corner(b.top)}
						{@const name = m.items[mission.id].name}
						<g
							class="el mission {s}"
							class:enter
							class:selected={selectedId === mission.id}
							style={enter ? `--i:${e.i - start}` : null}
							role="button"
							tabindex="0"
							aria-label={m.tileLabel(mission.code, name, m.status[s])}
							aria-pressed={selectedId === mission.id}
							onclick={() => onselect(mission.id)}
							onkeydown={(event) => choose(event, mission.id)}
						>
							<title>{mission.code} · {name}</title>
							<!-- An invisible margin round the tile: a thumb on a phone needs
						     more than the 20-odd pixels the drawing gives it. -->
							<polygon class="hit" points={b.top.map((p) => p.join(',')).join(' ')} />
							<polygon class="face" points={b.top.map((p) => p.join(',')).join(' ')} />
							<path class="draw" d={b.d} pathLength="1" />
							{#each b.dots as [x, y], k (k)}
								<circle class="dot" cx={x} cy={y} r="1.5" />
							{/each}
							<!-- The icon only has room from 640 px up; the name is the HTML
						     label laid over the drawing below. -->
							<g class="content icon" transform="translate({cx - 5} {cy - 11})">
								<MissionIcon symbol={mission.symbol} size={10} />
							</g>
							{#if s !== 'open'}
								<g class="content" transform="translate({mx - MARK / 2} {my - MARK / 2})">
									<StateMark state={s} size={MARK} />
								</g>
							{/if}
						</g>
					{:else if e.type === 'casella' || e.type === 'altre'}
						<g
							class="el"
							class:enter
							style={enter ? `--i:${e.i - start}` : null}
							aria-hidden="true"
						>
							{#each (e.parts ?? []).map( (p) => block( p, { flat: e.flat, skip: (k) => k === e.skip } ) ) as part, k (k)}
								<path class="draw" d={part.d} pathLength="1" />
								{#each part.dots as [x, y], j (j)}
									<circle class="dot" cx={x} cy={y} r="1.5" />
								{/each}
							{/each}
						</g>
					{:else if e.type === 'sagrada-familia'}
						<g
							class="el"
							class:enter
							style={enter ? `--i:${e.i - start}` : null}
							aria-hidden="true"
						>
							{#each e.towers ?? [] as tower, j (j)}
								<g class="tower" style="--j:{j}">
									{#each tower.shapes as d, k (k)}
										<path class="solid" {d} />
									{/each}
									{#each tower.lines as [a, z], k (k)}
										<line x1={a[0]} y1={a[1]} x2={z[0]} y2={z[1]} />
									{/each}
									{#each tower.rings as [rcx, rcy, rx, ry], k (k)}
										<ellipse cx={rcx} cy={rcy} {rx} {ry} />
									{/each}
									{#each tower.dots as [dx, dy], k (k)}
										<circle cx={dx} cy={dy} r="1.2" />
									{/each}
									{#each tower.pins as [dx, dy], k (k)}
										<circle cx={dx} cy={dy} r="0.8" />
									{/each}
								</g>
							{/each}
						</g>
					{:else}
						<!-- The Diagonal: the wall of the upper piece, drawn on its own. -->
						<g
							class="el"
							class:enter
							style={enter ? `--i:${e.i - start}` : null}
							aria-hidden="true"
						>
							<path class="draw" d={e.d} pathLength="1" />
							{#each e.dots ?? [] as [x, y], k (k)}
								<circle class="dot" cx={x} cy={y} r="1.5" />
							{/each}
						</g>
					{/if}
				{:else}
					<!-- Not reached yet: the outline of the route still ahead, faint and
				     dashed, so the card reads as a map in progress rather than a
				     drawing with a hole in it. No code or icon: what is ahead stays a
				     surprise until the clock reaches it and it draws itself in. -->
					<g class="ghost" aria-hidden="true">
						{#if e.type === 'sagrada-familia'}
							{#each e.towers ?? [] as tower, j (j)}
								{#each tower.shapes as d, k (`${j}-${k}`)}
									<path {d} />
								{/each}
							{/each}
						{:else if e.d}
							<path d={e.d} />
						{:else}
							{#each e.parts ?? [] as part, k (k)}
								<path d={block(part, { flat: true }).d} />
							{/each}
						{/if}
					</g>
				{/if}
			{/each}
		</svg>

		<!-- Names, not codes: the tile's accessible name already says both. -->
		<div aria-hidden="true">
			{#each tiles as t (t.mission.id)}
				{@const s = statusOf.get(t.mission.id) ?? 'scheduled'}
				<span
					class="label {s}"
					class:first={t.row === 0}
					class:selected={selectedId === t.mission.id}
					class:enter={t.i >= start}
					style="left: {t.left}%; --top: {t.top}%; --below: {t.below}%; --i: {Math.max(
						0,
						t.i - start
					)}"
				>
					{m.items[t.mission.id].short}
				</span>
			{/each}
		</div>
	</div>
</div>

<style>
	/* Ink on paper; a state shows as the colour of its tile and its mark. */
	.map {
		--ink: var(--color-graphite);
		--step: 80ms;
	}

	path,
	line,
	ellipse {
		fill: none;
		stroke: var(--ink);
		stroke-width: 1;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	circle {
		fill: var(--ink);
	}
	/* The temple's silhouettes are paper-filled: a tower in front of a block
	   hides it, instead of the two drawings crossing. */
	.solid {
		fill: white;
	}
	/* It covers the edge of tile 01: taps go through it to the tile. */
	.tower {
		pointer-events: none;
	}

	.mission {
		cursor: pointer;
		outline: none;
		color: var(--ink);
	}
	.hit {
		fill: transparent;
		stroke: transparent;
		stroke-width: 0;
		pointer-events: all;
	}
	/* Touch only: the margin grows the target, not the drawing. 4 units a
	   side; the closest mission tiles (I6 and I7) are 5 apart, so at most a
	   sliver is shared, and there the later tile takes the tap. */
	@media (pointer: coarse) {
		.hit {
			stroke-width: 8;
		}
	}

	.ghost path {
		stroke: var(--color-slate-soft);
		stroke-width: 0.8;
		stroke-dasharray: 2 2.5;
	}
	/* Not done is unfilled: the label on it stays at full contrast. */
	.face {
		fill: white;
		stroke: none;
	}
	@media (max-width: 639.98px) {
		.icon {
			display: none;
		}
	}

	/* The tile names, at a type size of their own rather than the drawing's. */
	.label {
		position: absolute;
		top: var(--top);
		translate: -50% -50%;
		font-family: var(--font-display);
		font-size: 0.6875rem;
		/* 600, not 500: at 11 px the thinner strokes of the green on its tint
		   measured 3.8:1 in pixels, though the colours are 5.1:1. */
		font-weight: 600;
		line-height: 1;
		white-space: nowrap;
		pointer-events: none;
		/* graphite/75, not slate: slate is 3.4:1 on the hover and selection blue. */
		color: color-mix(in srgb, var(--color-graphite) 75%, white);
		/* A halo in the tile's own colour, as maps do: where a tower of the
		   Sagrada Família crosses a name (Check-in, at 360 px), the name wins. */
		--halo: white;
		-webkit-text-stroke: 3px var(--halo);
		paint-order: stroke fill;
	}
	/* The back row is the narrowest: Check-in has to fit ~44 px. It was
	   0.65625rem (10.5px), under the project's 11px floor; at 0.6875rem
	   "Check-in" measures ~50px with ~50px clear to the next tile, so it still
	   fits without crowding GitHub's label. */
	.label.first {
		font-size: 0.6875rem;
	}
	@media (min-width: 640px) {
		.label,
		.label.first {
			top: var(--below);
			font-size: 0.75rem;
		}
	}
	.label.open {
		color: var(--color-graphite);
	}
	.label.done {
		color: var(--color-success);
		--halo: color-mix(in srgb, var(--color-success) 14%, white);
	}
	.label.inactive {
		color: var(--color-danger);
	}
	.label.selected {
		color: var(--color-night);
		--halo: var(--color-sky-300);
	}

	.mission.done {
		color: var(--color-success);
	}
	/* A done tile is filled, not only recoloured: green and teal are close
	   hues, and the fill is what tells "done" from "open" without colour. */
	.mission.done .face {
		fill: color-mix(in srgb, var(--color-success) 14%, white);
	}
	.mission.done path {
		stroke: var(--color-success);
	}
	.mission.done circle {
		fill: var(--color-success);
	}
	.mission.open {
		color: var(--color-teal-700);
	}
	.mission.open path {
		stroke: var(--color-teal-700);
		stroke-width: 1.4;
	}
	.mission.open circle {
		fill: var(--color-teal-700);
	}
	.mission.inactive {
		color: var(--color-danger);
	}
	.mission.inactive path {
		stroke: var(--color-danger);
	}
	.mission.inactive circle {
		fill: var(--color-danger);
	}

	/* Hover and selection change colour; nothing fades. */
	.mission:hover .face,
	.mission.selected .face {
		fill: var(--color-sky-300);
	}
	.mission.selected path {
		stroke: var(--color-night);
		stroke-width: 1.8;
		stroke-dasharray: none;
	}
	.mission.selected circle {
		fill: var(--color-night);
	}

	/* Keyboard focus is the site's own ring colour, and thicker than any
	   state, so it reads as "here" on every tile, the selected one included.
	   Night on graphite was a change nobody could see. */
	.mission:focus-visible .face {
		fill: var(--color-sky-300);
	}
	.mission:focus-visible path {
		stroke: var(--color-teal-700);
		stroke-width: 2.6;
		stroke-dasharray: none;
	}
	.mission:focus-visible circle {
		fill: var(--color-teal-700);
	}

	/* ---------------- Appearance ---------------- */
	.enter .draw {
		stroke-dasharray: 1;
		animation: draw 0.32s ease-out both;
		animation-delay: calc(var(--i, 0) * var(--step));
	}
	.enter .dot,
	.enter .content,
	.enter .face,
	.label.enter {
		animation: appear 0.24s ease-out both;
		animation-delay: calc(var(--i) * var(--step) + 0.2s);
	}
	.enter .tower {
		transform-box: fill-box;
		transform-origin: 50% 100%;
		animation: grow 0.32s ease-out both;
		animation-delay: calc((var(--i) + var(--j) * 0.5) * var(--step));
	}

	@keyframes draw {
		from {
			stroke-dashoffset: 1;
			opacity: 0;
		}
		20% {
			opacity: 1;
		}
		to {
			stroke-dashoffset: 0;
			opacity: 1;
		}
	}
	@keyframes appear {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}
	@keyframes grow {
		from {
			transform: scaleY(0);
			opacity: 0;
		}
		to {
			transform: scaleY(1);
			opacity: 1;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.enter .draw,
		.enter .dot,
		.enter .content,
		.enter .face,
		.label.enter,
		.enter .tower {
			animation: none;
			opacity: 1;
		}
		.enter .draw {
			stroke-dashoffset: 0;
		}
		/* Only the towers: .content carries the SVG transform that places it. */
		.enter .tower {
			transform: none;
		}
	}
</style>
