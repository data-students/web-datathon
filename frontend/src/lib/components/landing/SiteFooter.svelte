<script lang="ts">
	/**
	 * The footer dissolves the page into the brand: white at the seam, deep teal at
	 * the bottom, with the wordmark set as wide as the viewport and fading into it.
	 *
	 * The wordmark is real text, not an image — it has to survive both languages
	 * and every viewport width, and a heading a screen reader can read is worth
	 * more than a perfectly kerned picture of one.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { SOCIAL, AED_URL, REGISTRATION_OPEN, landingSection } from '$lib/config/site';
	import { isLoggedIn } from '$lib/stores/auth';

	const t = $derived(locale.t);

	/**
	 * The portal column names four screens that all sit behind a login. Pointing a
	 * signed-out visitor straight at them lands on a guard that bounces them to
	 * the sign-in page, so the link says where it actually goes.
	 */
	const portal = (href: string) => ($isLoggedIn ? href : '/login');

	/** While registration is closed those screens do not exist, so neither does the column. */
	const portalColumn = $derived(
		REGISTRATION_OPEN
			? [
					{
						title: t.footer.columns.nav,
						links: [
							{ label: t.footer.nav.profile, href: portal('/profile') },
							{ label: t.footer.nav.team, href: portal('/teams') },
							{ label: t.footer.nav.challenges, href: portal('/challenges') },
							{ label: t.footer.nav.qr, href: portal('/qr') }
						]
					}
				]
			: []
	);

	const columns = $derived([
		...portalColumn,
		{
			title: t.footer.columns.about,
			links: [
				{ label: t.footer.about.aboutUs, href: landingSection('about') },
				{ label: t.footer.about.volunteers, href: landingSection('volunteers') },
				{ label: t.footer.about.contribute, href: landingSection('contribute') },
				{ label: t.footer.about.aed, href: AED_URL, external: true }
			]
		},
		{
			title: t.footer.columns.privacy,
			links: [
				{ label: t.footer.privacy.privacy, href: '/privacitat' },
				{ label: t.footer.privacy.terms, href: '/condicions' },
				{ label: t.footer.privacy.legal, href: '/avis-legal' }
			]
		}
	]);
</script>

<footer class="on-night relative overflow-hidden text-white">
	<div
		class="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#ffffff_0px,#e4f7f8_28px,#9adae1_78px,#4bb0bc_128px,#218491_180px)]"
	></div>

	<div class="shell pt-[clamp(12rem,17vw,15rem)]">
		<div
			class="grid gap-10 sm:grid-cols-2 {columns.length === 3
				? 'lg:grid-cols-[1.5fr_repeat(3,1fr)]'
				: 'lg:grid-cols-[1.5fr_repeat(2,1fr)]'}"
		>
			<div>
				<h2 class="kicker text-white/85">{t.footer.follow}</h2>
				<ul class="mt-6 flex gap-3">
					{#each SOCIAL as network (network.key)}
						<li>
							<a
								href={network.href}
								target="_blank"
								rel="noreferrer"
								class="grid size-9 place-items-center rounded-md border border-white/45 transition-colors duration-200 hover:border-white hover:bg-white/15"
								aria-label={t.footer.social[network.key]}
							>
								<img src={network.icon} alt="" aria-hidden="true" class="size-[1.05rem]" />
							</a>
						</li>
					{/each}
				</ul>
			</div>

			{#each columns as column (column.title)}
				<nav aria-label={column.title}>
					<h2 class="kicker text-white/85">{column.title}</h2>
					<ul class="mt-6 flex flex-col gap-2.5">
						{#each column.links as link (link.label)}
							<li>
								<a
									href={link.href}
									target={link.external ? '_blank' : undefined}
									rel={link.external ? 'noreferrer' : undefined}
									class="text-[0.9375rem] text-white/85 underline decoration-transparent transition-colors hover:text-white hover:decoration-white/60"
								>
									{link.label}
								</a>
							</li>
						{/each}
					</ul>
				</nav>
			{/each}
		</div>
	</div>

	<!-- Set to the full width of the frame and clipped at the baseline, as in the comp. -->
	<p
		class="mt-[clamp(3rem,7vw,6rem)] -mb-[0.14em] select-none px-[clamp(0.75rem,3vw,3.5rem)] text-center text-[15.4vw] leading-[0.82] font-semibold tracking-[-0.045em] whitespace-nowrap"
		style="background:linear-gradient(180deg,#ffffff 34%,rgba(255,255,255,0.14) 100%);-webkit-background-clip:text;background-clip:text;color:transparent"
	>
		Datathon FME
	</p>
</footer>
