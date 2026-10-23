<script lang="ts">
	/**
	 * Whether a teammate has a place, as one small mark: a tick, a clock or a
	 * cross. The shape carries the meaning and the colour repeats it, so it
	 * reads without colour; the label is spoken and shown on hover.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import type { MemberState } from '$lib/participation';
	import Icon from '$lib/components/landing/Icon.svelte';

	let { state, size = 'md' }: { state: MemberState; size?: 'sm' | 'md' } = $props();

	const marks = {
		verified: { icon: 'check', tone: 'bg-teal-700 text-white' },
		pending: { icon: 'clock', tone: 'bg-paper-sunk text-slate' },
		rejected: { icon: 'close', tone: 'bg-danger text-white' }
	} as const;

	const label = $derived(locale.t.portal.team.mine.states[state]);
</script>

<span
	role="img"
	aria-label={label}
	title={label}
	class="inline-grid shrink-0 place-items-center rounded-full {marks[state].tone} {size === 'sm'
		? 'size-[1.125rem]'
		: 'size-5'}"
>
	<Icon name={marks[state].icon} size={size === 'sm' ? '0.7rem' : '0.8rem'} />
</span>
