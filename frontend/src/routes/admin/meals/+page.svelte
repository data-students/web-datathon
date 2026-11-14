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
	import { isAdmin } from '$lib/stores/auth';
	import { MEAL_IDS, mealsAdminSource, type MealId, type MealOverview } from '$lib/meals/source';
	import AdminShell from '$lib/components/admin/AdminShell.svelte';
	import Icon from '$lib/components/landing/Icon.svelte';

	const a = admin.meals;
	const o = a.overview;

	let meal = $state<MealId>(MEAL_IDS[0]);

	const field =
		'rounded-md border border-border-subtle bg-surface-raised px-3 py-2 text-[0.9375rem] text-ink focus:border-ink/40';
	const button =
		'inline-flex min-h-11 items-center justify-center rounded-md bg-ink px-4 text-[0.9375rem] font-medium text-white transition-colors duration-150 hover:bg-ink/85';

	/* ---- Admin-only breakdown: who ate, and who needs something different ---- */
	type Tab = 'served' | 'restrictions';
	let tab = $state<Tab>('served');
	let overview = $state<MealOverview | null>(null);
	let loading = $state(false);
	let failed = $state(false);
	/** The meal the loaded overview is for, so switching the picker above
	 * doesn't show stale data under a new label until Load is pressed again. */
	let loadedFor = $state<MealId | null>(null);

	async function load() {
		loading = true;
		failed = false;
		try {
			overview = await mealsAdminSource.overview(meal);
			loadedFor = meal;
		} catch {
			failed = true;
		} finally {
			loading = false;
		}
	}

	const dietLabel = (id: string) => o.diet[id as keyof typeof o.diet] ?? id;
</script>

<AdminShell title={a.title}>
	<div class="flex flex-col gap-6">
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

		{#if $isAdmin}
			<section class="rounded-lg border border-border-subtle bg-surface-raised p-5 sm:p-6">
				<div class="flex flex-wrap items-start justify-between gap-3">
					<div>
						<h2 class="text-[1.125rem] font-medium">{o.title}</h2>
						<p class="mt-1 text-[0.9375rem] text-ink-muted">{o.lead}</p>
					</div>
					<button
						type="button"
						onclick={load}
						disabled={loading}
						class="rounded-md border border-border-subtle px-3 py-1.5 text-[0.875rem] whitespace-nowrap transition-colors duration-150 hover:border-ink/25 hover:bg-surface disabled:opacity-50"
					>
						{loading ? o.loading : o.load}
						{a.items[meal]}
					</button>
				</div>

				{#if failed}
					<p
						class="mt-4 flex flex-wrap items-center gap-3 rounded-md border border-danger/30 bg-danger/5 px-4 py-3 text-[0.875rem] text-danger"
						role="alert"
					>
						<Icon name="alert" size="1.1rem" />
						{o.failed}
						<button type="button" onclick={load} class="underline underline-offset-2">
							{o.retry}
						</button>
					</p>
				{:else if overview && loadedFor === meal}
					<div class="mt-5 flex gap-1 overflow-x-auto border-b border-border-subtle" role="tablist">
						{#each [['served', o.servedTab(overview.scanned.length)], ['restrictions', o.restrictionsTab(overview.restrictions.length)]] as const as [key, label] (key)}
							<button
								type="button"
								role="tab"
								aria-selected={tab === key}
								onclick={() => (tab = key)}
								class="-mb-px border-b-2 border-transparent px-3 pb-2.5 text-[0.875rem] whitespace-nowrap text-ink-muted transition-colors duration-150 hover:text-ink aria-selected:border-ink aria-selected:text-ink"
							>
								{label}
							</button>
						{/each}
					</div>

					<div class="mt-4 overflow-x-auto rounded-[10px] border border-border-subtle">
						<table class="w-full text-left text-[0.875rem]">
							<tbody>
								{#if tab === 'served'}
									{#each overview.scanned as guest (guest.email)}
										<tr class="border-b border-paper-sunk last:border-0">
											<td class="px-3.5 py-2.5">
												<span class="font-medium">{guest.name}</span>
												<span class="block text-[0.78125rem] text-ink-muted">{guest.email}</span>
											</td>
											<td class="px-3.5 py-2.5 text-right text-ink-muted tabular-nums">
												{guest.at ? new Date(guest.at).toLocaleTimeString('en-GB') : ''}
											</td>
										</tr>
									{:else}
										<tr>
											<td class="px-4 py-8 text-center text-ink-muted">{o.servedEmpty}</td>
										</tr>
									{/each}
								{:else}
									{#each overview.restrictions as guest (guest.email)}
										<tr class="border-b border-paper-sunk last:border-0">
											<td class="px-3.5 py-2.5">
												<span class="font-medium">{guest.name}</span>
												<span class="block text-[0.78125rem] text-ink-muted">{guest.email}</span>
											</td>
											<td class="px-3.5 py-2.5">
												{#if guest.diet?.length}
													<span class="flex flex-wrap gap-1.5">
														{#each guest.diet as id (id)}
															<span
																class="rounded-full bg-teal-700/[0.08] px-2 py-px text-[0.78125rem] text-teal-700"
															>
																{dietLabel(id)}
															</span>
														{/each}
													</span>
												{/if}
												{#if guest.notes}
													<p class="mt-1 text-[0.8125rem] text-ink-muted">{guest.notes}</p>
												{/if}
											</td>
											<td class="px-3.5 py-2.5 text-right whitespace-nowrap">
												{#if guest.at}
													<span class="text-success">{o.served}</span>
												{:else}
													<span class="text-ink-muted">{o.notServedYet}</span>
												{/if}
											</td>
										</tr>
									{:else}
										<tr>
											<td class="px-4 py-8 text-center text-ink-muted">{o.restrictionsEmpty}</td>
										</tr>
									{/each}
								{/if}
							</tbody>
						</table>
					</div>
				{/if}
			</section>
		{/if}
	</div>
</AdminShell>
