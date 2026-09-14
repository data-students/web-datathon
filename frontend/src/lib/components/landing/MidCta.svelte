<script lang="ts">
	/**
	 * The second ask, placed where the reader has the facts but not yet an account.
	 * Checking your status needs an account, so that button exists only while
	 * registration is open.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { REGISTRATION_OPEN } from '$lib/config/site';
	import { isLoggedIn } from '$lib/stores/auth';
	import Pill from './Pill.svelte';
	import RegisterCta from './RegisterCta.svelte';

	const t = $derived(locale.t);
</script>

<section class="shell pt-[var(--rhythm)] pb-4 text-center">
	<p class="kicker text-slate">{t.midCta.kicker}</p>
	<h2
		class="text-cooling mx-auto mt-7 text-[clamp(1.75rem,4.7vw,4.3rem)] leading-[1.05] font-normal tracking-[-0.035em] text-balance"
	>
		{t.midCta.title}
	</h2>
	<div class="mt-9 flex flex-wrap justify-center gap-3">
		<RegisterCta variant="outline" label={t.midCta.primary} />
		{#if REGISTRATION_OPEN}
			<Pill variant="dark" href={$isLoggedIn ? '/dashboard' : '/login'}>{t.midCta.secondary}</Pill>
		{/if}
	</div>
</section>
