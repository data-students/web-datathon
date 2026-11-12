<script lang="ts">
	/**
	 * A long closed list, searched by typing.
	 *
	 * The portal uses a native `<select>` for every short list and should keep
	 * doing so. This exists for the one list nobody scrolls: two hundred and
	 * fifty countries, where the only usable interaction is to type the first
	 * few letters of your own.
	 *
	 * It binds the option's **value** while showing its **label**, which is what
	 * lets the country field satisfy `^[A-Z]{2}$` without ever asking anybody to
	 * know their country's code.
	 */
	import Icon from '$lib/components/landing/Icon.svelte';

	export interface Option {
		value: string;
		label: string;
		/** `label`, case- and accent-folded, so filtering does not refold it. */
		search: string;
	}

	let {
		id,
		// No fallback, deliberately. The form renders before its values are
		// seeded, so this arrives undefined on the first pass, and a $bindable
		// with a default refuses that outright (svelte.dev/e/props_invalid_value).
		value = $bindable(),
		options,
		placeholder = '',
		empty,
		invalid = false,
		required = false,
		describedBy
	}: {
		id: string;
		value: string | undefined;
		options: Option[];
		placeholder?: string;
		/** Shown when nothing matches what was typed. */
		empty: string;
		invalid?: boolean;
		required?: boolean;
		describedBy?: string;
	} = $props();

	const listId = $derived(`${id}-listbox`);

	let open = $state(false);
	let query = $state('');
	let active = $state(0);
	let input = $state<HTMLInputElement | null>(null);
	let list = $state<HTMLElement | null>(null);

	/**
	 * The list opens downward, which on a phone is where the keyboard is: the
	 * options were drawn behind it. Bounded by what is actually visible, and when
	 * too little is left the field moves up to make room.
	 */
	const LIST_MAX = 256;
	const LIST_MIN = 160;
	let listHeight = $state(LIST_MAX);

	const room = () => {
		const view = window.visualViewport;
		return view && input
			? view.offsetTop + view.height - input.getBoundingClientRect().bottom - 12
			: LIST_MAX;
	};
	const fitList = () => (listHeight = Math.min(LIST_MAX, Math.max(room(), 96)));

	$effect(() => {
		if (!open) return;
		const view = window.visualViewport;
		// Only a resize moves the field. Doing so on scroll as well would fight
		// the finger of anybody scrolling the page with the list open.
		const onResize = () => {
			if (room() < LIST_MIN) input?.scrollIntoView({ block: 'start' });
			fitList();
		};
		onResize();
		view?.addEventListener('resize', onResize);
		view?.addEventListener('scroll', fitList);
		return () => {
			view?.removeEventListener('resize', onResize);
			view?.removeEventListener('scroll', fitList);
		};
	});

	const selected = $derived(options.find((option) => option.value === value) ?? null);

	/**
	 * Closed, the box reads back the choice; open, it holds whatever is being
	 * typed. Keeping one input for both is what makes the control feel like a
	 * field rather than a search engine bolted to one.
	 */
	const shown = $derived(open ? query : (selected?.label ?? ''));

	const fold = (text: string) =>
		text
			.normalize('NFD')
			.replace(/\p{Diacritic}/gu, '')
			.toLowerCase()
			.trim();

	const matches = $derived.by(() => {
		const needle = fold(query);
		if (!needle) return options;
		// Anything starting with what was typed comes first: someone typing "in"
		// wants India before Finland.
		const starts: Option[] = [];
		const rest: Option[] = [];
		for (const option of options) {
			const at = option.search.indexOf(needle);
			if (at === 0) starts.push(option);
			else if (at > 0) rest.push(option);
		}
		return [...starts, ...rest];
	});

	const activeId = $derived(
		open && matches[active] ? `${id}-option-${matches[active].value}` : undefined
	);

	function show() {
		if (open) return;
		query = '';
		active = Math.max(
			0,
			matches.findIndex((option) => option.value === value)
		);
		open = true;
	}

	function choose(option: Option) {
		value = option.value;
		open = false;
		query = '';
	}

	/** Leaving without choosing keeps the previous answer rather than half of one. */
	function dismiss() {
		open = false;
		query = '';
	}

	function move(by: number) {
		if (!open) {
			show();
			return;
		}
		if (!matches.length) return;
		active = (active + by + matches.length) % matches.length;
		scrollActiveIntoView();
	}

	async function scrollActiveIntoView() {
		await Promise.resolve();
		list?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
	}

	function onKeydown(event: KeyboardEvent) {
		if (event.key === 'ArrowDown') {
			event.preventDefault();
			move(1);
		} else if (event.key === 'ArrowUp') {
			event.preventDefault();
			move(-1);
		} else if (event.key === 'Enter') {
			if (!open) return;
			event.preventDefault();
			const option = matches[active];
			if (option) choose(option);
		} else if (event.key === 'Escape') {
			if (!open) return;
			event.preventDefault();
			dismiss();
		} else if (event.key === 'Tab') {
			dismiss();
		}
	}

	function onInput(event: Event) {
		query = (event.currentTarget as HTMLInputElement).value;
		open = true;
		active = 0;
	}
</script>

<!-- The blur has to survive a click on an option, so the dismissal lives on the
     wrapper's focusout and checks where the focus actually went. -->
<div
	class="relative max-w-md"
	onfocusout={(event) => {
		const next = event.relatedTarget;
		if (!(next instanceof Node) || !event.currentTarget.contains(next)) dismiss();
	}}
>
	<input
		{id}
		bind:this={input}
		type="text"
		role="combobox"
		autocomplete="off"
		spellcheck="false"
		value={shown}
		{placeholder}
		aria-expanded={open}
		aria-controls={listId}
		aria-autocomplete="list"
		aria-activedescendant={activeId}
		aria-invalid={invalid ? 'true' : undefined}
		aria-required={required ? true : undefined}
		aria-describedby={describedBy}
		oninput={onInput}
		onkeydown={onKeydown}
		onmousedown={show}
		class="input w-full pr-10"
	/>

	<button
		type="button"
		tabindex="-1"
		aria-hidden="true"
		onmousedown={(event) => {
			event.preventDefault();
			open ? dismiss() : show();
			input?.focus();
		}}
		class="absolute inset-y-0 right-0 grid w-10 place-items-center text-slate"
	>
		<Icon name="chevron-down" size="1rem" />
	</button>

	{#if open}
		<ul
			id={listId}
			role="listbox"
			bind:this={list}
			style:max-height="{listHeight}px"
			class="rounded-tile absolute z-20 mt-1 w-full overflow-y-auto border border-black/10 bg-white py-1 shadow-[0_12px_32px_-12px_rgba(4,10,11,0.28)]"
		>
			{#each matches as option, index (option.value)}
				<li
					id="{id}-option-{option.value}"
					role="option"
					aria-selected={option.value === value}
					data-active={index === active}
					onmousedown={(event) => {
						event.preventDefault();
						choose(option);
					}}
					onmouseenter={() => (active = index)}
					class="flex min-h-11 cursor-pointer items-center px-4 py-2 text-[0.9375rem] text-graphite data-[active=true]:bg-paper-sunk"
				>
					{option.label}
				</li>
			{:else}
				<li class="px-4 py-2 text-[0.9375rem] text-slate">{empty}</li>
			{/each}
		</ul>
	{/if}
</div>
