<script lang="ts">
	/**
	 * The language control every bar carries: the language being read and a
	 * chevron, one press to switch.
	 *
	 * Each bar used to set it on its own — a mono kicker on the portal, tracked
	 * capitals on the landing — beside links set in neither, so it read as a
	 * label from another page. It is set exactly like the links it sits among.
	 */
	import { locale, LOCALE_NAMES } from '$lib/i18n/index.svelte';
	import Icon from './Icon.svelte';

	let {
		tone = 'night',
		class: klass = 'inline-flex'
	}: { tone?: 'night' | 'paper'; class?: string } = $props();
</script>

<button
	type="button"
	onclick={() => locale.toggle()}
	aria-label={`${locale.t.nav.language}: ${LOCALE_NAMES[locale.current]}`}
	class="min-h-11 items-center gap-1 rounded-full px-3 py-2 text-[0.8125rem] md:min-h-0 transition-colors xl:text-[0.875rem] {tone ===
	'night'
		? 'text-white/70 hover:text-white'
		: 'text-slate hover:text-night'} {klass}"
>
	{LOCALE_NAMES[locale.current]}
	<Icon name="chevron-right" size="0.85rem" />
</button>
