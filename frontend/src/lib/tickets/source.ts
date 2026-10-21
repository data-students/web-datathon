/**
 * Where the ticket screens get their numbers from.
 *
 * The screens only ever talk to `ticketsSource` (participants) and
 * `ticketsAdminSource` (staff), whose shapes are in contract.ts. `TICKETS_MODE`
 * picks the implementation:
 *
 * - `mock`: invented tickets in this tab's memory (mock.ts). Nothing reaches
 *   PocketBase.
 * - `live`: PocketBase. Not built yet — it arrives with the backend, phase T7
 *   of docs/PLAN_TICKETS.md — so `TICKETS_MODE` never says `live` today.
 *
 * With tickets off neither is ever called: no screen that uses them mounts.
 */

import { TICKETS_MODE } from '$lib/config/site';
import type { TicketsAdminSource, TicketsSource } from './contract';
import { createTicketsMock } from './mock';

// One scene shared by both sides, so a scan on the staff screen moves the queue
// the participant screen shows in the same tab. Built only when rehearsing:
// with tickets off this module is still loaded by the missions screen, and
// it should not set up an invented world nobody will look at.
const mock = TICKETS_MODE === 'mock' ? createTicketsMock() : null;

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

export const ticketsSource: TicketsSource = mock?.source ?? off;
export const ticketsAdminSource: TicketsAdminSource = mock?.admin ?? off;
/** Rehearsal controls; null outside the mock. */
export const ticketsRehearsal = mock;

export type * from './contract';
export { TicketsError } from './mock';
