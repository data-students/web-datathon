<script lang="ts">
	/**
	 * The venue, drawn once: the OpenStreetMap crop of the Campus Sud block with
	 * the FME pinned at its centre. Shipped as a file so no page loads a
	 * third-party script or leaks a visitor to a map provider.
	 *
	 * It fills whatever positioned box it is put in and zooms on that box's
	 * `group` hover, so the landing's tile and the portal's card are the same
	 * map rather than two drawings of it. The credit lives here because the
	 * licence requires it wherever the crop appears.
	 */
	import mapImage from '$lib/assets/photos/fme-map.png';
	import Icon from './Icon.svelte';

	let { alt }: { alt: string } = $props();
</script>

<img
	src={mapImage}
	{alt}
	loading="lazy"
	decoding="async"
	class="absolute inset-0 size-full object-cover transition-transform duration-700 ease-out-expo group-hover:scale-105"
/>
<span
	class="absolute top-1/2 left-1/2 block size-[1.6rem] -translate-x-1/2 -translate-y-full"
	aria-hidden="true"
>
	<span class="block size-full text-[#2f7bf6]"><Icon name="pin" size="1.6rem" /></span>
</span>
<span
	class="pointer-events-none absolute right-1.5 bottom-1 text-[0.5rem] tracking-wide text-white/45"
	>© OpenStreetMap</span
>
