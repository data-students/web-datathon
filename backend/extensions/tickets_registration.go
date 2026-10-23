package extensions

import (
	"errors"
	"net/http"
	"time"

	"github.com/pocketbase/pocketbase/core"
)

// Signing up to present, on Sunday until the last call (docs/PLAN_DIA_D.md):
// a team that does not sign up does not present. Any member signs the team up
// or withdraws it while the window is open. One row per team in
// pitch_registrations; withdrawing deletes it.

var errNoChallenge = errors.New("no challenge")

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
	}
	if row := findRegistration(app, team.Id); row != nil {
		view["registered"] = true
		view["by"] = attendeeName(app, row.GetString("registered_by"))
	}
	return view
}

// registerPitch signs the team up, or withdraws it, for any member while open.
// Asking for what is already so changes nothing.
func registerPitch(re *core.RequestEvent) error {
	uid := re.Auth.Id
	if re.Auth.GetString("status") != StatusVerified {
		return re.ForbiddenError("Only verified participants can sign up", nil)
	}
	var body struct {
		Register bool `json:"register"`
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
		action := "register"
		switch {
		case body.Register && existing != nil, !body.Register && existing == nil:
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
		return writeAudit(tx, auditEntry{
			User: uid, Action: "registration_" + action, TargetType: "pitch_slot", TargetID: team.Id,
			TargetLabel: teamName(team), Reason: "by a team member",
		})
	})
	switch {
	case errors.Is(err, errNoTeam):
		return refuse(re, "no-team")
	case errors.Is(err, errWindowClosed):
		return refuse(re, "registration-closed")
	case errors.Is(err, errNoChallenge):
		return refuse(re, "no-challenge")
	case errors.Is(err, errSlotTaken):
		// Another member signed the team up a moment earlier: it is done.
	case err != nil:
		return re.InternalServerError("Could not save the sign-up", err)
	}
	return pitchMe(re)
}
