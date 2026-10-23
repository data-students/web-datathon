<script lang="ts">
	/**
	 * The sections of Turns, under the staff bar. Links, not tabs in one page:
	 * each section has its own address, so a phone handed over already open on
	 * the VR list stays there through a refresh.
	 */
	import { page } from '$app/state';
	import { admin } from '$lib/content/admin';

	const tabs = [
		{ href: '/admin/tickets', label: admin.tickets.tabs.vr },
		{ href: '/admin/tickets/scores', label: admin.tickets.tabs.scores },
		{ href: '/admin/tickets/pitch', label: admin.tickets.tabs.pitch },
		{ href: '/admin/tickets/log', label: admin.tickets.tabs.log }
	];
</script>

<nav aria-label={admin.tickets.title} class="mb-6 flex gap-1 border-b border-border-subtle">
	{#each tabs as tab (tab.href)}
		<a
			href={tab.href}
			aria-current={page.url.pathname === tab.href ? 'page' : undefined}
			class="-mb-px border-b-2 border-transparent px-3 py-2 text-[0.9375rem] text-ink-muted transition-colors duration-150 hover:text-ink aria-[current]:border-ink aria-[current]:text-ink"
		>
			{tab.label}
		</a>
	{/each}
</nav>
