<script lang="ts">
	/**
	 * The participant area's navigation, in both of its forms.
	 *
	 * Desktop is the comp's slim bar: wordmark, the account routes, the language
	 * control. Below `md` it collapses to a wordmark and a menu button, and the
	 * menu is the comp's full-screen sheet of grouped translucent cards.
	 *
	 * `tone` is the ground it sits on, not a theme: `night` over the dashboard's
	 * terrain, `teal` over the wash every inner page opens with.
	 *
	 * The comp also draws a search field in this bar. There is nothing to search,
	 * so it is not here.
	 */
	import { page } from '$app/state';
	import { locale, LOCALES } from '$lib/i18n/index.svelte';
	import { participantNav, type NavItem } from '$lib/config/navigation';
	import { isVerified } from '$lib/stores/auth';
	import { logout } from '$lib/utils/pocketbase';
	import Icon from '$lib/components/landing/Icon.svelte';

	let { tone = 'teal', name = '' }: { tone?: 'night' | 'teal'; name?: string } = $props();

	let open = $state(false);

	const t = $derived(locale.t);
	const items = $derived(
		participantNav.filter((item) => item.requires !== 'verified' || $isVerified)
	);
	const current = (item: NavItem) => page.url.pathname === item.href;

	const groups = $derived([
		{ key: 'profile' as const, title: t.portal.nav.groups.profile },
		{ key: 'account' as const, title: t.portal.nav.groups.account }
	]);

	// The sheet is a page-level surface: locking the body stops the content
	// behind it scrolling under the fingers.
	$effect(() => {
		if (!open) return;
		const previous = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => {
			document.body.style.overflow = previous;
		};
	});

	$effect(() => {
		// Any navigation closes it, including the browser's own back button.
		page.url.pathname;
		open = false;
	});
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && (open = false)} />

<div class="shell relative z-30 pt-5" class:on-night={tone === 'night'}>
	<nav
		aria-label={t.portal.nav.landmark}
		class="flex items-center gap-5 rounded-full py-2.5 pr-2.5 pl-5 backdrop-blur-md
			{tone === 'night' ? 'bg-night/55 text-white' : 'bg-white/25 text-white'}"
	>
		<a
			href="/dashboard"
			class="text-[1.0625rem] font-semibold tracking-[-0.02em] whitespace-nowrap"
		>
			Datathon
		</a>

		<ul class="hidden items-center gap-1 md:flex">
			{#each items as item (item.href)}
				<li>
					<a
						href={item.href}
						aria-current={current(item) ? 'page' : undefined}
						class="rounded-full px-3 py-1.5 text-[0.8125rem] text-white/70 transition-colors duration-200 hover:text-white aria-[current=page]:text-white aria-[current=page]:underline aria-[current=page]:decoration-white/60 aria-[current=page]:underline-offset-[0.35em]"
					>
						{t.portal.nav[item.label]}
					</a>
				</li>
			{/each}
		</ul>

		<div class="ml-auto flex items-center gap-2">
			<button
				type="button"
				onclick={() => locale.toggle()}
				class="kicker hidden items-center gap-1.5 rounded-full px-3 py-2 text-white/75 transition-colors hover:text-white md:inline-flex"
			>
				{locale.currentLabel}
				<Icon name="chevron-right" size="0.85rem" />
			</button>

			<a
				href="/profile"
				class="hidden h-9 items-center rounded-full bg-white px-4 text-[0.8125rem] font-medium text-night transition-colors duration-200 hover:bg-teal-300 md:inline-flex"
			>
				{name || t.portal.nav.profile}
			</a>

			<button
				type="button"
				onclick={() => (open = true)}
				aria-label={t.portal.nav.openMenu}
				aria-expanded={open}
				class="grid size-9 place-items-center rounded-full text-white transition-colors hover:bg-white/15 md:hidden"
			>
				<Icon name="menu" size="1.35rem" />
			</button>
		</div>
	</nav>
</div>

{#if open}
	<!-- The comp's sheet: the page stays visible and blurred behind it. -->
	<div class="on-night fixed inset-0 z-50 overflow-y-auto bg-night/70 backdrop-blur-xl md:hidden">
		<div class="shell flex min-h-full flex-col gap-4 py-5 text-white">
			<div class="flex items-center justify-between">
				<span class="text-[1.0625rem] font-semibold tracking-[-0.02em]">Datathon</span>
				<button
					type="button"
					onclick={() => (open = false)}
					aria-label={t.portal.nav.closeMenu}
					class="grid size-9 place-items-center rounded-full transition-colors hover:bg-white/15"
				>
					<Icon name="close" size="1.35rem" />
				</button>
			</div>

			{#each groups as group (group.key)}
				{@const groupItems = items.filter((item) => item.group === group.key)}
				{#if groupItems.length || group.key === 'profile'}
					<div class="rounded-tile bg-white/12 p-5">
						<h2 class="kicker text-white/65">{group.title}</h2>

						{#if group.key === 'profile' && name}
							<p class="mt-4 flex items-center gap-3 text-[0.95rem]">
								<span
									class="grid size-8 place-items-center rounded-full bg-white/20 text-[0.8125rem] font-medium"
									aria-hidden="true"
								>
									{name.slice(0, 1).toUpperCase()}
								</span>
								{name}
							</p>
						{/if}

						<ul class="mt-4 flex flex-col gap-3.5">
							{#each groupItems as item (item.href)}
								<li>
									<a
										href={item.href}
										aria-current={current(item) ? 'page' : undefined}
										class="flex items-center gap-3 text-[0.95rem] text-white/85 aria-[current=page]:text-white aria-[current=page]:underline aria-[current=page]:underline-offset-[0.3em]"
									>
										<Icon name={item.icon} size="1.1rem" />
										{t.portal.nav[item.label]}
									</a>
								</li>
							{/each}
						</ul>
					</div>
				{/if}
			{/each}

			<fieldset class="rounded-tile bg-white/12 p-5">
				<legend class="kicker text-white/65">{t.portal.nav.groups.language}</legend>
				<div class="mt-4 flex flex-col gap-3.5">
					{#each LOCALES as code (code)}
						<label class="flex items-center gap-3 text-[0.95rem] text-white/85">
							<input
								type="radio"
								name="portal-locale"
								value={code}
								checked={locale.current === code}
								onchange={() => locale.set(code)}
								class="size-4 accent-teal-500"
							/>
							{code === 'ca' ? 'Català' : 'English'}
						</label>
					{/each}
				</div>
			</fieldset>

			<div class="rounded-tile bg-white/12 p-5">
				<h2 class="kicker text-white/65">{t.portal.nav.groups.settings}</h2>
				<button
					type="button"
					onclick={() => logout()}
					class="mt-4 flex items-center gap-3 text-[0.95rem] text-white/85 hover:text-white"
				>
					<Icon name="log-out" size="1.1rem" />
					{t.portal.nav.logout}
				</button>
			</div>
		</div>
	</div>
{/if}
