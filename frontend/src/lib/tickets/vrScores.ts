/**
 * VR scoring: who wins each slot, and who takes the special prize at the end.
 *
 * - A slot (round) goes to whoever has the most kills in its normal game. A
 *   tie is settled there and then with an extra game (`tiebreak`), as many
 *   attempts as it takes. Winning a round earns nothing by itself.
 * - The special prize goes to the most kills over every slot, counting only
 *   normal games: a tiebreak is an extra game only the tied got to play, so
 *   it never adds to the total.
 * - Tied at the top within one slot: they already played each other, so the
 *   winner of that round takes it. Tied across slots: a final for all of them.
 *   Whoever declines is out; if one accepts, they win; if nobody does, staff
 *   decide and say why.
 *
 * Entries are never edited: a correction is a new entry that supersedes the
 * old one, with a reason, so the history of who wrote what stays.
 *
 * Free of `$lib` imports so `bun test` can load it. The same rules, with the
 * same test cases, are in backend/extensions/vr_scores_rules.go.
 */

export type Game = 'round' | 'tiebreak' | 'final';

/** The slot id a final's entries are filed under: a final is not in any slot. */
export const FINAL_SLOT = 'final';

export const MAX_KILLS = 999;

export interface ScoreEntry {
	id: string;
	slot: string;
	uid: string;
	game: Game;
	/** 1 for the normal game; tiebreaks and finals count up when they tie again. */
	attempt: number;
	kills: number;
	/** Staff email. */
	enteredBy: string;
	at: string;
	/** Required for a correction. */
	reason: string;
	/** The entry this one corrects, or null. */
	supersedes: string | null;
}

/** The entries in force: every one nobody has corrected. */
export function current(entries: readonly ScoreEntry[]): ScoreEntry[] {
	const replaced = new Set(entries.map((e) => e.supersedes).filter(Boolean));
	return entries.filter((e) => !replaced.has(e.id));
}

/** Every version of one score, oldest first: what staff read when checking a correction. */
export function history(entries: readonly ScoreEntry[], id: string): ScoreEntry[] {
	const byId = new Map(entries.map((e) => [e.id, e]));
	const chain: ScoreEntry[] = [];
	for (let e = byId.get(id); e; e = e.supersedes ? byId.get(e.supersedes) : undefined) {
		chain.unshift(e);
	}
	return chain;
}

const top = (rows: readonly ScoreEntry[]) => {
	const best = Math.max(...rows.map((r) => r.kills));
	return { best, uids: rows.filter((r) => r.kills === best).map((r) => r.uid) };
};

export type Playoff =
	| { kind: 'winner'; uid: string; attempts: number }
	/** These still have to play `game` number `attempt`. */
	| { kind: 'tie'; uids: string[]; attempt: number };

/**
 * Settles a tie with extra games: every contender plays attempt 1; those at
 * the top of it go on to attempt 2, and so on, until one is left. An attempt
 * only counts once every contender in it has a score.
 */
function playoff(
	rows: readonly ScoreEntry[],
	game: Game,
	slot: string,
	contenders: readonly string[]
): Playoff {
	let still = [...contenders].sort();
	for (let attempt = 1; ; attempt++) {
		const these = rows.filter(
			(r) => r.game === game && r.slot === slot && r.attempt === attempt && still.includes(r.uid)
		);
		if (new Set(these.map((r) => r.uid)).size < still.length) {
			return { kind: 'tie', uids: still, attempt };
		}
		still = top(these).uids.sort();
		if (still.length === 1) return { kind: 'winner', uid: still[0], attempts: attempt };
	}
}

export type RoundResult =
	| { kind: 'empty' }
	| { kind: 'winner'; uid: string; kills: number; tiebreaks: number }
	| { kind: 'tie'; uids: string[]; kills: number; attempt: number };

/** Who wins one slot. */
export function roundResult(entries: readonly ScoreEntry[], slot: string): RoundResult {
	const rows = current(entries);
	const normal = rows.filter((r) => r.slot === slot && r.game === 'round');
	if (normal.length === 0) return { kind: 'empty' };
	const { best, uids } = top(normal);
	if (uids.length === 1) return { kind: 'winner', uid: uids[0], kills: best, tiebreaks: 0 };
	const p = playoff(rows, 'tiebreak', slot, uids);
	return p.kind === 'winner'
		? { kind: 'winner', uid: p.uid, kills: best, tiebreaks: p.attempts }
		: { kind: 'tie', uids: p.uids, kills: best, attempt: p.attempt };
}

/** A final staff have called: who was asked, what each said, and staff's call if nobody came. */
export interface VrFinal {
	candidates: string[];
	responses: Record<string, 'accepted' | 'declined'>;
	/** Only when nobody accepted. */
	decision: { uid: string; reason: string; by: string } | null;
}

export type GlobalResult =
	| { kind: 'empty' }
	| {
			kind: 'winner';
			uid: string;
			kills: number;
			/** How it was settled. */
			via: 'kills' | 'round' | 'final' | 'only-accepted' | 'staff';
	  }
	/** Tied within one slot, whose own tiebreak is still to be played. */
	| { kind: 'round-tie'; slot: string; uids: string[]; kills: number }
	/** Tied across slots: call a final for these. `stale` when one was called for others. */
	| { kind: 'final-needed'; uids: string[]; kills: number; stale: boolean }
	/** Called; still waiting to hear from these. */
	| { kind: 'awaiting'; uids: string[]; kills: number }
	/** Nobody accepted: staff choose, with a reason. */
	| { kind: 'staff-decides'; uids: string[]; kills: number }
	/** Two or more accepted: these play final number `attempt`. */
	| { kind: 'final-game'; uids: string[]; kills: number; attempt: number };

/**
 * Who takes the special prize. Only normal games count. Somebody with a normal
 * game in two slots (staff moved them) keeps their best one.
 */
export function globalResult(entries: readonly ScoreEntry[], final: VrFinal | null): GlobalResult {
	const rows = current(entries);
	const best = new Map<string, ScoreEntry>();
	for (const r of rows) {
		if (r.game !== 'round') continue;
		const kept = best.get(r.uid);
		if (!kept || r.kills > kept.kills) best.set(r.uid, r);
	}
	if (best.size === 0) return { kind: 'empty' };

	const { best: kills, uids } = top([...best.values()]);
	const tied = uids.sort();
	if (tied.length === 1) return { kind: 'winner', uid: tied[0], kills, via: 'kills' };

	const slots = new Set(tied.map((uid) => best.get(uid)!.slot));
	if (slots.size === 1) {
		const [slot] = slots;
		const round = roundResult(rows, slot);
		// The slot's top is the overall top, so the round's tie is this one.
		if (round.kind === 'winner') return { kind: 'winner', uid: round.uid, kills, via: 'round' };
		return { kind: 'round-tie', slot, uids: tied, kills };
	}

	const same =
		final !== null &&
		final.candidates.length === tied.length &&
		[...final.candidates].sort().every((uid, k) => uid === tied[k]);
	if (!same) return { kind: 'final-needed', uids: tied, kills, stale: final !== null };

	const waiting = tied.filter((uid) => !final.responses[uid]);
	if (waiting.length > 0) return { kind: 'awaiting', uids: waiting, kills };

	const accepted = tied.filter((uid) => final.responses[uid] === 'accepted');
	if (accepted.length === 0) {
		const pick = final.decision;
		return pick && tied.includes(pick.uid)
			? { kind: 'winner', uid: pick.uid, kills, via: 'staff' }
			: { kind: 'staff-decides', uids: tied, kills };
	}
	if (accepted.length === 1) {
		return { kind: 'winner', uid: accepted[0], kills, via: 'only-accepted' };
	}
	const p = playoff(rows, 'final', FINAL_SLOT, accepted);
	return p.kind === 'winner'
		? { kind: 'winner', uid: p.uid, kills, via: 'final' }
		: { kind: 'final-game', uids: p.uids, kills, attempt: p.attempt };
}

export type EntryRefusal =
	| 'bad-kills'
	| 'reason-required'
	| 'not-checked-in'
	| 'not-in-play'
	| 'closed'
	| 'not-found';

/**
 * Whether staff may write this score. A normal game is only for somebody
 * checked in on that slot — a no-show has no score, which is 0. A tiebreak or
 * a final only for whoever is still playing it. With the result closed nothing
 * is written until it is reopened, with a reason.
 */
export function checkEntry(
	entries: readonly ScoreEntry[],
	entry: Pick<ScoreEntry, 'slot' | 'uid' | 'game' | 'attempt' | 'kills' | 'reason' | 'supersedes'>,
	checkedIn: (slot: string, uid: string) => boolean,
	final: VrFinal | null,
	closed: boolean
): EntryRefusal | null {
	if (closed) return 'closed';
	if (!Number.isInteger(entry.kills) || entry.kills < 0 || entry.kills > MAX_KILLS) {
		return 'bad-kills';
	}
	if (entry.supersedes !== null) {
		const old = current(entries).find((e) => e.id === entry.supersedes);
		if (!old) return 'not-found';
		if (!entry.reason.trim()) return 'reason-required';
		// A correction changes the number, never whose game it was.
		if (old.slot !== entry.slot || old.uid !== entry.uid || old.game !== entry.game) {
			return 'not-found';
		}
		if (old.attempt !== entry.attempt) return 'not-found';
		return null;
	}
	const rows = current(entries);
	const already = rows.some(
		(r) =>
			r.slot === entry.slot &&
			r.uid === entry.uid &&
			r.game === entry.game &&
			r.attempt === entry.attempt
	);
	// One score per game: a second one is a correction.
	if (already) return 'not-in-play';
	if (entry.game === 'round') {
		return entry.attempt === 1 && checkedIn(entry.slot, entry.uid) ? null : 'not-checked-in';
	}
	if (entry.game === 'tiebreak') {
		const round = roundResult(rows, entry.slot);
		return round.kind === 'tie' && round.attempt === entry.attempt && round.uids.includes(entry.uid)
			? null
			: 'not-in-play';
	}
	const global = globalResult(rows, final);
	return entry.slot === FINAL_SLOT &&
		global.kind === 'final-game' &&
		global.attempt === entry.attempt &&
		global.uids.includes(entry.uid)
		? null
		: 'not-in-play';
}

/** Closing the result: only once every slot is over and nothing is left to settle. */
export function canClose(
	entries: readonly ScoreEntry[],
	final: VrFinal | null,
	slotsOver: boolean
): boolean {
	return slotsOver && globalResult(entries, final).kind === 'winner';
}
