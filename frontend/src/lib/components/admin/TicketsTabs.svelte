<script lang="ts">
	/**
	 * The sections of Turns, under the staff bar. Links, not tabs in one page:
	 * each section has its own address, so a phone handed over already open on
	 * the VR list stays there through a refresh.
	 */
	import { page } from '$app/state';
	import { admin } from '$lib/content/admin';
	import { PITCH_ENABLED, VR_ENABLED } from '$lib/config/site';

	const t = admin.tickets.tabs;
	const tabs = [
		...(VR_ENABLED
			? [
					{ href: '/admin/tickets', label: t.vr },
					// The VR door is the missions scanner, set to the VR.
					{ href: '/admin/missions/scan?mission=vr&mode=visit', label: t.door },
					{ href: '/admin/tickets/scores', label: t.scores }
				]
			: []),
		...(PITCH_ENABLED ? [{ href: '/admin/tickets/pitch', label: t.pitch }] : []),
		{ href: '/admin/tickets/log', label: t.log }
	];
</script>

<nav
	aria-label={admin.tickets.title}
	class="mb-6 flex flex-wrap gap-x-1 border-b border-border-subtle"
>
	{#each tabs as tab (tab.href)}
		<a
			href={tab.href}
			aria-current={page.url.pathname === tab.href ? 'page' : undefined}
			class="-mb-px inline-flex min-h-11 items-center border-b-2 border-transparent px-3 py-2 text-[0.9375rem] whitespace-nowrap text-ink-muted transition-colors duration-150 hover:text-ink aria-[current]:border-ink aria-[current]:text-ink"
		>
			{tab.label}
		</a>
	{/each}
</nav>
