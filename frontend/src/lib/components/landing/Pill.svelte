<script lang="ts">
	/**
	 * The comp has exactly four button treatments and no others. Keeping them here
	 * means a new section cannot quietly invent a fifth.
	 */
	import type { Snippet } from 'svelte';

	type Variant = 'light' | 'dark' | 'outline' | 'outline-light';

	let {
		variant = 'outline',
		href,
		type = 'button',
		disabled = false,
		size = 'md',
		class: klass = '',
		children,
		...rest
	}: {
		variant?: Variant;
		href?: string;
		type?: 'button' | 'submit';
		disabled?: boolean;
		size?: 'sm' | 'md';
		class?: string;
		children: Snippet;
		[key: string]: unknown;
	} = $props();

	const base =
		'inline-flex items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap ' +
		'transition-[background-color,color,border-color,transform] duration-200 ease-out ' +
		'active:translate-y-px disabled:pointer-events-none disabled:opacity-45';

	const sizes = {
		// 36px is a pointer size; on a phone the same pill takes a thumb.
		sm: 'h-9 max-md:h-11 px-4 text-[0.8125rem]',
		md: 'h-11 px-6 text-[0.9375rem]'
	};

	const variants: Record<Variant, string> = {
		light: 'bg-white text-night hover:bg-teal-300',
		dark: 'bg-[#3a3d3e] text-white hover:bg-[#4c5051]',
		outline: 'border border-black/85 text-night hover:bg-night hover:text-white',
		'outline-light': 'border border-white/45 text-white hover:bg-white hover:text-night'
	};

	const cls = $derived(`${base} ${sizes[size]} ${variants[variant]} ${klass}`);
</script>

{#if href}
	<a {href} class={cls} aria-disabled={disabled || undefined} {...rest}>{@render children()}</a>
{:else}
	<button {type} {disabled} class={cls} {...rest}>{@render children()}</button>
{/if}
