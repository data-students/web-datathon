/**
 * Meals, from the staff scanner's side. One scan per person per meal; the
 * server (extensions/meals.go) is what actually enforces that.
 */

import { pb } from '$lib/utils/pocketbase';

export const MEAL_IDS = [
	'breakfast_sat',
	'lunch_sat',
	'snack_sat',
	'dinner_sat',
	'breakfast_sun',
	'lunch_sun'
] as const;

export type MealId = (typeof MEAL_IDS)[number];

/** Mirrors the times in extensions/meals.go, for the "not yet" message only —
 * the server is what actually decides whether a scan is too early. */
export const MEAL_OPENS_AT: Record<MealId, string> = {
	breakfast_sat: '2026-11-14T11:00:00+01:00',
	lunch_sat: '2026-11-14T14:00:00+01:00',
	snack_sat: '2026-11-14T17:00:00+01:00',
	dinner_sat: '2026-11-14T21:00:00+01:00',
	breakfast_sun: '2026-11-15T09:00:00+01:00',
	lunch_sun: '2026-11-15T13:00:00+01:00'
};

export interface MealScanResult {
	outcome: 'recorded' | 'already' | 'scheduled' | 'invalid';
	who: string;
	/** With `already`, when the first scan was. */
	at?: string;
}

export interface MealGuest {
	name: string;
	email: string;
	/** When they were served this meal, if they have been. */
	at?: string;
	diet?: string[];
	notes?: string;
}

export interface MealOverview {
	/** Everyone who scanned this meal. */
	scanned: MealGuest[];
	/** Every verified participant with a dietary need, whether served yet or not. */
	restrictions: MealGuest[];
}

export const mealsAdminSource = {
	/** `token` is what the participant's entry QR encodes. */
	scan(token: string, meal: MealId): Promise<MealScanResult> {
		return pb.send<MealScanResult>(`/api/meals/scan/${encodeURIComponent(token)}`, {
			method: 'POST',
			body: { meal }
		});
	},
	/** Names and dietary needs: admins only, same as the server endpoint. */
	overview(meal: MealId): Promise<MealOverview> {
		return pb.send<MealOverview>(`/api/meals/overview?meal=${encodeURIComponent(meal)}`, {
			method: 'GET'
		});
	}
};
