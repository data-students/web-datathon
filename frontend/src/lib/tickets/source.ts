/**
 * Where the ticket screens get their numbers from: the endpoints in
 * backend/extensions/tickets*.go, in the shapes of contract.ts. Each screen only
 * mounts with its part switched on (VR_ENABLED, PITCH_ENABLED), so nothing here
 * is called on a deployment that has them off.
 */

export { liveAdminSource as ticketsAdminSource, liveSource as ticketsSource } from './live';
export type * from './contract';
export { TicketsError } from './live';
