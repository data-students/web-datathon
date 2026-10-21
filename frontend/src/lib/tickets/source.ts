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
// the participant screen shows in the same tab.
const mock = createTicketsMock();

export const ticketsSource: TicketsSource = mock.source;
export const ticketsAdminSource: TicketsAdminSource = mock.admin;
/** Rehearsal controls; null outside the mock. */
export const ticketsRehearsal = TICKETS_MODE === 'mock' ? mock : null;

export type * from './contract';
export { TicketsError } from './mock';
