package extensions

import (
	"errors"
	"net/http"
	"slices"
	"time"

	"github.com/pocketbase/pocketbase/core"
)

// VR scores on the server: the board staff read, and the one door every change
// goes through. The rules are in vr_scores_rules.go; the rows in `vr_scores`
// (pb_migrations/1790001900_vr_scores.js), never edited; the final and the
// closing in `ticket_settings` under vrScoresSetting. Part of VR turns, so it
// exists only with VR_ENABLED.

const vrScoresSetting = "vr_scores"

type vrScoresState struct {
	Final  *vrFinalState `json:"final"`
	Closed *vrClosed     `json:"closed"`
}

type vrFinalState struct {
	Candidates []string          `json:"candidates"`
	Responses  map[string]string `json:"responses"`
	Decision   *vrFinalDecision  `json:"decision"`
}

type vrFinalDecision struct {
	UID    string `json:"uid"`
	Reason string `json:"reason"`
	By     string `json:"by"`
}

type vrClosed struct {
	At     string `json:"at"`
	By     string `json:"by"`
	Reason string `json:"reason"`
}

// call is the final as the rules read it, or nil before one is called.
func (s vrScoresState) call() *vrFinalCall {
	if s.Final == nil {
		return nil
	}
	call := &vrFinalCall{Candidates: s.Final.Candidates, Responses: s.Final.Responses}
	if s.Final.Decision != nil {
		call.DecisionUID = s.Final.Decision.UID
	}
	return call
}

// refusal is a change the rules turn down, by the code the screen translates.
type refusal string

func (r refusal) Error() string { return string(r) }

func loadVrScores(app core.App) ([]*core.Record, []vrScore, error) {
	rows, err := app.FindRecordsByFilter("vr_scores", "", "created", 0, 0)
	if err != nil {
		return nil, nil, err
	}
	scores := make([]vrScore, len(rows))
	for i, r := range rows {
		scores[i] = vrScore{
			ID: r.Id, Slot: r.GetString("slot"), UID: r.GetString("uid"), Game: r.GetString("game"),
			Attempt: r.GetInt("attempt"), Kills: r.GetInt("kills"),
			Reason: r.GetString("reason"), Supersedes: r.GetString("supersedes"),
		}
	}
	return rows, scores, nil
}

// vrPlayers is who was checked in on each slot: the only people a round's
// score can be written for.
func vrPlayers(app core.App) (map[string][]string, error) {
	_, tickets, err := loadVrTickets(app)
	if err != nil {
		return nil, err
	}
	players := map[string][]string{}
	for _, t := range tickets {
		if t.Status == vrCheckedIn {
			players[t.Slot] = append(players[t.Slot], t.UID)
		}
	}
	return players, nil
}

func vrSlotsOver(slots []vrSlot, now time.Time) bool {
	return len(slots) > 0 && !slices.ContainsFunc(slots, func(s vrSlot) bool { return now.Before(s.EndsAt) })
}

func vrScoreBoard(re *core.RequestEvent) error {
	rows, _, err := loadVrScores(re.App)
	if err != nil {
		return re.InternalServerError("Could not read the scores", err)
	}
	slots, err := loadVrSlots(re.App)
	if err != nil {
		return re.InternalServerError("Could not read the slots", err)
	}
	players, err := vrPlayers(re.App)
	if err != nil {
		return re.InternalServerError("Could not read the turns", err)
	}
	var state vrScoresState
	loadSetting(re.App, vrScoresSetting, &state)
	now := time.Now()

	names := map[string]string{}
	named := func(uid string) {
		if _, ok := names[uid]; !ok {
			names[uid] = attendeeName(re.App, uid)
		}
	}

	entries := make([]map[string]any, len(rows))
	for i, r := range rows {
		named(r.GetString("uid"))
		var supersedes any
		if s := r.GetString("supersedes"); s != "" {
			supersedes = s
		}
		entries[i] = map[string]any{
			"id": r.Id, "slot": r.GetString("slot"), "uid": r.GetString("uid"),
			"game": r.GetString("game"), "attempt": r.GetInt("attempt"), "kills": r.GetInt("kills"),
			"enteredBy": r.GetString("entered_by"), "at": iso(r.GetDateTime("created").Time()),
			"reason": r.GetString("reason"), "supersedes": supersedes,
		}
	}

	started := []map[string]any{}
	for _, s := range slots {
		if now.Before(s.StartsAt) {
			continue
		}
		in := players[s.ID]
		if in == nil {
			in = []string{}
		}
		for _, uid := range in {
			named(uid)
		}
		started = append(started, map[string]any{"slot": slotJSON(s), "players": in})
	}
	if state.Final != nil {
		for _, uid := range state.Final.Candidates {
			named(uid)
		}
		if state.Final.Responses == nil {
			state.Final.Responses = map[string]string{}
		}
	}

	return re.JSON(http.StatusOK, map[string]any{
		"entries":   entries,
		"names":     names,
		"slots":     started,
		"final":     state.Final,
		"closed":    state.Closed,
		"slotsOver": vrSlotsOver(slots, now),
	})
}

func vrScoreChange(re *core.RequestEvent) error {
	var body struct {
		Action     string  `json:"action"`
		Slot       string  `json:"slot"`
		UID        string  `json:"uid"`
		Game       string  `json:"game"`
		Attempt    int     `json:"attempt"`
		Kills      int     `json:"kills"`
		Supersedes *string `json:"supersedes"`
		Reason     string  `json:"reason"`
		Response   string  `json:"response"`
	}
	if err := re.BindBody(&body); err != nil {
		return re.BadRequestError("Invalid body", err)
	}
	switch body.Action {
	case "score", "call_final", "final_response", "final_decide", "close", "reopen":
	default:
		return re.BadRequestError("Unknown action", nil)
	}
	staff := re.Auth.GetString("email")

	err := re.App.RunInTransaction(func(tx core.App) error {
		_, scores, err := loadVrScores(tx)
		if err != nil {
			return err
		}
		var state vrScoresState
		loadSetting(tx, vrScoresSetting, &state)
		audit := auditEntry{Admin: re.Auth.Id, Action: body.Action, TargetType: "vr_score", TargetID: body.UID, Reason: body.Reason}

		switch body.Action {
		case "score":
			players, err := vrPlayers(tx)
			if err != nil {
				return err
			}
			entry := vrScore{Slot: body.Slot, UID: body.UID, Game: body.Game, Attempt: body.Attempt, Kills: body.Kills, Reason: body.Reason}
			if body.Supersedes != nil {
				entry.Supersedes = *body.Supersedes
			}
			checkedIn := func(slot, uid string) bool { return slices.Contains(players[slot], uid) }
			if code := vrCheckScore(scores, entry, checkedIn, state.call(), state.Closed != nil); code != "" {
				return refusal(code)
			}
			collection, err := tx.FindCollectionByNameOrId("vr_scores")
			if err != nil {
				return err
			}
			row := core.NewRecord(collection)
			row.Set("slot", entry.Slot)
			row.Set("uid", entry.UID)
			row.Set("game", entry.Game)
			row.Set("attempt", entry.Attempt)
			row.Set("kills", entry.Kills)
			row.Set("entered_by", staff)
			row.Set("reason", entry.Reason)
			row.Set("supersedes", entry.Supersedes)
			if err := tx.Save(row); err != nil {
				return err
			}
			audit.After = map[string]any{"slot": entry.Slot, "game": entry.Game, "attempt": entry.Attempt, "kills": entry.Kills}
			return writeAudit(tx, audit)

		case "call_final":
			global := vrGlobalResult(scores, state.call())
			if state.Closed != nil || global.Kind != "final-needed" {
				return refusal("not-in-play")
			}
			state.Final = &vrFinalState{Candidates: global.UIDs, Responses: map[string]string{}}
			audit.TargetID = vrFinalSlot

		case "final_response":
			if state.Closed != nil || state.Final == nil || !slices.Contains(state.Final.Candidates, body.UID) ||
				(body.Response != "accepted" && body.Response != "declined") {
				return refusal("not-in-play")
			}
			if state.Final.Responses == nil {
				state.Final.Responses = map[string]string{}
			}
			state.Final.Responses[body.UID] = body.Response

		case "final_decide":
			if state.Closed != nil || state.Final == nil || !slices.Contains(state.Final.Candidates, body.UID) ||
				vrGlobalResult(scores, state.call()).Kind != "staff-decides" {
				return refusal("not-in-play")
			}
			state.Final.Decision = &vrFinalDecision{UID: body.UID, Reason: body.Reason, By: staff}

		case "close":
			slots, err := loadVrSlots(tx)
			if err != nil {
				return err
			}
			if state.Closed != nil || !vrCanClose(scores, state.call(), vrSlotsOver(slots, time.Now())) {
				return refusal("cannot-close")
			}
			state.Closed = &vrClosed{At: iso(time.Now()), By: staff, Reason: body.Reason}
			audit.TargetID = vrFinalSlot

		case "reopen":
			state.Closed = nil
			audit.TargetID = vrFinalSlot
		}

		if err := saveSetting(tx, vrScoresSetting, state); err != nil {
			return err
		}
		return writeAudit(tx, audit)
	})

	var refused refusal
	switch {
	case errors.As(err, &refused):
		return refuse(re, string(refused))
	case err != nil:
		return re.InternalServerError("Could not apply the change", err)
	}
	return re.JSON(http.StatusOK, map[string]bool{"ok": true})
}
