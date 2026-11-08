// Run with `bun test src/lib/tickets` from frontend/.
// backend/extensions/vr_scores_rules_test.go repeats these cases.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	FINAL_SLOT,
	canClose,
	checkEntry,
	current,
	globalResult,
	history,
	roundResult,
	type Game,
	type ScoreEntry,
	type VrFinal
} from './vrScores';

let n = 0;
const score = (
	slot: string,
	uid: string,
	kills: number,
	game: Game = 'round',
	attempt = 1,
	supersedes: string | null = null
): ScoreEntry => ({
	id: `e${++n}`,
	slot,
	uid,
	game,
	attempt,
	kills,
	enteredBy: 'staff@datathon.test',
	at: new Date(Date.UTC(2026, 10, 14, 16, 0, n)).toISOString(),
	reason: supersedes ? 'typo' : '',
	supersedes
});
const final = (
	candidates: string[],
	responses: VrFinal['responses'] = {},
	decision: VrFinal['decision'] = null
): VrFinal => ({ candidates, responses, decision });

test('a round goes to the most kills', () => {
	const e = [score('s1', 'ana', 9), score('s1', 'bea', 12), score('s1', 'carla', 4)];
	assert.deepEqual(roundResult(e, 's1'), { kind: 'winner', uid: 'bea', kills: 12, tiebreaks: 0 });
	assert.deepEqual(roundResult(e, 's2'), { kind: 'empty' });
});

test('a tied round asks for a tiebreak, then another if they tie again', () => {
	const e = [score('s1', 'ana', 12), score('s1', 'bea', 12), score('s1', 'carla', 4)];
	assert.deepEqual(roundResult(e, 's1'), {
		kind: 'tie',
		uids: ['ana', 'bea'],
		kills: 12,
		attempt: 1
	});
	e.push(score('s1', 'ana', 3, 'tiebreak', 1));
	assert.equal(roundResult(e, 's1').kind, 'tie', 'one score is not a result');
	e.push(score('s1', 'bea', 3, 'tiebreak', 1));
	assert.deepEqual(roundResult(e, 's1'), {
		kind: 'tie',
		uids: ['ana', 'bea'],
		kills: 12,
		attempt: 2
	});
	e.push(score('s1', 'ana', 2, 'tiebreak', 2), score('s1', 'bea', 5, 'tiebreak', 2));
	assert.deepEqual(roundResult(e, 's1'), { kind: 'winner', uid: 'bea', kills: 12, tiebreaks: 2 });
});

// Lucía's example: Ana 12, Bea 12 (Bea wins the tiebreak 5-3), Carla 12 in another slot.
test('tiebreak kills never count for the special prize', () => {
	const e = [
		score('s1', 'ana', 12),
		score('s1', 'bea', 12),
		score('s1', 'ana', 3, 'tiebreak'),
		score('s1', 'bea', 5, 'tiebreak')
	];
	assert.equal(roundResult(e, 's1').kind, 'winner');
	// Alone at the top of one slot: the round's winner takes it, no final.
	assert.deepEqual(globalResult(e, null), { kind: 'winner', uid: 'bea', kills: 12, via: 'round' });
	e.push(score('s2', 'carla', 12));
	assert.deepEqual(globalResult(e, null), {
		kind: 'final-needed',
		uids: ['ana', 'bea', 'carla'],
		kills: 12,
		stale: false
	});
});

test('the special prize: most kills, or the round winner when tied in one slot', () => {
	const e = [score('s1', 'ana', 10), score('s2', 'bea', 14), score('s3', 'carla', 7)];
	assert.deepEqual(globalResult(e, null), { kind: 'winner', uid: 'bea', kills: 14, via: 'kills' });
	assert.deepEqual(globalResult([], null), { kind: 'empty' });
	const same = [score('s1', 'ana', 14), score('s1', 'bea', 14), score('s2', 'carla', 9)];
	assert.deepEqual(globalResult(same, null), {
		kind: 'round-tie',
		slot: 's1',
		uids: ['ana', 'bea'],
		kills: 14
	});
});

test('tied across slots: a final, and whoever declines is out', () => {
	const e = [score('s1', 'ana', 14), score('s2', 'bea', 14), score('s3', 'carla', 14)];
	const tied = ['ana', 'bea', 'carla'];
	assert.equal(globalResult(e, null).kind, 'final-needed');
	assert.deepEqual(globalResult(e, final(tied, { ana: 'accepted' })), {
		kind: 'awaiting',
		uids: ['bea', 'carla'],
		kills: 14
	});

	// Everybody accepts: they play, until one is left.
	const all = final(tied, { ana: 'accepted', bea: 'accepted', carla: 'accepted' });
	assert.deepEqual(globalResult(e, all), {
		kind: 'final-game',
		uids: tied,
		kills: 14,
		attempt: 1
	});
	const played = [
		...e,
		score(FINAL_SLOT, 'ana', 6, 'final'),
		score(FINAL_SLOT, 'bea', 6, 'final'),
		score(FINAL_SLOT, 'carla', 2, 'final')
	];
	assert.deepEqual(globalResult(played, all), {
		kind: 'final-game',
		uids: ['ana', 'bea'],
		kills: 14,
		attempt: 2
	});
	played.push(score(FINAL_SLOT, 'ana', 1, 'final', 2), score(FINAL_SLOT, 'bea', 4, 'final', 2));
	assert.deepEqual(globalResult(played, all), {
		kind: 'winner',
		uid: 'bea',
		kills: 14,
		via: 'final'
	});
});

test('everybody but one declines: the one who accepted wins', () => {
	const e = [score('s1', 'ana', 14), score('s2', 'bea', 14), score('s3', 'carla', 14)];
	const f = final(['ana', 'bea', 'carla'], {
		ana: 'declined',
		bea: 'accepted',
		carla: 'declined'
	});
	assert.deepEqual(globalResult(e, f), {
		kind: 'winner',
		uid: 'bea',
		kills: 14,
		via: 'only-accepted'
	});
	// Two people, one declines: the prize goes to the other.
	const two = [score('s1', 'ana', 9), score('s2', 'bea', 9)];
	assert.equal(
		globalResult(two, final(['ana', 'bea'], { ana: 'declined', bea: 'accepted' })).kind,
		'winner'
	);
});

test('everybody declines: staff decide, with a reason', () => {
	const e = [score('s1', 'ana', 14), score('s2', 'bea', 14)];
	const none = final(['ana', 'bea'], { ana: 'declined', bea: 'declined' });
	assert.deepEqual(globalResult(e, none), {
		kind: 'staff-decides',
		uids: ['ana', 'bea'],
		kills: 14
	});
	const decided = { ...none, decision: { uid: 'ana', reason: 'draw', by: 'staff@datathon.test' } };
	assert.deepEqual(globalResult(e, decided), {
		kind: 'winner',
		uid: 'ana',
		kills: 14,
		via: 'staff'
	});
});

test('a correction supersedes, keeps the history and can change the result', () => {
	const typo = score('s1', 'ana', 41);
	const e = [typo, score('s2', 'bea', 14)];
	assert.equal((globalResult(e, null) as { uid: string }).uid, 'ana');
	const fixed = score('s1', 'ana', 14, 'round', 1, typo.id);
	e.push(fixed);
	assert.deepEqual(
		current(e).map((x) => x.id),
		[e[1].id, fixed.id]
	);
	assert.deepEqual(
		history(e, fixed.id).map((x) => x.kills),
		[41, 14]
	);
	// Now tied across slots, and a final called for others reads as stale.
	assert.deepEqual(globalResult(e, final(['bea', 'carla'])), {
		kind: 'final-needed',
		uids: ['ana', 'bea'],
		kills: 14,
		stale: true
	});
});

test('who may be scored: checked in, still in play, not closed', () => {
	const e = [score('s1', 'ana', 12), score('s1', 'bea', 12)];
	const inSlot = (slot: string, uid: string) => slot === 's1' && uid !== 'nobody';
	const entry = (over: Partial<ScoreEntry>) => ({
		slot: 's1',
		uid: 'carla',
		game: 'round' as Game,
		attempt: 1,
		kills: 3,
		reason: '',
		supersedes: null,
		...over
	});
	assert.equal(checkEntry(e, entry({}), inSlot, null, false), null);
	// A no-show has no ticket checked in: nothing to score, it counts as 0.
	assert.equal(checkEntry(e, entry({ uid: 'nobody' }), inSlot, null, false), 'not-checked-in');
	assert.equal(checkEntry(e, entry({ kills: -1 }), inSlot, null, false), 'bad-kills');
	assert.equal(checkEntry(e, entry({ kills: 2.5 }), inSlot, null, false), 'bad-kills');
	assert.equal(checkEntry(e, entry({ uid: 'ana' }), inSlot, null, false), 'not-in-play');
	assert.equal(
		checkEntry(e, entry({ uid: 'ana', game: 'tiebreak' }), inSlot, null, false),
		null,
		'the tied play the tiebreak'
	);
	assert.equal(
		checkEntry(e, entry({ uid: 'carla', game: 'tiebreak' }), inSlot, null, false),
		'not-in-play'
	);
	assert.equal(
		checkEntry(e, entry({ uid: 'ana', supersedes: e[0].id }), inSlot, null, false),
		null,
		'a correction without a reason is fine'
	);
	assert.equal(
		checkEntry(e, entry({ uid: 'ana', supersedes: e[0].id, reason: 'typo' }), inSlot, null, false),
		null
	);
	assert.equal(checkEntry(e, entry({}), inSlot, null, true), 'closed');
});

test('closing waits for a winner and for every slot to be over', () => {
	const e = [score('s1', 'ana', 14), score('s2', 'bea', 9)];
	assert.equal(canClose(e, null, true), true);
	assert.equal(canClose(e, null, false), false);
	assert.equal(canClose([score('s1', 'ana', 9), score('s2', 'bea', 9)], null, true), false);
});
