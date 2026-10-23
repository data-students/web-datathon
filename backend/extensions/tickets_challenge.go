package extensions

import (
	"errors"
	"net/http"
	"sort"
	"time"

	"github.com/pocketbase/pocketbase/core"
)

// Choosing the team's challenge, on Saturday morning (docs/PLAN_DIA_D.md).
//
// Any member may change it until challengeCloseAt, or until staff close it
// earlier; after that only staff do. It is the `challenge` the team already
// had — only the leader could set it before, and with tickets off that is still
// how it works. Juries are made of challenges, so this is what decides which
// room a team presents in.

// windowSettings is a staff switch over a stretch of time: auto follows the
// clock; on and off override it.
type windowSettings struct {
	Manual string `json:"manual"`
}

func loadWindowSettings(app core.App, key string) windowSettings {
	s := windowSettings{Manual: manualAuto}
	loadSetting(app, key, &s)
	if s.Manual != manualOn && s.Manual != manualOff {
		s.Manual = manualAuto
	}
	return s
}

// challengePickOpen: whether participants may change their team's challenge.
func challengePickOpen(app core.App, now time.Time) bool {
	return pitchWindowOpen(loadWindowSettings(app, "challenge").Manual, time.Time{}, challengeCloseAt, now)
}

// challengeOptions is every challenge, by name: what a team chooses from.
func challengeOptions(app core.App) ([]map[string]string, error) {
	rows, err := app.FindAllRecords("challenges")
	if err != nil {
		return nil, err
	}
	sort.Slice(rows, func(i, j int) bool { return rows[i].GetString("name") < rows[j].GetString("name") })
	out := make([]map[string]string, 0, len(rows))
	for _, r := range rows {
		out = append(out, map[string]string{"id": r.Id, "name": r.GetString("name")})
	}
	return out, nil
}

// challengeView is the team's part of pitch/me before the order is out.
func challengeView(app core.App, team *core.Record, now time.Time) (map[string]any, error) {
	options, err := challengeOptions(app)
	if err != nil {
		return nil, err
	}
	var current any
	if c := team.GetString("challenge"); c != "" {
		current = c
	}
	return map[string]any{
		"open":     challengePickOpen(app, now),
		"closesAt": iso(challengeCloseAt),
		"current":  current,
		"options":  options,
	}, nil
}

// pickChallenge sets the team's challenge, for any member while it is open.
// Two members picking at once: the later one stands, both are in the log.
func pickChallenge(re *core.RequestEvent) error {
	uid := re.Auth.Id
	if re.Auth.GetString("status") != StatusVerified {
		return re.ForbiddenError("Only verified participants can choose a challenge", nil)
	}
	var body struct {
		Challenge string `json:"challenge"`
	}
	if err := re.BindBody(&body); err != nil || body.Challenge == "" {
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
		if !challengePickOpen(tx, time.Now()) {
			return errWindowClosed
		}
		challenge, err := tx.FindRecordById("challenges", body.Challenge)
		if err != nil {
			return errNotFound
		}
		before := team.GetString("challenge")
		if before == challenge.Id {
			return nil
		}
		team.Set("challenge", challenge.Id)
		if err := tx.Save(team); err != nil {
			return err
		}
		return writeAudit(tx, auditEntry{
			User: uid, Action: "challenge_pick", TargetType: "pitch_slot", TargetID: team.Id,
			TargetLabel: teamName(team), Reason: "chosen by a team member",
			Before: before, After: challenge.Id,
		})
	})
	switch {
	case errors.Is(err, errNoTeam):
		return refuse(re, "no-team")
	case errors.Is(err, errWindowClosed):
		return refuse(re, "challenge-closed")
	case errors.Is(err, errNotFound):
		return refuse(re, "not-found")
	case err != nil:
		return re.InternalServerError("Could not save the challenge", err)
	}
	return pitchMe(re)
}

// windowSwitch is the staff side of a window: close it early, keep it open, or
// back to the clock. Logged with the reason.
func windowSwitch(key string) func(re *core.RequestEvent) error {
	return func(re *core.RequestEvent) error {
		var body struct {
			Manual string `json:"manual"`
			Reason string `json:"reason"`
		}
		if err := re.BindBody(&body); err != nil {
			return re.BadRequestError("Invalid body", err)
		}
		if body.Manual != manualAuto && body.Manual != manualOn && body.Manual != manualOff {
			return re.BadRequestError("Unknown state", nil)
		}
		if reasonOf(body.Reason) == "" {
			return refuse(re, "reason-required")
		}
		err := re.App.RunInTransaction(func(tx core.App) error {
			before := loadWindowSettings(tx, key)
			if err := saveSetting(tx, key, windowSettings{Manual: body.Manual}); err != nil {
				return err
			}
			return writeAudit(tx, auditEntry{
				Admin: re.Auth.Id, Action: key + "_" + body.Manual, TargetType: "pitch_slot", TargetID: "*",
				Reason: body.Reason, Before: before.Manual, After: body.Manual,
			})
		})
		if err != nil {
			return re.InternalServerError("Could not save", err)
		}
		return re.JSON(http.StatusOK, map[string]bool{"ok": true})
	}
}
