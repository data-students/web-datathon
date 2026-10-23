<script lang="ts">
	/**
	 * `StatusPill` shrunk to a mark, for where a status sits beside a name in a
	 * list of several — a team's members. The participant sees the same three
	 * shapes (`MemberMark`): tick, clock, cross. Staff also see what is not sent
	 * yet, and it reads the way the pill says it: the outcome's hue, outlined
	 * and dashed instead of filled.
	 */
	import { UsersStatusOptions } from '$lib/utils/pocketbase-types';
	import { AMBIGUOUS } from '$lib/config/review';
	import { admin } from '$lib/content/admin';
	import Icon from '$lib/components/landing/Icon.svelte';

	let { status }: { status: string } = $props();

	const marks: Record<
		string,
		{ icon: 'check' | 'close' | 'clock' | 'file' | 'split' | 'hourglass' | 'log-out'; tone: string }
	> = {
		[UsersStatusOptions.DRAFT]: {
			icon: 'file',
			tone: 'border border-black/15 bg-surface-raised text-ink-muted'
		},
		[UsersStatusOptions.WAITLIST]: {
			icon: 'hourglass',
			tone: 'border border-dotted border-ink/45 bg-surface-raised text-ink'
		},
		[UsersStatusOptions.PENDING]: {
			icon: 'clock',
			tone: 'border border-signal-ink/40 bg-surface-raised text-signal-ink'
		},
		[UsersStatusOptions.ACCEPTED]: {
			icon: 'check',
			tone: 'border border-dashed border-teal-700/60 bg-surface-raised text-teal-700'
		},
		[AMBIGUOUS]: {
			icon: 'split',
			tone: 'border border-dashed border-caution/60 bg-surface-raised text-caution'
		},
		[UsersStatusOptions.VERIFIED]: { icon: 'check', tone: 'bg-teal-700 text-white' },
		[UsersStatusOptions.DECLINED]: {
			icon: 'close',
			tone: 'border border-dashed border-danger/55 bg-surface-raised text-danger'
		},
		[UsersStatusOptions.REJECTED]: { icon: 'close', tone: 'bg-danger text-white' },
		[UsersStatusOptions.WITHDRAWN]: {
			icon: 'log-out',
			tone: 'border border-black/15 bg-paper-sunk text-ink-muted'
		}
	};

	const mark = $derived(marks[status] ?? marks[UsersStatusOptions.DRAFT]);
	const label = $derived(admin.status[status as keyof typeof admin.status] ?? status);
</script>

<span
	role="img"
	aria-label={label}
	title={label}
	class="inline-grid size-5 shrink-0 place-items-center rounded-full {mark.tone}"
>
	<Icon name={mark.icon} size="0.75rem" />
</span>
