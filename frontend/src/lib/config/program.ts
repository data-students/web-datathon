/**
 * Sunday's programme as the landing shows it (docs/PLAN_DIA_D_V2.md §0).
 *
 * The hours that the tickets and the missions also use are read from them,
 * not typed again: the end of the ticket window is the submissions' last call,
 * the presentations start at PITCH_START, and the ceremony is the `ceremonia`
 * mission's hour. Only breakfast, lunch and the end of the demos live here.
 * Free of `$lib` and `$env` imports so `bun test` can load it.
 */

import { MISSIONS } from '../missions/missions';
import { PITCH_START, REGISTRATION_CLOSE } from '../tickets/pitch';

export type ProgramKey = 'breakfast' | 'submissions' | 'lunch' | 'demos' | 'ceremony';

export interface ProgramItem {
	key: ProgramKey;
	/** ISO 8601, Barcelona time. */
	from: string;
	until?: string;
}

// TODO(dia-D): change them in docs/DATOS_DIA_D.md first.
const BREAKFAST = '2026-11-15T09:00:00+01:00';
const LUNCH = '2026-11-15T13:00:00+01:00';
const DEMOS_END = '2026-11-15T17:00:00+01:00';

const ceremony = MISSIONS.find((m) => m.id === 'ceremonia')!.scheduledAt;

export const SUNDAY_PROGRAM: readonly ProgramItem[] = [
	{ key: 'breakfast', from: BREAKFAST },
	{ key: 'submissions', from: REGISTRATION_CLOSE },
	{ key: 'lunch', from: LUNCH },
	{ key: 'demos', from: PITCH_START, until: DEMOS_END },
	{ key: 'ceremony', from: ceremony }
];
