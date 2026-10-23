/**
 * Sending a pile of decisions, followed from any staff screen.
 *
 * The server sends in the background (`dispatch.go`) because a large pile
 * takes longer than the proxy in front of it waits for a request. Starting a
 * send returns at once; this module then asks how far it has got about once a
 * second until it is done, and the staff shell draws that in the corner. The
 * reviewer keeps working meanwhile, on this screen or another, and a reload
 * picks the progress back up from the server.
 */

import { pb } from '$lib/utils/pocketbase';
import type { Pile } from '$lib/config/review';
import type { UsersStatusOptions } from '$lib/utils/pocketbase-types';

/** What a send can be: one pile of decisions, or the pre-event reminder. */
export type SendKind = Pile | 'REMINDER';

export interface DispatchJob {
	pile: SendKind;
	total: number;
	sent: number;
	/** Not sent: could not be saved, or voted out of the pile meanwhile. */
	failed: number;
	running: boolean;
	started: string;
	finished?: string;
}

const POLL_MS = 1000;
const ROUTE = '/api/applications/dispatch';

/**
 * The send as the screens see it. `finished` counts sends that have ended in
 * this tab, so a screen can reload what a send changed when it moves.
 */
export const sending = $state<{ job: DispatchJob | null; finished: number; dismissed: boolean }>({
	job: null,
	finished: 0,
	dismissed: false
});

let timer: ReturnType<typeof setTimeout> | undefined;

function follow() {
	clearTimeout(timer);
	timer = setTimeout(async () => {
		try {
			const job = await pb.send<DispatchJob | null>(ROUTE, { method: 'GET' });
			sending.job = job;
			if (job?.running) follow();
			else sending.finished++;
		} catch {
			// A dropped connection mid-send: keep asking, the send carries on.
			follow();
		}
	}, POLL_MS);
}

/** Starts sending one pile. Throws when the server refuses, e.g. a send is already running. */
export async function startDispatch(pile: Pile): Promise<void> {
	sending.job = await pb.send<DispatchJob>(ROUTE, { method: 'POST', body: { pile } });
	sending.dismissed = false;
	follow();
}

/**
 * Starts the pre-event reminder to everyone with a place who has not had it.
 * It shares the send slot with the piles, so it is followed the same way.
 */
export async function startReminder(): Promise<void> {
	sending.job = await pb.send<DispatchJob>('/api/announcements/reminder', { method: 'POST' });
	sending.dismissed = false;
	follow();
}

/** How many people with a place have had the reminder, and how many have not. */
export const reminderCounts = () =>
	pb.send<{ pending: number; sent: number }>('/api/announcements/reminder', { method: 'GET' });

/**
 * Sends one person's parked decision on its own and returns the status it
 * became. Refused (409) while a pile is going out, which may be about to mail
 * the same person.
 */
export const dispatchOne = (userId: string) =>
	pb.send<{ id: string; status: UsersStatusOptions }>(`/api/applications/${userId}/dispatch`, {
		method: 'POST'
	});

let watched = false;

/** Picks up a send already running, once per tab: after a reload, or from another reviewer. */
export async function watchDispatch(): Promise<void> {
	if (watched) return;
	watched = true;
	try {
		const job = await pb.send<DispatchJob | null>(ROUTE, { method: 'GET' });
		if (job?.running) {
			sending.job = job;
			sending.dismissed = false;
			follow();
		}
	} catch {
		watched = false;
	}
}
