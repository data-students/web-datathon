package extensions

import (
	"slices"
	"strings"
)

// VR scoring: who wins each slot, and who takes the special prize at the end.
// Mirrors frontend/src/lib/tickets/vrScores.ts, whose header has the rules in
// full; vr_scores_rules_test.go repeats its cases.
//
// Only the rules are here. Storing scores needs the collections proposed in
// docs/DB_CHANGES_PROPUESTOS.md ("Cambios A2"), not created yet, so nothing
// registers an endpoint for them.

const (
	vrGameRound    = "round"
	vrGameTiebreak = "tiebreak"
	vrGameFinal    = "final"
	// vrFinalSlot is what a final's entries are filed under: it is in no slot.
	vrFinalSlot = "final"
	vrMaxKills  = 999
)

type vrScore struct {
	ID         string
	Slot       string
	UID        string
	Game       string
	Attempt    int
	Kills      int
	Reason     string
	Supersedes string
}

// vrCurrentScores are the entries in force: every one nobody has corrected.
func vrCurrentScores(entries []vrScore) []vrScore {
	replaced := map[string]bool{}
	for _, e := range entries {
		if e.Supersedes != "" {
			replaced[e.Supersedes] = true
		}
	}
	out := []vrScore{}
	for _, e := range entries {
		if !replaced[e.ID] {
			out = append(out, e)
		}
	}
	return out
}

func vrTop(rows []vrScore) (int, []string) {
	best := -1
	for _, r := range rows {
		best = max(best, r.Kills)
	}
	uids := []string{}
	for _, r := range rows {
		if r.Kills == best {
			uids = append(uids, r.UID)
		}
	}
	slices.Sort(uids)
	return best, uids
}

type vrPlayoff struct {
	// "winner" or "tie".
	Kind     string
	UID      string
	UIDs     []string
	Attempts int
	Attempt  int
}

// vrPlayoffOf settles a tie with extra games: every contender plays attempt 1;
// those at the top of it go on to attempt 2, until one is left. An attempt only
// counts once every contender in it has a score.
func vrPlayoffOf(rows []vrScore, game, slot string, contenders []string) vrPlayoff {
	still := slices.Sorted(slices.Values(contenders))
	for attempt := 1; ; attempt++ {
		var these []vrScore
		seen := map[string]bool{}
		for _, r := range rows {
			if r.Game == game && r.Slot == slot && r.Attempt == attempt && slices.Contains(still, r.UID) {
				these = append(these, r)
				seen[r.UID] = true
			}
		}
		if len(seen) < len(still) {
			return vrPlayoff{Kind: "tie", UIDs: still, Attempt: attempt}
		}
		_, still = vrTop(these)
		if len(still) == 1 {
			return vrPlayoff{Kind: "winner", UID: still[0], Attempts: attempt}
		}
	}
}

type vrRound struct {
	// "empty", "winner" or "tie".
	Kind      string
	UID       string
	UIDs      []string
	Kills     int
	Tiebreaks int
	Attempt   int
}

// vrRoundResult is who wins one slot.
func vrRoundResult(entries []vrScore, slot string) vrRound {
	rows := vrCurrentScores(entries)
	var normal []vrScore
	for _, r := range rows {
		if r.Slot == slot && r.Game == vrGameRound {
			normal = append(normal, r)
		}
	}
	if len(normal) == 0 {
		return vrRound{Kind: "empty"}
	}
	best, uids := vrTop(normal)
	if len(uids) == 1 {
		return vrRound{Kind: "winner", UID: uids[0], Kills: best}
	}
	p := vrPlayoffOf(rows, vrGameTiebreak, slot, uids)
	if p.Kind == "winner" {
		return vrRound{Kind: "winner", UID: p.UID, Kills: best, Tiebreaks: p.Attempts}
	}
	return vrRound{Kind: "tie", UIDs: p.UIDs, Kills: best, Attempt: p.Attempt}
}

type vrFinalCall struct {
	Candidates []string
	// uid → "accepted" or "declined".
	Responses map[string]string
	// Staff's pick, only when nobody accepted.
	DecisionUID string
}

type vrGlobal struct {
	// "empty", "winner", "round-tie", "final-needed", "awaiting",
	// "staff-decides" or "final-game".
	Kind    string
	UID     string
	UIDs    []string
	Kills   int
	Via     string
	Slot    string
	Stale   bool
	Attempt int
}

// vrGlobalResult is who takes the special prize. Only normal games count;
// somebody with a normal game in two slots keeps their best one.
func vrGlobalResult(entries []vrScore, final *vrFinalCall) vrGlobal {
	rows := vrCurrentScores(entries)
	best := map[string]vrScore{}
	for _, r := range rows {
		if r.Game != vrGameRound {
			continue
		}
		if kept, ok := best[r.UID]; !ok || r.Kills > kept.Kills {
			best[r.UID] = r
		}
	}
	if len(best) == 0 {
		return vrGlobal{Kind: "empty"}
	}
	var tops []vrScore
	for _, r := range best {
		tops = append(tops, r)
	}
	kills, tied := vrTop(tops)
	if len(tied) == 1 {
		return vrGlobal{Kind: "winner", UID: tied[0], Kills: kills, Via: "kills"}
	}

	slots := map[string]bool{}
	for _, uid := range tied {
		slots[best[uid].Slot] = true
	}
	if len(slots) == 1 {
		slot := best[tied[0]].Slot
		if round := vrRoundResult(rows, slot); round.Kind == "winner" {
			return vrGlobal{Kind: "winner", UID: round.UID, Kills: kills, Via: "round"}
		}
		return vrGlobal{Kind: "round-tie", Slot: slot, UIDs: tied, Kills: kills}
	}

	if final == nil || !slices.Equal(slices.Sorted(slices.Values(final.Candidates)), tied) {
		return vrGlobal{Kind: "final-needed", UIDs: tied, Kills: kills, Stale: final != nil}
	}
	var waiting, accepted []string
	for _, uid := range tied {
		switch final.Responses[uid] {
		case "":
			waiting = append(waiting, uid)
		case "accepted":
			accepted = append(accepted, uid)
		}
	}
	if len(waiting) > 0 {
		return vrGlobal{Kind: "awaiting", UIDs: waiting, Kills: kills}
	}
	switch len(accepted) {
	case 0:
		if slices.Contains(tied, final.DecisionUID) {
			return vrGlobal{Kind: "winner", UID: final.DecisionUID, Kills: kills, Via: "staff"}
		}
		return vrGlobal{Kind: "staff-decides", UIDs: tied, Kills: kills}
	case 1:
		return vrGlobal{Kind: "winner", UID: accepted[0], Kills: kills, Via: "only-accepted"}
	}
	p := vrPlayoffOf(rows, vrGameFinal, vrFinalSlot, accepted)
	if p.Kind == "winner" {
		return vrGlobal{Kind: "winner", UID: p.UID, Kills: kills, Via: "final"}
	}
	return vrGlobal{Kind: "final-game", UIDs: p.UIDs, Kills: kills, Attempt: p.Attempt}
}

// vrCheckScore is whether staff may write this score, or why not. Mirrors
// checkEntry in vrScores.ts.
func vrCheckScore(entries []vrScore, entry vrScore, checkedIn func(slot, uid string) bool, final *vrFinalCall, closed bool) string {
	if closed {
		return "closed"
	}
	if entry.Kills < 0 || entry.Kills > vrMaxKills {
		return "bad-kills"
	}
	rows := vrCurrentScores(entries)
	if entry.Supersedes != "" {
		i := slices.IndexFunc(rows, func(r vrScore) bool { return r.ID == entry.Supersedes })
		if i < 0 {
			return "not-found"
		}
		if strings.TrimSpace(entry.Reason) == "" {
			return "reason-required"
		}
		old := rows[i]
		// A correction changes the number, never whose game it was.
		if old.Slot != entry.Slot || old.UID != entry.UID || old.Game != entry.Game || old.Attempt != entry.Attempt {
			return "not-found"
		}
		return ""
	}
	for _, r := range rows {
		if r.Slot == entry.Slot && r.UID == entry.UID && r.Game == entry.Game && r.Attempt == entry.Attempt {
			return "not-in-play"
		}
	}
	switch entry.Game {
	case vrGameRound:
		if entry.Attempt == 1 && checkedIn(entry.Slot, entry.UID) {
			return ""
		}
		return "not-checked-in"
	case vrGameTiebreak:
		round := vrRoundResult(rows, entry.Slot)
		if round.Kind == "tie" && round.Attempt == entry.Attempt && slices.Contains(round.UIDs, entry.UID) {
			return ""
		}
		return "not-in-play"
	}
	global := vrGlobalResult(rows, final)
	if entry.Slot == vrFinalSlot && global.Kind == "final-game" && global.Attempt == entry.Attempt && slices.Contains(global.UIDs, entry.UID) {
		return ""
	}
	return "not-in-play"
}

// vrCanClose: only once every slot is over and there is a winner.
func vrCanClose(entries []vrScore, final *vrFinalCall, slotsOver bool) bool {
	return slotsOver && vrGlobalResult(entries, final).Kind == "winner"
}
