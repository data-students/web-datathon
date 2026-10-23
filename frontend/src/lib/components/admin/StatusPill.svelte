<script lang="ts">
	/**
	 * One vocabulary for `users.status`, everywhere staff read it.
	 *
	 * The status is the spine of the whole product, so it gets exactly one
	 * rendering: same words, same colours, in the queue, the table and the
	 * detail. Tone changes the ink and the hairline, never the fill — a filled
	 * chip in a table column of forty rows becomes the loudest thing on screen
	 * and none of it is the thing you are looking for.
	 */
	import { UsersStatusOptions } from '$lib/utils/pocketbase-types';
	import { AMBIGUOUS } from '$lib/config/review';
	import { admin } from '$lib/content/admin';

	let { status, size = 'md' }: { status: string; size?: 'sm' | 'md' } = $props();

	/**
	 * A parked decision reads in its outcome's colour, dashed. The hue says
	 * which way it went; the dash says it has not been sent, which is the only
	 * thing that separates it from the row below it and the only thing staff can
	 * still change.
	 */
	const tones: Record<string, string> = {
		[UsersStatusOptions.DRAFT]: 'border-black/15 text-ink-muted',
		[UsersStatusOptions.WAITLIST]: 'border-dotted border-ink/45 text-ink',
		[UsersStatusOptions.PENDING]: 'border-signal-ink/40 text-signal-ink',
		[UsersStatusOptions.ACCEPTED]: 'border-dashed border-teal-700/50 text-teal-700',
		[UsersStatusOptions.DECLINED]: 'border-dashed border-danger/45 text-danger',
		[AMBIGUOUS]: 'border-dashed border-caution/50 text-caution',
		[UsersStatusOptions.VERIFIED]: 'border-teal-700/40 text-teal-700',
		[UsersStatusOptions.REJECTED]: 'border-danger/35 text-danger',
		[UsersStatusOptions.WITHDRAWN]:
			'border-black/15 text-ink-muted line-through decoration-ink-muted/50'
	};

	const label = $derived(admin.status[status as keyof typeof admin.status] ?? status);
</script>

<span
	class="inline-flex items-center rounded-full border bg-surface-raised whitespace-nowrap {tones[
		status
	] ?? tones.DRAFT} {size === 'sm' ? 'px-2 py-0.5 text-[0.75rem]' : 'px-2.5 py-1 text-[0.8125rem]'}"
>
	{label}
</span>
