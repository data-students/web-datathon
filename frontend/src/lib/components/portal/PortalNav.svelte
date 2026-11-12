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
	import { locale, LOCALES, LOCALE_NAMES } from '$lib/i18n/index.svelte';
	import { canSee, isLocked, participantNav, type NavItem } from '$lib/config/navigation';
	import { isVerified, user } from '$lib/stores/auth';
	import { logout } from '$lib/utils/pocketbase';
	import Icon from '$lib/components/landing/Icon.svelte';
	import LocaleSwitch from '$lib/components/landing/LocaleSwitch.svelte';

	let { tone = 'teal', name = '' }: { tone?: 'night' | 'teal'; name?: string } = $props();

	let open = $state(false);
	let menuButton = $state<HTMLButtonElement | null>(null);
	let closeButton = $state<HTMLButtonElement | null>(null);

	// The sheet covers the page, so focus has to enter it and come back: left
	// behind, a screen reader goes on reading what is underneath.
	$effect(() => {
		if (!open) return;
		closeButton?.focus();
		return () => menuButton?.focus();
	});

	/**
	 * The account menu behind the name chip.
	 *
	 * Signing out used to live in exactly two places, and neither was reachable
	 * from every screen: the sidebar `PortalShell` draws, which the first-run
	 * wizard deliberately drops, and the mobile sheet, which is `md:hidden`. A
	 * participant filling in the registration form on a laptop had no way out of
	 * their own account. It belongs to the nav, which every portal screen has.
	 *
	 * The chip used to be a second link to /profile, which is already an item in
	 * this same bar; the menu takes that duplicate's place rather than adding a
	 * control.
	 */
	let accountOpen = $state(false);
	let chip = $state<HTMLButtonElement | null>(null);
	let menu = $state<HTMLElement | null>(null);

	function closeAccount(returnFocus = false) {
		if (!accountOpen) return;
		accountOpen = false;
		if (returnFocus) chip?.focus();
	}

	// A menu that only closes by choosing something is a trap. Pointer anywhere
	// else, Escape, or leaving the bar entirely all dismiss it.
	$effect(() => {
		if (!accountOpen) return;
		const onPointer = (event: PointerEvent) => {
			const target = event.target as Node | null;
			if (target && (chip?.contains(target) || menu?.contains(target))) return;
			closeAccount();
		};
		document.addEventListener('pointerdown', onPointer, true);
		return () => document.removeEventListener('pointerdown', onPointer, true);
	});

	const t = $derived(locale.t);
	const items = $derived(
		participantNav.filter((item) => canSee(item, { isVerified: $isVerified }))
	);
	const current = (item: NavItem) => page.url.pathname === item.href;
	const locked = (item: NavItem) => isLocked(item, { isVerified: $isVerified });
	// The lock is drawn, and drawings are hidden from screen readers, so the
	// accessible name has to say it in words.
	const accessibleName = (item: NavItem) =>
		locked(item) ? t.portal.nav.locked(t.portal.nav[item.label]) : undefined;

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
		// Any navigation closes them, including the browser's own back button.
		page.url.pathname;
		open = false;
		accountOpen = false;
	});
</script>

<svelte:window
	onkeydown={(e) => {
		if (e.key !== 'Escape') return;
		open = false;
		closeAccount(true);
	}}
/>

<div class="shell relative z-30 pt-4 sm:pt-6" class:on-night={tone === 'night'}>
	<nav
		aria-label={t.portal.nav.landmark}
		class="flex h-14 items-center gap-2 rounded-full px-3 pr-2 backdrop-blur-xl sm:h-[4.375rem] sm:gap-4 sm:px-6 sm:pr-3
			{tone === 'night' ? 'bg-night/55 text-white' : 'bg-white/25 text-white'}"
	>
		<!-- Out to the landing, not round to the dashboard: the dashboard has its
		     own entry in the bar, and a wordmark that goes nowhere new is a dead
		     control on every screen it appears on. -->
		<a
			href="/"
			class="mr-1 inline-flex min-h-11 shrink-0 items-center rounded-full px-1 text-[0.9375rem] font-semibold tracking-[-0.02em] whitespace-nowrap sm:mr-4 sm:text-lg xl:text-xl"
		>
			Datathon FME
		</a>

		<ul class="hidden items-center gap-1 md:flex">
			{#each items as item (item.href)}
				<li>
					<a
						href={item.href}
						aria-current={current(item) ? 'page' : undefined}
						aria-label={accessibleName(item)}
						class="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[0.8125rem] whitespace-nowrap text-white/70 transition-colors duration-200 hover:text-white aria-[current=page]:text-white aria-[current=page]:underline aria-[current=page]:decoration-white/60 aria-[current=page]:underline-offset-[0.35em] xl:text-[0.875rem]"
					>
						{t.portal.nav[item.label]}
						{#if locked(item)}<Icon name="lock" size="0.9em" />{/if}
					</a>
				</li>
			{/each}
		</ul>

		<!-- min-w-0 down this branch lets the name chip give way when the bar is
		     full (five items at tablet width), instead of pushing out of the bar. -->
		<div class="ml-auto flex min-w-0 items-center gap-2">
			<LocaleSwitch class="mr-1 hidden md:inline-flex" />

			<div class="relative hidden min-w-0 md:flex">
				<button
					bind:this={chip}
					type="button"
					onclick={() => (accountOpen = !accountOpen)}
					aria-haspopup="menu"
					aria-expanded={accountOpen}
					class="flex h-9 max-w-[14rem] min-w-0 items-center gap-2 rounded-full bg-white pr-3 pl-4 text-[0.8125rem] font-medium text-night transition-colors duration-200 hover:bg-teal-300"
				>
					<span class="min-w-0 truncate">{name || t.portal.nav.profile}</span>
					<Icon
						name="chevron-down"
						size="0.85rem"
						class="transition-transform duration-200 {accountOpen ? 'rotate-180' : ''}"
					/>
				</button>

				{#if accountOpen}
					<div
						bind:this={menu}
						role="menu"
						aria-label={t.portal.nav.accountMenu}
						class="rounded-tile absolute top-full right-0 z-40 mt-2 w-60 overflow-hidden p-1 shadow-[0_2px_4px_rgba(4,10,11,0.06),0_16px_36px_-18px_rgba(4,10,11,0.45)]
							{tone === 'night'
							? 'border border-white/12 bg-night-raised'
							: 'border border-black/[0.06] bg-white'}"
					>
						<!-- Which account this is. Nothing else on the portal answers
						     that, and it is the question a sign-out control raises. -->
						<p class="px-3 pt-2.5 pb-3">
							<span
								class="block truncate text-[0.875rem] font-medium {tone === 'night'
									? 'text-white'
									: 'text-graphite'}"
							>
								{name || t.portal.nav.profile}
							</span>
							{#if $user?.email}
								<span
									class="mt-0.5 block truncate text-[0.8125rem] {tone === 'night'
										? 'text-white/55'
										: 'text-slate'}"
								>
									{$user.email}
								</span>
							{/if}
						</p>

						<div class={tone === 'night' ? 'border-t border-white/12' : 'border-t border-black/8'}>
							<button
								type="button"
								role="menuitem"
								onclick={() => {
									closeAccount();
									logout();
								}}
								class="mt-1 flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-left text-[0.875rem] transition-colors {tone ===
								'night'
									? 'text-white/85 hover:bg-white/10 hover:text-white'
									: 'text-graphite/85 hover:bg-paper-sunk hover:text-graphite'}"
							>
								<Icon name="log-out" size="1rem" />
								{t.portal.nav.logout}
							</button>
						</div>
					</div>
				{/if}
			</div>

			<button
				bind:this={menuButton}
				type="button"
				onclick={() => (open = true)}
				aria-label={t.portal.nav.openMenu}
				aria-expanded={open}
				class="grid size-11 place-items-center rounded-full text-white transition-colors hover:bg-white/15 md:hidden"
			>
				<Icon name="menu" size="1.35rem" />
			</button>
		</div>
	</nav>
</div>

{#if open}
	<!-- The comp's sheet: the page stays visible and blurred behind it. -->
	<div
		role="dialog"
		aria-modal="true"
		aria-label={t.portal.nav.landmark}
		class="on-night fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-night/70 backdrop-blur-xl md:hidden"
	>
		<div class="shell flex min-h-full flex-col gap-4 py-5 text-white">
			<div class="flex items-center justify-between">
				<a
					href="/"
					class="inline-flex min-h-11 items-center text-[1.0625rem] font-semibold tracking-[-0.02em]"
					>Datathon FME</a
				>
				<button
					bind:this={closeButton}
					type="button"
					onclick={() => (open = false)}
					aria-label={t.portal.nav.closeMenu}
					class="grid size-11 place-items-center rounded-full transition-colors hover:bg-white/15"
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
									class="grid size-8 shrink-0 place-items-center rounded-full bg-white/20 text-[0.8125rem] font-medium"
									aria-hidden="true"
								>
									{name.slice(0, 1).toUpperCase()}
								</span>
								{name}
							</p>
						{/if}

						<ul class="mt-2 flex flex-col">
							{#each groupItems as item (item.href)}
								<li>
									<a
										href={item.href}
										aria-current={current(item) ? 'page' : undefined}
										aria-label={accessibleName(item)}
										onclick={() => (open = false)}
										class="flex min-h-11 items-center gap-3 text-[0.95rem] text-white/85 aria-[current=page]:text-white aria-[current=page]:underline aria-[current=page]:underline-offset-[0.3em]"
									>
										<Icon name={locked(item) ? 'lock' : item.icon} size="1.1rem" />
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
				<div class="mt-2 flex flex-col">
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
							{LOCALE_NAMES[code]}
						</label>
					{/each}
				</div>
			</fieldset>

			<div class="rounded-tile bg-white/12 p-5">
				<h2 class="kicker text-white/65">{t.portal.nav.groups.settings}</h2>
				<button
					type="button"
					onclick={() => logout()}
					class="mt-2 flex min-h-11 w-full items-center gap-3 text-[0.95rem] text-white/85 hover:text-white"
				>
					<Icon name="log-out" size="1.1rem" />
					{t.portal.nav.logout}
				</button>
			</div>
		</div>
	</div>
{/if}
