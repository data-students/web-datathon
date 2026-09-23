<script lang="ts">
	/**
	 * The language control every bar carries: both languages, the one being
	 * read lit.
	 *
	 * It used to be one word and a chevron — "ENGLISH ›" — set as a mono kicker
	 * on the portal and as tracked capitals on the landing, beside links set in
	 * neither. The chevron read as "go somewhere", and the word named the
	 * language already on screen, so the control said the opposite of what
	 * pressing it did. Showing both answers "what is this in" and "what else
	 * is there" at once, and it is set exactly like the links it sits among.
	 */
	import { locale, LOCALES, LOCALE_NAMES } from '$lib/i18n/index.svelte';
	import Icon from './Icon.svelte';

	let {
		tone = 'night',
		class: klass = 'inline-flex'
	}: { tone?: 'night' | 'paper'; class?: string } = $props();

	const night = $derived(tone === 'night');
</script>

<div
	role="group"
	aria-label={locale.t.nav.language}
	class="items-center gap-0.5 text-[0.8125rem] xl:text-[0.875rem] {night
		? 'text-white/45'
		: 'text-slate/70'} {klass}"
>
	<Icon name="globe" size="1rem" class="mr-1" />
	{#each LOCALES as code, index (code)}
		{#if index}<span aria-hidden="true">·</span>{/if}
		<button
			type="button"
			lang={code}
			title={LOCALE_NAMES[code]}
			aria-label={LOCALE_NAMES[code]}
			aria-pressed={locale.current === code}
			onclick={() => locale.set(code)}
			class="rounded-full px-1.5 py-2 uppercase transition-colors {night
				? 'hover:text-white aria-pressed:text-white'
				: 'hover:text-night aria-pressed:text-night'}"
		>
			{code}
		</button>
	{/each}
</div>
