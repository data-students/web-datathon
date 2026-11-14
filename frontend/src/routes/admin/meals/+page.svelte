<script lang="ts">
	/**
	 * Setting a phone up to scan one meal. Any staff account can do it —
	 * admins and volunteers alike, the same as Data Missions.
	 *
	 * Deliberately simple (Lucía, 2026-11-14, built fast, live during the
	 * event): no schedule to edit here, unlike Data Missions — the six meals
	 * and their times are fixed in extensions/meals.go, matching the
	 * published schedule. Picking one and opening the scanner is the whole
	 * screen.
	 */
	import { admin } from '$lib/content/admin';
	import { MEAL_IDS, type MealId } from '$lib/meals/source';
	import AdminShell from '$lib/components/admin/AdminShell.svelte';

	const a = admin.meals;

	let meal = $state<MealId>(MEAL_IDS[0]);

	const field =
		'rounded-md border border-border-subtle bg-surface-raised px-3 py-2 text-[0.9375rem] text-ink focus:border-ink/40';
	const button =
		'inline-flex min-h-11 items-center justify-center rounded-md bg-ink px-4 text-[0.9375rem] font-medium text-white transition-colors duration-150 hover:bg-ink/85';
</script>

<AdminShell title={a.title}>
	<section class="rounded-lg border border-border-subtle bg-surface-raised p-5 sm:p-6">
		<h2 class="text-[1.125rem] font-medium">{a.scan.title}</h2>
		<p class="mt-1 text-[0.9375rem] text-ink-muted">{a.scan.lead}</p>

		<div class="mt-5 flex flex-col gap-5 sm:flex-row sm:flex-wrap sm:items-end">
			<label class="flex flex-col gap-2 text-[0.875rem] text-ink-muted">
				{a.scan.meal}
				<select bind:value={meal} class={field}>
					{#each MEAL_IDS as id (id)}
						<option value={id}>{a.items[id]}</option>
					{/each}
				</select>
			</label>

			<a href="/admin/meals/scan?meal={meal}" class={button}>{a.scan.open}</a>
		</div>
	</section>
</AdminShell>
