<script lang="ts">
	/**
	 * The site's icon set, drawn here rather than pulled from a library.
	 *
	 * One stroke weight (1.6 at a 24 box), one cap and join style, one grid — the
	 * comp's icons are all of that family, and mixing a library in would show.
	 * Sized in `em` so an icon always matches the type it sits beside.
	 */
	type Name =
		| 'arrow-right'
		| 'arrow-up-right'
		| 'download'
		| 'search'
		| 'chevron-down'
		| 'chevron-right'
		| 'mail'
		| 'pin'
		| 'play'
		| 'globe'
		| 'menu'
		| 'close';

	let { name, size = '1em', class: klass = '' }: { name: Name; size?: string; class?: string } =
		$props();

	const paths: Record<Name, string> = {
		'arrow-right': 'M4 12h15m0 0-5.5-5.5M19 12l-5.5 5.5',
		'arrow-up-right': 'M7 17 17 7m0 0h-8m8 0v8',
		download: 'M12 3v11m0 0 4.5-4.5M12 14 7.5 9.5M4.5 17.5v2h15v-2',
		search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm4.9 11.4L20 20',
		'chevron-down': 'm6 9.5 6 6 6-6',
		'chevron-right': 'm9.5 5 7 7-7 7',
		mail: 'M3.5 6.5h17v11h-17zm0 .5 8.5 6 8.5-6',
		pin: 'M12 21s6.5-5.7 6.5-10.5a6.5 6.5 0 1 0-13 0C5.5 15.3 12 21 12 21Zm0-8.2a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8Z',
		play: 'M8 5.5 19 12 8 18.5z',
		globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 0c-2.6 2.2-4 5.4-4 9s1.4 6.8 4 9c2.6-2.2 4-5.4 4-9s-1.4-6.8-4-9ZM3.4 9.5h17.2M3.4 14.5h17.2',
		menu: 'M4 7.5h16M4 12h16M4 16.5h16',
		close: 'm6 6 12 12M18 6 6 18'
	};
</script>

<svg
	class={klass}
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="1.6"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
	focusable="false"
>
	<path d={paths[name]} />
</svg>
