package extensions

import (
	"fmt"
	"slices"
	"testing"
)

// The same cases as frontend/src/lib/tickets/vrScores.test.ts.

type scoreBook struct{ n int }

func (b *scoreBook) add(slot, uid string, kills int, game string, attempt int, supersedes string) vrScore {
	b.n++
	reason := ""
	if supersedes != "" {
		reason = "typo"
	}
	return vrScore{ID: fmt.Sprintf("e%d", b.n), Slot: slot, UID: uid, Game: game, Attempt: attempt, Kills: kills, Reason: reason, Supersedes: supersedes}
}

func (b *scoreBook) round(slot, uid string, kills int) vrScore {
	return b.add(slot, uid, kills, vrGameRound, 1, "")
}

func TestVrRoundWinnerAndTiebreaks(t *testing.T) {
	b := &scoreBook{}
	e := []vrScore{b.round("s1", "ana", 9), b.round("s1", "bea", 12), b.round("s1", "carla", 4)}
	if r := vrRoundResult(e, "s1"); r.Kind != "winner" || r.UID != "bea" || r.Kills != 12 {
		t.Errorf("most kills: %+v", r)
	}
	if r := vrRoundResult(e, "s2"); r.Kind != "empty" {
		t.Errorf("empty slot: %+v", r)
	}

	e = []vrScore{b.round("s1", "ana", 12), b.round("s1", "bea", 12), b.round("s1", "carla", 4)}
	if r := vrRoundResult(e, "s1"); r.Kind != "tie" || !slices.Equal(r.UIDs, []string{"ana", "bea"}) || r.Attempt != 1 {
		t.Errorf("tie: %+v", r)
	}
	e = append(e, b.add("s1", "ana", 3, vrGameTiebreak, 1, ""))
	if r := vrRoundResult(e, "s1"); r.Kind != "tie" {
		t.Error("one score is not a result")
	}
	e = append(e, b.add("s1", "bea", 3, vrGameTiebreak, 1, ""))
	if r := vrRoundResult(e, "s1"); r.Kind != "tie" || r.Attempt != 2 {
		t.Errorf("tied again: %+v", r)
	}
	e = append(e, b.add("s1", "ana", 2, vrGameTiebreak, 2, ""), b.add("s1", "bea", 5, vrGameTiebreak, 2, ""))
	if r := vrRoundResult(e, "s1"); r.Kind != "winner" || r.UID != "bea" || r.Kills != 12 || r.Tiebreaks != 2 {
		t.Errorf("second tiebreak: %+v", r)
	}
}

// Lucía's example: Ana 12, Bea 12 (Bea wins the tiebreak 5-3), Carla 12 in another slot.
func TestVrTiebreakKillsNeverCount(t *testing.T) {
	b := &scoreBook{}
	e := []vrScore{
		b.round("s1", "ana", 12), b.round("s1", "bea", 12),
		b.add("s1", "ana", 3, vrGameTiebreak, 1, ""), b.add("s1", "bea", 5, vrGameTiebreak, 1, ""),
	}
	if g := vrGlobalResult(e, nil); g.Kind != "winner" || g.UID != "bea" || g.Kills != 12 || g.Via != "round" {
		t.Errorf("one slot: %+v", g)
	}
	e = append(e, b.round("s2", "carla", 12))
	if g := vrGlobalResult(e, nil); g.Kind != "final-needed" || !slices.Equal(g.UIDs, []string{"ana", "bea", "carla"}) || g.Stale {
		t.Errorf("across slots: %+v", g)
	}
}

func TestVrGlobalMostKillsOrRoundWinner(t *testing.T) {
	b := &scoreBook{}
	e := []vrScore{b.round("s1", "ana", 10), b.round("s2", "bea", 14), b.round("s3", "carla", 7)}
	if g := vrGlobalResult(e, nil); g.Kind != "winner" || g.UID != "bea" || g.Via != "kills" {
		t.Errorf("most kills: %+v", g)
	}
	if g := vrGlobalResult(nil, nil); g.Kind != "empty" {
		t.Errorf("empty: %+v", g)
	}
	same := []vrScore{b.round("s1", "ana", 14), b.round("s1", "bea", 14), b.round("s2", "carla", 9)}
	if g := vrGlobalResult(same, nil); g.Kind != "round-tie" || g.Slot != "s1" || !slices.Equal(g.UIDs, []string{"ana", "bea"}) {
		t.Errorf("same slot: %+v", g)
	}
}

func TestVrFinalAcrossSlots(t *testing.T) {
	b := &scoreBook{}
	e := []vrScore{b.round("s1", "ana", 14), b.round("s2", "bea", 14), b.round("s3", "carla", 14)}
	tied := []string{"ana", "bea", "carla"}
	if g := vrGlobalResult(e, &vrFinalCall{Candidates: tied, Responses: map[string]string{"ana": "accepted"}}); g.Kind != "awaiting" || !slices.Equal(g.UIDs, []string{"bea", "carla"}) {
		t.Errorf("awaiting: %+v", g)
	}
	all := &vrFinalCall{Candidates: tied, Responses: map[string]string{"ana": "accepted", "bea": "accepted", "carla": "accepted"}}
	if g := vrGlobalResult(e, all); g.Kind != "final-game" || g.Attempt != 1 || !slices.Equal(g.UIDs, tied) {
		t.Errorf("all accept: %+v", g)
	}
	played := append(slices.Clone(e),
		b.add(vrFinalSlot, "ana", 6, vrGameFinal, 1, ""),
		b.add(vrFinalSlot, "bea", 6, vrGameFinal, 1, ""),
		b.add(vrFinalSlot, "carla", 2, vrGameFinal, 1, ""))
	if g := vrGlobalResult(played, all); g.Kind != "final-game" || g.Attempt != 2 || !slices.Equal(g.UIDs, []string{"ana", "bea"}) {
		t.Errorf("tied final: %+v", g)
	}
	played = append(played, b.add(vrFinalSlot, "ana", 1, vrGameFinal, 2, ""), b.add(vrFinalSlot, "bea", 4, vrGameFinal, 2, ""))
	if g := vrGlobalResult(played, all); g.Kind != "winner" || g.UID != "bea" || g.Via != "final" {
		t.Errorf("final won: %+v", g)
	}
}

func TestVrFinalDeclined(t *testing.T) {
	b := &scoreBook{}
	e := []vrScore{b.round("s1", "ana", 14), b.round("s2", "bea", 14), b.round("s3", "carla", 14)}
	one := &vrFinalCall{Candidates: []string{"carla", "bea", "ana"}, Responses: map[string]string{"ana": "declined", "bea": "accepted", "carla": "declined"}}
	if g := vrGlobalResult(e, one); g.Kind != "winner" || g.UID != "bea" || g.Via != "only-accepted" {
		t.Errorf("all but one decline: %+v", g)
	}
	two := []vrScore{b.round("s1", "ana", 14), b.round("s2", "bea", 14)}
	none := &vrFinalCall{Candidates: []string{"ana", "bea"}, Responses: map[string]string{"ana": "declined", "bea": "declined"}}
	if g := vrGlobalResult(two, none); g.Kind != "staff-decides" {
		t.Errorf("all decline: %+v", g)
	}
	none.DecisionUID = "ana"
	if g := vrGlobalResult(two, none); g.Kind != "winner" || g.UID != "ana" || g.Via != "staff" {
		t.Errorf("staff decided: %+v", g)
	}
}

func TestVrScoreCorrection(t *testing.T) {
	b := &scoreBook{}
	typo := b.round("s1", "ana", 41)
	e := []vrScore{typo, b.round("s2", "bea", 14)}
	if g := vrGlobalResult(e, nil); g.UID != "ana" {
		t.Fatalf("before: %+v", g)
	}
	fixed := b.add("s1", "ana", 14, vrGameRound, 1, typo.ID)
	e = append(e, fixed)
	if got := vrCurrentScores(e); len(got) != 2 || got[1].ID != fixed.ID {
		t.Errorf("current: %+v", got)
	}
	if g := vrGlobalResult(e, &vrFinalCall{Candidates: []string{"bea", "carla"}}); g.Kind != "final-needed" || !g.Stale {
		t.Errorf("stale final: %+v", g)
	}
}

func TestVrCheckScore(t *testing.T) {
	b := &scoreBook{}
	e := []vrScore{b.round("s1", "ana", 12), b.round("s1", "bea", 12)}
	inSlot := func(slot, uid string) bool { return slot == "s1" && uid != "nobody" }
	entry := func(uid, game string, kills int, supersedes, reason string) vrScore {
		return vrScore{Slot: "s1", UID: uid, Game: game, Attempt: 1, Kills: kills, Supersedes: supersedes, Reason: reason}
	}
	cases := []struct {
		name   string
		entry  vrScore
		closed bool
		want   string
	}{
		{"checked in", entry("carla", vrGameRound, 3, "", ""), false, ""},
		{"no-show counts as 0", entry("nobody", vrGameRound, 3, "", ""), false, "not-checked-in"},
		{"negative", entry("carla", vrGameRound, -1, "", ""), false, "bad-kills"},
		{"twice", entry("ana", vrGameRound, 3, "", ""), false, "not-in-play"},
		{"tied play the tiebreak", entry("ana", vrGameTiebreak, 3, "", ""), false, ""},
		{"untied do not", entry("carla", vrGameTiebreak, 3, "", ""), false, "not-in-play"},
		{"correction needs a reason", entry("ana", vrGameRound, 3, e[0].ID, ""), false, "reason-required"},
		{"correction", entry("ana", vrGameRound, 3, e[0].ID, "typo"), false, ""},
		{"closed", entry("carla", vrGameRound, 3, "", ""), true, "closed"},
	}
	for _, c := range cases {
		if got := vrCheckScore(e, c.entry, inSlot, nil, c.closed); got != c.want {
			t.Errorf("%s: got %q, want %q", c.name, got, c.want)
		}
	}
}

func TestVrCanClose(t *testing.T) {
	b := &scoreBook{}
	e := []vrScore{b.round("s1", "ana", 14), b.round("s2", "bea", 9)}
	if !vrCanClose(e, nil, true) || vrCanClose(e, nil, false) {
		t.Error("a winner and every slot over")
	}
	if vrCanClose([]vrScore{b.round("s1", "ana", 9), b.round("s2", "bea", 9)}, nil, true) {
		t.Error("an open tie cannot close")
	}
}
