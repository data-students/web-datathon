/**
 * Where the ticket screens get their numbers from.
 *
 * The screens only ever talk to `ticketsSource` (participants) and
 * `ticketsAdminSource` (staff), whose shapes are in contract.ts. `TICKETS_MODE`
 * picks the implementation:
 *
 * - `mock`: invented tickets in this tab's memory (mock.ts). Nothing reaches
 *   PocketBase.
 * - `live`: PocketBase, through the endpoints in backend/extensions/tickets*.go
 *   (live.ts).
 *
 * With tickets off neither is ever called: no screen that uses them mounts.
 */

import { PITCH_ROUNDS_MOCK, TICKETS_MODE } from '$lib/config/site';
import type { TicketsAdminSource, TicketsSource } from './contract';
import { liveAdminSource, liveSource } from './live';
import { createTicketsMock } from './mock';

// One scene shared by both sides, so a scan on the staff screen moves the queue
// the participant screen shows in the same tab. Built only when rehearsing:
// with tickets off this module is still loaded by the missions screen, and
// it should not set up an invented world nobody will look at.
const mock = TICKETS_MODE === 'mock' ? createTicketsMock({ rounds: PITCH_ROUNDS_MOCK }) : null;

/**
 * Stands in while tickets are off. No screen calls it — they do not mount —
 * so a call means a gate was missed, and it fails loudly instead of quietly
 * answering with nothing.
 */
const off = new Proxy({ mock: false } as TicketsSource & TicketsAdminSource, {
	get: (target, key) =>
		key in target
			? target[key as keyof typeof target]
			: () => Promise.reject(new Error('Tickets are off on this deployment'))
});

const live = TICKETS_MODE === 'live';
export const ticketsSource: TicketsSource = live ? liveSource : (mock?.source ?? off);
export const ticketsAdminSource: TicketsAdminSource = live ? liveAdminSource : (mock?.admin ?? off);
/** Rehearsal controls; null outside the mock. */
export const ticketsRehearsal = mock;

export type * from './contract';
export { TicketsError } from './mock';
