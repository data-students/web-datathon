package extensions

import (
	"errors"
	"net/http"
	"slices"
	"time"

	"github.com/pocketbase/pocketbase/core"
)

// The team's ticket to present, on Sunday until the last call
// (docs/PLAN_DIA_D_V2.md): a team without one does not present. Any member asks
// for it, changes it or withdraws it while the window is open. One row per team
// in pitch_registrations; withdrawing deletes it.
//
// With PITCH_ROUNDS_ENABLED (off by default) the ticket also asks for one side
// challenge at most and whether the sponsors' jury should see the team. Those
// answers would belong in pitch_registrations, but adding fields is a schema
// change (docs/DB_CHANGES_PROPUESTOS.md, "Cambios día D V2", not approved yet),
// so until then they live in one ticket_settings row, `pitch_answers`, keyed by
// team — no new field, no new collection.

var (
	errNoChallenge = errors.New("no challenge")
	errUnknownSide = errors.New("unknown side challenge")
)

func pitchRoundsEnabled() bool { return EnvBool("PITCH_ROUNDS_ENABLED") }

// pitchAnswer is one team's answers, and who gave them last.
type pitchAnswer struct {
	pitchRequest
	By string `json:"by"`
}

func loadPitchAnswers(app core.App) map[string]pitchAnswer {
	answers := map[string]pitchAnswer{}
	loadSetting(app, "pitch_answers", &answers)
	return answers
}

// loadSideChallenges: staff's list for the day if they saved one, else the
// defaults in tickets_rules.go.
func loadSideChallenges(app core.App) []sideChallenge {
	sides := slices.Clone(sideChallengeDefaults)
	loadSetting(app, "side_challenges", &sides)
	return sides
}

// registrationOpen: whether teams may sign up or withdraw right now.
func registrationOpen(app core.App, now time.Time) bool {
	return pitchWindowOpen(loadWindowSettings(app, "registration").Manual, registrationOpensAt, registrationClosesAt, now)
}

func findRegistration(app core.App, team string) *core.Record {
	row, err := app.FindFirstRecordByData("pitch_registrations", "team", team)
	if err != nil {
		return nil
	}
	return row
}

// registeredTeams is every team that signed up, for the draw.
func registeredTeams(app core.App) (map[string]bool, error) {
	rows, err := app.FindAllRecords("pitch_registrations")
	if err != nil {
		return nil, err
	}
	out := make(map[string]bool, len(rows))
	for _, r := range rows {
		out[r.GetString("team")] = true
	}
	return out, nil
}

// registrationView is the team's part of pitch/me before the order is out.
func registrationView(app core.App, team *core.Record, now time.Time) map[string]any {
	view := map[string]any{
		"open":       registrationOpen(app, now),
		"opensAt":    iso(registrationOpensAt),
		"closesAt":   iso(registrationClosesAt),
		"registered": false,
		"by":         nil,
		"rounds":     false,
		"request":    nil,
		"sides":      []map[string]string{},
	}
	rounds := pitchRoundsEnabled()
	if rounds {
		view["rounds"] = true
		sides := []map[string]string{}
		for _, s := range loadSideChallenges(app) {
			sides = append(sides, map[string]string{"id": s.ID, "name": s.Name})
		}
		view["sides"] = sides
	}
	if row := findRegistration(app, team.Id); row != nil {
		view["registered"] = true
		by := row.GetString("registered_by")
		if rounds {
			answer := loadPitchAnswers(app)[team.Id]
			if answer.By != "" {
				by = answer.By
			}
			view["request"] = requestJSON(answer.pitchRequest)
		}
		view["by"] = attendeeName(app, by)
	}
	return view
}

func requestJSON(r pitchRequest) map[string]any {
	side := any(nil)
	if r.Side != "" {
		side = r.Side
	}
	return map[string]any{"side": side, "sponsor": r.Sponsor}
}

// requestBody is a ticket's answers as the screens send them: a null side is none.
type requestBody struct {
	Side    *string `json:"side"`
	Sponsor bool    `json:"sponsor"`
}

func (b requestBody) request() pitchRequest {
	r := pitchRequest{Sponsor: b.Sponsor}
	if b.Side != nil {
		r.Side = *b.Side
	}
	return r
}

// registerPitch asks for the team's ticket, changes its answers or withdraws
// it, for any member while open. Asking for what is already so changes nothing.
// With `expect`, a ticket another member changed since this one's screen loaded
// is refused ("changed").
func registerPitch(re *core.RequestEvent) error {
	uid := re.Auth.Id
	if re.Auth.GetString("status") != StatusVerified {
		return re.ForbiddenError("Only verified participants can sign up", nil)
	}
	var body struct {
		Register bool         `json:"register"`
		Request  *requestBody `json:"request"`
		Expect   *struct {
			Registered bool `json:"registered"`
			requestBody
		} `json:"expect"`
	}
	if err := re.BindBody(&body); err != nil {
		return re.BadRequestError("Invalid body", err)
	}
	if tooSoon(uid) {
		return re.JSON(http.StatusTooManyRequests, map[string]string{"code": "too-fast"})
	}
	err := re.App.RunInTransaction(func(tx core.App) error {
		team := teamOf(tx, uid)
		if team == nil {
			return errNoTeam
		}
		if !registrationOpen(tx, time.Now()) {
			return errWindowClosed
		}
		existing := findRegistration(tx, team.Id)
		rounds := pitchRoundsEnabled()
		answers := map[string]pitchAnswer{}
		var current *pitchRequest
		if rounds {
			answers = loadPitchAnswers(tx)
			if existing != nil {
				r := answers[team.Id].pitchRequest
				current = &r
			}
		} else if existing != nil {
			current = &pitchRequest{}
		}
		if body.Expect != nil {
			seenRequest := body.Expect.request()
			if !rounds {
				seenRequest = pitchRequest{}
			}
			if pitchRequestChanged(body.Expect.Registered, seenRequest, current) {
				return errChanged
			}
		}
		request := pitchRequest{}
		if rounds && body.Request != nil {
			request = body.Request.request()
			if pitchRequestProblem(request, loadSideChallenges(tx)) != "" {
				return errUnknownSide
			}
		}
		// With the rounds on, the answers are saved with the ticket, or dropped with it.
		saveAnswers := func() error {
			if !rounds {
				return nil
			}
			if body.Register {
				answers[team.Id] = pitchAnswer{pitchRequest: request, By: uid}
			} else {
				delete(answers, team.Id)
			}
			return saveSetting(tx, "pitch_answers", answers)
		}
		action := "register"
		switch {
		case body.Register && existing != nil:
			if !rounds || *current == request {
				return nil
			}
			if err := saveAnswers(); err != nil {
				return err
			}
			return writeAudit(tx, auditEntry{
				User: uid, Action: "registration_change", TargetType: "pitch_slot", TargetID: team.Id,
				TargetLabel: teamName(team), Reason: "by a team member", Before: current, After: request,
			})
		case !body.Register && existing == nil:
			return nil
		case body.Register:
			if team.GetString("challenge") == "" {
				return errNoChallenge
			}
			collection, err := tx.FindCollectionByNameOrId("pitch_registrations")
			if err != nil {
				return err
			}
			row := core.NewRecord(collection)
			row.Set("team", team.Id)
			row.Set("challenge", team.GetString("challenge"))
			row.Set("registered_by", uid)
			// Two members at once: the unique index on team keeps one row, and
			// the second request fails here and is answered as already done.
			if err := tx.Save(row); err != nil {
				return errors.Join(errSlotTaken, err)
			}
		default:
			action = "withdraw"
			if err := tx.Delete(existing); err != nil {
				return err
			}
		}
		if err := saveAnswers(); err != nil {
			return err
		}
		var after any
		if rounds && body.Register {
			after = request
		}
		return writeAudit(tx, auditEntry{
			User: uid, Action: "registration_" + action, TargetType: "pitch_slot", TargetID: team.Id,
			TargetLabel: teamName(team), Reason: "by a team member", After: after,
		})
	})
	switch {
	case errors.Is(err, errNoTeam):
		return refuse(re, "no-team")
	case errors.Is(err, errWindowClosed):
		return refuse(re, "registration-closed")
	case errors.Is(err, errNoChallenge):
		return refuse(re, "no-challenge")
	case errors.Is(err, errUnknownSide):
		return refuse(re, "unknown-side")
	case errors.Is(err, errChanged):
		return refuse(re, "changed")
	case errors.Is(err, errSlotTaken):
		// Another member signed the team up a moment earlier: it is done.
	case err != nil:
		return re.InternalServerError("Could not save the sign-up", err)
	}
	return pitchMe(re)
}
