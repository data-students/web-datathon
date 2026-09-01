<script lang="ts">
	/**
	 * The team as the comp draws it: overlapping avatars, and one line that names
	 * a person and counts the rest — "Pipupi i 2 persones mes".
	 *
	 * The names and photos come from `GET /api/teams/mine/members`, which is the
	 * only way a member ever sees them; `users` and `profiles` stay readable by
	 * their owner and by staff alone. Free seats keep their dashed placeholder,
	 * because the screen still has to say how many are left, and an outstanding
	 * invitation holds one — so this card and the invite card below it count the
	 * same way and cannot disagree about whether the team is full.
	 */
	import { locale } from '$lib/i18n/index.svelte';
	import { seatsLeft } from '$lib/config/teams';
	import { initialsOf, memberPhotoUrl, type TeamMember } from '$lib/participation';
	import Icon from '$lib/components/landing/Icon.svelte';

	let {
		members,
		invites = 0
	}: {
		members: TeamMember[];
		/** Outstanding invitations. They hold a seat, so they close one here too. */
		invites?: number;
	} = $props();

	const tm = $derived(locale.t.portal.team.mine);

	/** Your own seat reads as "Tu", the way it did when these were seat counts. */
	const label = (member: TeamMember) => (member.isYou ? tm.you : member.name || tm.unnamed);

	const free = $derived(seatsLeft(members.length + invites));
	/** The comp names the first avatar — the leader — and counts the others. */
	const summary = $derived(members.length ? tm.roster(label(members[0]), members.length - 1) : '');
</script>

<div>
	<ul class="flex items-center" aria-label={tm.membersLabel}>
		{#each members as member (member.id)}
			{@const name = label(member)}
			{@const photo = memberPhotoUrl(member)}
			<li class="-ml-2.5 first:ml-0">
				<!-- Hidden from the accessibility tree: with the image decorative this
				     span has no content of its own, and a screen reader would fall back
				     to `title` and name the person a second time. The tooltip stays for
				     sighted users; the sr-only span below is the one accessible name. -->
				<span
					aria-hidden="true"
					title={name}
					class="grid size-11 place-items-center overflow-hidden rounded-full bg-teal-700/15 text-[0.8125rem] font-medium text-teal-700 ring-2 ring-white"
				>
					{#if photo}
						<!-- Decorative: the sr-only sibling below already names the person,
						     and an alt here would have a screen reader say it twice. -->
						<img src={photo} alt="" class="size-full object-cover" />
					{:else if member.name}
						{initialsOf(member.name)}
					{:else}
						<Icon name="user" size="1.1rem" />
					{/if}
				</span>
				<span class="sr-only">{name}</span>
			</li>
		{/each}

		{#each Array.from({ length: free }) as _, index (index)}
			<li class="-ml-2.5">
				<span
					title={tm.free}
					class="grid size-11 place-items-center rounded-full border border-dashed border-black/20 bg-white text-slate ring-2 ring-white"
				>
					<Icon name="user-plus" size="1.05rem" />
				</span>
				<span class="sr-only">{tm.free}</span>
			</li>
		{/each}
	</ul>

	<p class="mt-3 text-[0.9375rem] text-slate">{summary}</p>
</div>
