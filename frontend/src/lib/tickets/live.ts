/**
 * Tickets against PocketBase: the endpoints in backend/extensions/tickets*.go,
 * in the shapes of contract.ts. The server answers a request it turns down — a
 * full slot, a missing reason — with 409 and a code, which becomes a
 * TicketsError the screens translate.
 */

import { ClientResponseError } from 'pocketbase';
import { pb } from '$lib/utils/pocketbase';
import type {
	AuditEntry,
	PitchSchedule,
	PitchScanResult,
	PitchView,
	TicketsAdminSource,
	TicketsSource,
	VrChooseResult,
	VrOpenSlots,
	VrRequestResult,
	VrSlotSummary,
	VrView
} from './contract';

/** A request the rules turned down, by the code the screens translate. */
export class TicketsError extends Error {
	constructor(readonly code: string) {
		super(code);
	}
}

async function call<T>(path: string, method: 'GET' | 'POST' = 'GET', body?: unknown): Promise<T> {
	try {
		return await pb.send<T>(path, { method, ...(body === undefined ? {} : { body }) });
	} catch (e) {
		const code =
			e instanceof ClientResponseError ? (e.response as { code?: string })?.code : undefined;
		throw code ? new TicketsError(code) : e;
	}
}

export const liveSource: TicketsSource = {
	vr: () => call<VrView>('/api/tickets/vr/me'),
	requestVr: () => call<VrRequestResult>('/api/tickets/vr/request', 'POST', {}),
	vrOpenSlots: () => call<VrOpenSlots>('/api/tickets/vr/open'),
	chooseVr: (slot) => call<VrChooseResult>('/api/tickets/vr/choose', 'POST', { slot }),
	pitch: () => call<PitchView>('/api/tickets/pitch/me'),
	pickChallenge: (challenge) =>
		call<PitchView>('/api/tickets/pitch/challenge', 'POST', { challenge }),
	registerPitch: (change) => call<PitchView>('/api/tickets/pitch/registration', 'POST', change)
};

export const liveAdminSource: TicketsAdminSource = {
	vrSlots: () => call<VrSlotSummary[]>('/api/tickets/vr/slots'),
	vrQueueOpen: async () => (await call<{ open: boolean }>('/api/tickets/vr/queue')).open,
	setVrQueueOpen: async (open, reason) => {
		await call('/api/tickets/vr/queue', 'POST', { open, reason });
	},
	generateVrSlots: async (input) => {
		await call('/api/tickets/vr/slots/generate', 'POST', input);
	},
	vrOverride: async (change) => {
		await call('/api/tickets/vr/override', 'POST', change);
	},
	pitchSchedule: () => call<PitchSchedule>('/api/tickets/pitch/schedule'),
	saveJuries: async (juries, reason) => {
		await call('/api/tickets/pitch/juries', 'POST', { juries, reason });
	},
	generatePitch: (input) => call<PitchSchedule>('/api/tickets/pitch/generate', 'POST', input),
	publishPitch: async (draft) => {
		await call('/api/tickets/pitch/publish', 'POST', draft === undefined ? {} : { draft });
	},
	rebalancePitch: (juries, reason) =>
		call<{ moved: string[] }>('/api/tickets/pitch/rebalance', 'POST', { juries, reason }),
	scanPitch: (token, jury) =>
		call<PitchScanResult>(`/api/tickets/pitch/scan/${encodeURIComponent(token)}`, 'POST', { jury }),
	addTurn: async (input) => {
		await call('/api/tickets/pitch/turn', 'POST', input);
	},
	saveSides: async (sides, reason) => {
		await call('/api/tickets/pitch/sides', 'POST', { sides, reason });
	},
	pitchOverride: async (change) => {
		await call('/api/tickets/pitch/override', 'POST', change);
	},
	setPitchAuto: async (on, reason) => {
		await call('/api/tickets/pitch/auto', 'POST', { on, reason });
	},
	setChallengePick: async (manual, reason) => {
		await call('/api/tickets/pitch/challenge/switch', 'POST', { manual, reason });
	},
	setRegistration: async (manual, reason) => {
		await call('/api/tickets/pitch/registration/switch', 'POST', { manual, reason });
	},
	audit: () => call<AuditEntry[]>('/api/tickets/audit'),
	// No collections to keep scores in yet (docs/DB_CHANGES_PROPUESTOS.md,
	// "Cambios A2"): the screen says so instead of calling a missing route.
	vrScoreBoard: () => Promise.reject(new TicketsError('scores-unavailable')),
	vrScoreChange: () => Promise.reject(new TicketsError('scores-unavailable'))
};
