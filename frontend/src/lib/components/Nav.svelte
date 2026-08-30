<script lang="ts">
	import { page } from '$app/state';
	import { navigation, type AccessTier } from '$lib/config/navigation';
	import { isUser, isVerified, isAdmin, isLoggedIn } from '$lib/stores/auth';
	import { logout } from '$lib/utils/pocketbase';

	function canSee(tier: AccessTier): boolean {
		switch (tier) {
			case 'user':
				return $isUser;
			case 'verified':
				return $isVerified;
			case 'admin':
				return $isAdmin;
		}
	}

	const items = $derived(navigation.filter((item) => canSee(item.requires)));
</script>

{#if $isLoggedIn}
	<header class="border-b border-border-subtle bg-surface-raised">
		<nav class="mx-auto flex max-w-5xl flex-wrap items-center gap-1 px-4 py-3">
			<span class="mr-3 font-semibold tracking-tight">Datathon</span>

			{#each items as item (item.href)}
				<a
					href={item.href}
					aria-current={page.url.pathname === item.href ? 'page' : undefined}
					class="rounded-md px-3 py-1.5 text-sm text-ink-muted transition hover:bg-surface hover:text-ink aria-[current=page]:bg-surface aria-[current=page]:font-medium aria-[current=page]:text-ink"
				>
					{item.label}
				</a>
			{/each}

			<button
				type="button"
				onclick={() => logout()}
				class="ml-auto rounded-md px-3 py-1.5 text-sm text-ink-muted transition hover:bg-surface hover:text-ink"
			>
				Log out
			</button>
		</nav>
	</header>
{/if}
