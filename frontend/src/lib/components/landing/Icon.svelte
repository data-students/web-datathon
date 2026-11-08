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
		| 'home'
		| 'menu'
		| 'close'
		| 'shield-check'
		| 'shield-off'
		| 'user'
		| 'users'
		| 'user-plus'
		| 'qr'
		| 'copy'
		| 'check'
		| 'log-out'
		| 'upload'
		| 'file'
		| 'trash'
		| 'shuffle'
		| 'camera'
		| 'alert'
		| 'lock'
		| 'map'
		| 'clock'
		| 'hourglass'
		| 'split';

	let {
		name,
		size = '1em',
		class: klass = ''
	}: { name: Name; size?: string; class?: string } = $props();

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
		globe:
			'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 0c-2.6 2.2-4 5.4-4 9s1.4 6.8 4 9c2.6-2.2 4-5.4 4-9s-1.4-6.8-4-9ZM3.4 9.5h17.2M3.4 14.5h17.2',
		home: 'M4 10.5 12 4l8 6.5V20h-5.5v-6h-5v6H4Z',
		menu: 'M4 7.5h16M4 12h16M4 16.5h16',
		close: 'm6 6 12 12M18 6 6 18',
		'shield-check':
			'M12 3 5 6v5.6c0 4.1 2.9 7.3 7 8.4 4.1-1.1 7-4.3 7-8.4V6l-7-3Zm-2.6 8.9 2 2 3.9-4',
		'shield-off': 'M12 3 5 6v5.6c0 4.1 2.9 7.3 7 8.4 4.1-1.1 7-4.3 7-8.4V6l-7-3Zm-3.4 4.3 7 8.4',
		user: 'M12 11.6a3.8 3.8 0 1 0 0-7.6 3.8 3.8 0 0 0 0 7.6Zm0 0c-3.6 0-6.6 2.4-6.6 5.3V20h13.2v-3.1c0-2.9-3-5.3-6.6-5.3Z',
		users:
			'M9 11a3.4 3.4 0 1 0 0-6.8A3.4 3.4 0 0 0 9 11Zm0 0c-3.2 0-5.8 2-5.8 4.6V19h11.6v-3.4C14.8 13 12.2 11 9 11Zm6.6-6.6a3.4 3.4 0 0 1 0 6.5m1 .6c2.4.6 4.2 2.3 4.2 4.5V19h-4',
		'user-plus':
			'M9.5 11.4a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2Zm0 0c-3.4 0-6.2 2.2-6.2 5V19h12.4v-2.6c0-2.8-2.8-5-6.2-5ZM18 8v6m3-3h-6',
		qr: 'M4 4h5.5v5.5H4Zm10.5 0H20v5.5h-5.5ZM4 14.5h5.5V20H4Zm10.5 0h2v2h-2Zm3.5 0h2v2h-2Zm-3.5 3.5h2V20h-2Zm3.5 0h2V20h-2Z',
		copy: 'M9.5 9.5h10v10h-10Zm5-.5V4.5h-10v10H9',
		check: 'm5 12.5 4.5 4.5L19 7.5',
		'log-out': 'M14.5 17.5V20H4.5V4h10v2.5M10 12h10m0 0-3.5-3.5M20 12l-3.5 3.5',
		upload: 'M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M4.5 17v2.5h15V17',
		file: 'M6.5 3h7.5l4 4v14h-11.5Zm7.5 0v4h4',
		trash: 'M4.5 6.5h15M9.5 6.5V4h5v2.5M6.5 6.5 7.6 20h8.8l1.1-13.5',
		shuffle:
			'M4 6.5h3.2c4 0 4.8 11 8.8 11H20m0 0-3-3m3 3-3 3M4 17.5h3.2c1.6 0 2.6-1.8 3.4-4.1M20 6.5h-4.2c-1.1 0-1.9.9-2.6 2.4M20 6.5l-3-3m3 3-3 3',
		camera:
			'M4 8.6h3.1L8.6 6.5h6.8l1.5 2.1H20v9.9H4V8.6ZM9.4 13.3a2.6 2.6 0 1 0 5.2 0 2.6 2.6 0 1 0-5.2 0',
		alert: 'M12 4.4 3.4 19.3h17.2L12 4.4ZM12 10.2v4.1M12 17.1v.1',
		lock: 'M7.5 10.5V8a4.5 4.5 0 0 1 9 0v2.5M5.5 10.5h13V20h-13ZM12 14.2v2.3',
		map: 'M3.5 6.5 9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5-5.5 2.5ZM9 4v13.5M15 6.5V20',
		clock: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17ZM12 7.5V12l3 2',
		/* Waiting for somebody else's place: the waitlist. */
		hourglass:
			'M6.5 3.5h11M6.5 20.5h11M7.5 3.5c0 4.5 4.5 5.5 4.5 8.5s-4.5 4-4.5 8.5M16.5 3.5c0 4.5-4.5 5.5-4.5 8.5s4.5 4 4.5 8.5',
		/* Votes pulling both ways: the staff mark for a split decision. */
		split: 'M12 4v16M7.5 8 4 12l3.5 4M16.5 8l3.5 4-3.5 4'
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
