<script lang="ts">
	/**
	 * Contact.
	 *
	 * This app has no server routes (`ssr = false`, PocketBase is the only
	 * backend), so there is nowhere to POST a contact form. Rather than draw a
	 * button that silently does nothing, submitting composes a real mail to the
	 * address the visitor picked, with the fields already written into it. The
	 * addresses beside the form are the same ones, so nobody is forced through it.
	 *
	 * A `mailto:` link opens nothing on a machine with no mail app set up, which
	 * is most people who read their mail in a browser, and the page cannot tell
	 * whether it worked. So every valid submit also shows the same draft three
	 * other ways: composed in Gmail, composed in Outlook, or copied.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { EMAILS, VENUE, ANCHORS } from '$lib/config/site';
	import { contactIntent, type ContactAudience } from './contactIntent.svelte';
	import Icon from './Icon.svelte';

	const t = $derived(locale.t);
	const f = $derived(t.contact.form);

	type Audience = ContactAudience;

	const audiences: { value: Audience; to: string }[] = [
		{ value: 'general', to: EMAILS.general },
		{ value: 'sponsors', to: EMAILS.sponsors },
		{ value: 'registrations', to: EMAILS.registrations },
		{ value: 'volunteer', to: EMAILS.general }
	];

	let audience = $state<Audience | ''>('');

	// A "get in touch" button elsewhere on the page picks the inbox for the visitor.
	$effect(() => {
		if (contactIntent.audience) audience = contactIntent.audience;
	});
	let name = $state('');
	let email = $state('');
	let phone = $state('');
	let message = $state('');
	let submitted = $state(false);
	/** A valid submit has happened, so the other ways to send are on offer. */
	let offered = $state(false);
	let copied = $state(false);

	const emailValid = $derived(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()));
	const errors = $derived({
		audience: submitted && !audience,
		name: submitted && !name.trim(),
		email: submitted && !emailValid
	});

	const channels = $derived([
		{
			icon: 'mail' as const,
			label: t.contact.channels.general,
			value: EMAILS.general,
			href: `mailto:${EMAILS.general}`
		},
		{
			icon: 'mail' as const,
			label: t.contact.channels.sponsors,
			value: EMAILS.sponsors,
			href: `mailto:${EMAILS.sponsors}`
		},
		{
			icon: 'mail' as const,
			label: t.contact.channels.registrations,
			value: EMAILS.registrations,
			href: `mailto:${EMAILS.registrations}`
		},
		{
			icon: 'pin' as const,
			label: t.contact.channels.office,
			value: VENUE.street,
			href: VENUE.mapUrl
		}
	]);

	const q = encodeURIComponent;

	/** The message as it stands, so every way of sending it carries the latest edit. */
	const draft = $derived.by(() => {
		if (!audience) return null;
		return {
			to: audiences.find((a) => a.value === audience)!.to,
			subject: `[Datathon FME] ${f.audienceOptions[audience]}`,
			// The phone is optional, so its line is only there when there is one.
			body: [
				`${f.name}: ${name}`,
				`${f.email}: ${email}`,
				...(phone.trim() ? [`${f.phone}: ${phone.trim()}`] : []),
				'',
				message
			]
				.join('\n')
				.trim()
		};
	});

	const compose = $derived(
		draft && {
			gmail: `https://mail.google.com/mail/?view=cm&fs=1&to=${q(draft.to)}&su=${q(draft.subject)}&body=${q(draft.body)}`,
			outlook: `https://outlook.office.com/mail/deeplink/compose?to=${q(draft.to)}&subject=${q(draft.subject)}&body=${q(draft.body)}`
		}
	);

	function submit(event: SubmitEvent) {
		event.preventDefault();
		submitted = true;
		if (!draft || !name.trim() || !emailValid) return;

		offered = true;
		copied = false;
		window.location.href = `mailto:${draft.to}?subject=${q(draft.subject)}&body=${q(draft.body)}`;
	}

	async function copy() {
		if (!draft) return;
		const text = `${f.fallback.to}: ${draft.to}\n${f.fallback.subject}: ${draft.subject}\n\n${draft.body}`;
		try {
			await navigator.clipboard.writeText(text);
			copied = true;
		} catch {
			copied = false;
		}
	}

	const chip =
		'inline-flex h-9 items-center gap-1.5 rounded-full border border-black/15 bg-white px-3.5 text-[0.8125rem] font-medium transition-colors hover:border-black/45';

	const field =
		'h-11 w-full rounded-md border border-black/15 bg-white px-3.5 text-[0.9375rem] transition-colors hover:border-black/30 focus:border-teal-700 focus:outline-none';
</script>

<section id={ANCHORS.contact} class="shell scroll-mt-28 pt-[var(--rhythm)] pb-[var(--rhythm)]">
	<div class="grid gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)] lg:gap-16">
		<div>
			<h2
				class="text-cooling max-w-[11ch] text-[clamp(2rem,5.3vw,4.6rem)] leading-[1.02] font-normal tracking-[-0.035em]"
			>
				{t.contact.title}
			</h2>
			<p class="mt-6 max-w-[30rem] text-[1rem] leading-[1.55] text-slate">{t.contact.body}</p>

			<ul class="mt-10 flex flex-col gap-6">
				{#each channels as channel (channel.label)}
					<li class="flex items-start gap-4">
						<span
							class="mt-0.5 grid size-10 shrink-0 place-items-center rounded-full bg-paper-sunk text-night"
						>
							<Icon name={channel.icon} size="1.15rem" />
						</span>
						<span class="min-w-0">
							<span class="block text-[1.0625rem] tracking-[-0.012em]">{channel.label}</span>
							<a
								href={channel.href}
								target={channel.icon === 'pin' ? '_blank' : undefined}
								rel={channel.icon === 'pin' ? 'noreferrer' : undefined}
								class="block truncate text-[0.875rem] text-slate underline decoration-transparent transition-colors hover:text-teal-700 hover:decoration-teal-700"
							>
								{channel.value}
							</a>
						</span>
					</li>
				{/each}
			</ul>
		</div>

		<div
			class="rounded-card bg-white p-6 shadow-[0_36px_80px_-48px_rgba(0,0,0,0.42)] ring-1 ring-black/6 sm:p-10"
		>
			<h3 class="text-center text-[clamp(1.25rem,2vw,1.75rem)] tracking-[-0.02em]">{f.title}</h3>
			<p class="mt-2 text-center text-[0.875rem] text-slate">{f.subtitle}</p>

			<form class="mt-8 flex flex-col gap-5" onsubmit={submit} novalidate>
				<div>
					<label for="c-audience" class="mb-2 block text-[0.9375rem] font-medium">
						{f.audience}<span class="text-teal-700">*</span>
					</label>
					<select
						id="c-audience"
						bind:value={audience}
						class="{field} appearance-none pr-9"
						aria-invalid={errors.audience || undefined}
					>
						<option value="" disabled>{f.audiencePlaceholder}</option>
						{#each audiences as option (option.value)}
							<option value={option.value}>{f.audienceOptions[option.value]}</option>
						{/each}
					</select>
					{#if errors.audience}<p class="mt-1.5 text-[0.8125rem] text-[#b3261e]">
							{f.required}
						</p>{/if}
				</div>

				<div>
					<label for="c-name" class="mb-2 block text-[0.9375rem] font-medium">
						{f.name}<span class="text-teal-700">*</span>
					</label>
					<input
						id="c-name"
						bind:value={name}
						class={field}
						autocomplete="name"
						aria-invalid={errors.name || undefined}
					/>
					{#if errors.name}<p class="mt-1.5 text-[0.8125rem] text-[#b3261e]">{f.required}</p>{/if}
				</div>

				<div>
					<label for="c-email" class="mb-2 block text-[0.9375rem] font-medium">
						{f.email}<span class="text-teal-700">*</span>
					</label>
					<input
						id="c-email"
						type="email"
						bind:value={email}
						class={field}
						autocomplete="email"
						aria-invalid={errors.email || undefined}
					/>
					{#if errors.email}
						<p class="mt-1.5 text-[0.8125rem] text-[#b3261e]">
							{email.trim() ? f.invalidEmail : f.required}
						</p>
					{/if}
				</div>

				<div>
					<!-- Optional: an email address is enough to answer anyone, so the form
					     does not collect a phone number it has no use for. -->
					<label for="c-phone" class="mb-2 block text-[0.9375rem] font-medium">
						{f.phone} <span class="text-slate">{f.optional}</span>
					</label>
					<input id="c-phone" type="tel" bind:value={phone} class={field} autocomplete="tel" />
				</div>

				<div>
					<label for="c-message" class="mb-2 block text-[0.9375rem] font-medium">
						{f.message} <span class="text-slate">{f.optional}</span>
					</label>
					<textarea
						id="c-message"
						bind:value={message}
						rows="4"
						class="w-full resize-y rounded-md border border-black/15 bg-white px-3.5 py-3 text-[0.9375rem] transition-colors hover:border-black/30 focus:border-teal-700 focus:outline-none"
					></textarea>
				</div>

				<button
					type="submit"
					class="h-12 w-full rounded-md bg-night text-[0.9375rem] font-medium text-white transition-colors hover:bg-[#1d2426]"
				>
					{f.submit}
				</button>
				{#if offered && draft && compose}
					<div class="rounded-md bg-paper-sunk px-4 py-4 text-center" role="status">
						<p class="text-[0.9375rem] font-medium">{f.fallback.title}</p>
						<p class="mt-1 text-[0.8125rem] leading-[1.45] text-slate">
							{f.fallback.body(draft.to)}
						</p>
						<div class="mt-3.5 flex flex-wrap justify-center gap-2">
							<a href={compose.gmail} target="_blank" rel="noreferrer" class={chip}>
								{f.fallback.gmail}
								<Icon name="arrow-up-right" size="0.85rem" />
							</a>
							<a href={compose.outlook} target="_blank" rel="noreferrer" class={chip}>
								{f.fallback.outlook}
								<Icon name="arrow-up-right" size="0.85rem" />
							</a>
							<button type="button" onclick={copy} class={chip}>
								<Icon name={copied ? 'check' : 'copy'} size="0.85rem" />
								{copied ? f.fallback.copied : f.fallback.copy}
							</button>
						</div>
					</div>
				{:else}
					<p class="text-center text-[0.8125rem] text-slate">{f.submitHint}</p>
				{/if}
			</form>
		</div>
	</div>
</section>
