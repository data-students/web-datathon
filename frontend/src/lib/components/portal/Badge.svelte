<script lang="ts">
	/**
	 * The state pill the comps put under every card heading: an outlined capsule
	 * with a drawn icon and a mono label.
	 *
	 * It is the one place a participant reads where they stand, so it never
	 * carries an action and never appears twice on a screen.
	 */
	import Icon from '$lib/components/landing/Icon.svelte';

	type Tone = 'neutral' | 'good' | 'warn';

	let {
		icon,
		tone = 'neutral',
		children
	}: {
		icon: 'shield-check' | 'shield-off' | 'users' | 'user' | 'shuffle';
		tone?: Tone;
		children: import('svelte').Snippet;
	} = $props();

	// The comp draws every badge on white with a hairline. Tone changes the ink
	// and the rule, never the fill: a filled status chip would outshout the
	// heading it sits under.
	const tones: Record<Tone, string> = {
		neutral: 'border-black/15 text-graphite',
		good: 'border-teal-700/35 text-teal-700',
		warn: 'border-black/20 text-slate'
	};
</script>

<span
	class="kicker inline-flex items-center gap-2 rounded-full border bg-white px-3.5 py-2 leading-none {tones[
		tone
	]}"
>
	<Icon name={icon} size="1.05rem" />
	{@render children()}
</span>
