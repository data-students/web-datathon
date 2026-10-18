import { UsersStatusOptions } from '$lib/utils/pocketbase-types';

/**
 * The fill each status takes in a chart, in the hues `StatusPill` reads them
 * in. Decided-but-unsent is the lighter step of its outcome with a hatch,
 * which is the chart's version of the pill's dashed border. Checked with the
 * dataviz palette validator: every adjacent pair clears the colour-blind and
 * normal-vision floors; the draft grey is deliberately neutral.
 */
export const fill: Record<string, string> = {
	[UsersStatusOptions.DRAFT]: 'bg-[#9aa1ad]',
	[UsersStatusOptions.WAITLIST]: 'bg-[#4b5563]',
	[UsersStatusOptions.PENDING]: 'bg-signal-ink',
	[UsersStatusOptions.ACCEPTED]: 'hatch bg-[#4fbfc0]',
	[UsersStatusOptions.VERIFIED]: 'bg-[#1b7f7a]',
	[UsersStatusOptions.DECLINED]: 'hatch bg-[#e07f75]',
	[UsersStatusOptions.REJECTED]: 'bg-danger',
	[UsersStatusOptions.WITHDRAWN]: 'bg-[#cfd3d9]'
};
