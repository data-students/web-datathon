<script lang="ts">
	/**
	 * The public landing page.
	 *
	 * Section order and composition follow the approved comp
	 * (templates/LANDING_PAGE.png). Every string comes from `$lib/i18n`, every
	 * fact from `$lib/config/site`, so this file is only the assembly.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { ANCHORS, AED_URL, SITE_URL } from '$lib/config/site';
	import {
		contactIntent,
		type ContactAudience
	} from '$lib/components/landing/contactIntent.svelte';

	import SiteNav from '$lib/components/landing/SiteNav.svelte';
	import Hero from '$lib/components/landing/Hero.svelte';
	import Statement from '$lib/components/landing/Statement.svelte';
	import SponsorWall from '$lib/components/landing/SponsorWall.svelte';
	import FactSheet from '$lib/components/landing/FactSheet.svelte';
	import RecapVideo from '$lib/components/landing/RecapVideo.svelte';
	import FeatureRow from '$lib/components/landing/FeatureRow.svelte';
	import SchedulePanel from '$lib/components/landing/SchedulePanel.svelte';
	import MidCta from '$lib/components/landing/MidCta.svelte';
	import Faq from '$lib/components/landing/Faq.svelte';
	import Contact from '$lib/components/landing/Contact.svelte';
	import SiteFooter from '$lib/components/landing/SiteFooter.svelte';
	import Pill from '$lib/components/landing/Pill.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	import organitzadors from '$lib/assets/photos/organitzadors-aula.jpg';
	import patrocinadors from '$lib/assets/photos/patrocinadors-escenari.jpg';
	import voluntaris from '$lib/assets/photos/voluntaris-ajudant.jpg';
	import MissionsText from '$lib/components/missions/MissionsText.svelte';

	const t = $derived(locale.t);
	const s = $derived(t.sections);

	const plateClass = 'aspect-[662/758] w-full rounded-card object-cover';

	function reach(audience: ContactAudience) {
		contactIntent.audience = audience;
	}
</script>

<svelte:head>
	<title>{t.meta.title}</title>
	<meta name="description" content={t.meta.description} />

	<!-- Most visitors arrive from a link shared on Instagram, LinkedIn or WhatsApp,
	     and those previews read these tags from the prerendered HTML. The card
	     image is static/og.jpg; crawlers need its address absolute. -->
	{#if SITE_URL}
		<link rel="canonical" href="{SITE_URL}/" />
		<meta property="og:url" content="{SITE_URL}/" />
	{/if}
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="Datathon FME" />
	<meta property="og:locale" content={locale.current === 'ca' ? 'ca_ES' : 'en_GB'} />
	<meta property="og:title" content={t.meta.title} />
	<meta property="og:description" content={t.meta.description} />
	<meta property="og:image" content="{SITE_URL}/og.jpg" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content={t.meta.imageAlt} />
	<meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<a
	href="#main"
	class="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[60] focus:rounded-full focus:bg-white focus:px-5 focus:py-3 focus:text-[0.9375rem] focus:font-medium focus:text-night focus:shadow-lg"
>
	{t.meta.skip}
</a>

<SiteNav />

<main id="main">
	<Hero />
	<Statement />
	<SponsorWall />
	<FactSheet />
	<RecapVideo />

	<FeatureRow id={ANCHORS.schedule} n={s.schedule.n} title={s.schedule.title}>
		{#snippet body()}<p><MissionsText text={s.schedule.body} /></p>{/snippet}
		{#snippet action()}
			<Pill variant="outline" href={s.schedule.file} download={s.schedule.file.slice(1)}>
				{s.schedule.cta}
				<Icon name="download" size="0.95rem" />
			</Pill>
		{/snippet}
		{#snippet plate()}<SchedulePanel />{/snippet}
	</FeatureRow>

	<FeatureRow id={ANCHORS.about} n={s.about.n} title={s.about.title} reverse>
		{#snippet body()}
			<p>
				{s.about.bodyBefore}<a
					href={AED_URL}
					target="_blank"
					rel="noreferrer"
					class="text-teal-700 underline decoration-teal-700/40 transition-colors hover:decoration-teal-700"
					>{s.about.bodyLink}</a
				>{s.about.bodyAfter}
			</p>
		{/snippet}
		{#snippet action()}
			<Pill variant="outline" href="#{ANCHORS.contact}" onclick={() => reach('general')}>
				{s.about.cta}
				<Icon name="arrow-right" size="0.95rem" />
			</Pill>
		{/snippet}
		{#snippet plate()}
			<img
				src={organitzadors}
				alt={s.about.imageAlt}
				loading="lazy"
				decoding="async"
				class={plateClass}
			/>
		{/snippet}
	</FeatureRow>

	<FeatureRow id={ANCHORS.contribute} n={s.contribute.n} title={s.contribute.title}>
		{#snippet body()}<p>{s.contribute.body}</p>{/snippet}
		{#snippet action()}
			<Pill variant="outline" href="#{ANCHORS.contact}" onclick={() => reach('sponsors')}>
				{s.contribute.cta}
				<Icon name="arrow-right" size="0.95rem" />
			</Pill>
		{/snippet}
		{#snippet plate()}
			<img
				src={patrocinadors}
				alt={s.contribute.imageAlt}
				loading="lazy"
				decoding="async"
				class={plateClass}
			/>
		{/snippet}
	</FeatureRow>

	<FeatureRow id={ANCHORS.volunteers} n={s.volunteer.n} title={s.volunteer.title} reverse>
		{#snippet body()}<p>{s.volunteer.body}</p>{/snippet}
		{#snippet action()}
			<Pill variant="outline" href="#{ANCHORS.contact}" onclick={() => reach('volunteer')}>
				{s.volunteer.cta}
				<Icon name="arrow-right" size="0.95rem" />
			</Pill>
		{/snippet}
		{#snippet plate()}
			<img
				src={voluntaris}
				alt={s.volunteer.imageAlt}
				loading="lazy"
				decoding="async"
				class={plateClass}
			/>
		{/snippet}
	</FeatureRow>

	<MidCta />
	<Faq />
	<Contact />
</main>

<SiteFooter />
