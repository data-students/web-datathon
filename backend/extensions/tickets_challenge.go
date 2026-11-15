package extensions

import (
	"errors"
	"fmt"
	"math"
	"net/http"
	"regexp"
	"slices"
	"sort"
	"strings"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
)

// challengeCapacity caps how many teams can be on cappedChallenge, so it
// cannot swallow the whole field. Asked by Lucía, 2026-11-14, live during the
// event — only this one challenge is capped, not the others.
const challengeCapacity = 50

var nonAlnum = regexp.MustCompile(`[^a-z0-9]+`)

// fold matches ChallengePick.svelte's `fold`: lowercase, spacing and
// punctuation gone, so "Qualcomm" and "UPC Sostenible x Qualcomm" both match
// the same way the sponsor-logo lookup does.
func fold(s string) string {
	return nonAlnum.ReplaceAllString(strings.ToLower(s), "")
}

// isCappedChallenge: whether a challenge's name is (or names) Qualcomm. Only
// this one has a team limit today; a future one would need its name added
// here, the same way ChallengePick.svelte's sponsor marks work.
func isCappedChallenge(name string) bool {
	return strings.Contains(fold(name), "qualcomm")
}

// isUpcSostenibleChallenge: whether a challenge's name is (or names) UPC
// Sostenible. Several participants created their own GitHub team for the
// same submission, so a team on this challenge has to say which one is the
// real one when signing up to present (Lucía, 2026-11-15).
func isUpcSostenibleChallenge(name string) bool {
	return strings.Contains(fold(name), "upcsostenible")
}

// isTinybirdName: whether a challenge, or a side challenge, is (or names)
// Tinybird — same reason as UPC Sostenible, and asked for the Tinybird side
// challenge too (Lucía, 2026-11-15).
func isTinybirdName(name string) bool {
	return strings.Contains(fold(name), "tinybird")
}

// challengeNameByID is "" for an empty or unknown id — a team with no
// challenge yet needs no evaluation name either.
func challengeNameByID(app core.App, id string) string {
	if id == "" {
		return ""
	}
	challenge, err := app.FindRecordById("challenges", id)
	if err != nil {
		return ""
	}
	return challenge.GetString("name")
}

// Choosing the team's challenge, on Saturday morning.
//
// Any member may choose it, and change it again, until challengeCloseAt, or
// until staff close it earlier; after that, only staff change it, on the team
// record. (Lucía, 2026-10-23, approved it fixed after one choice; Lucía,
// 2026-11-13, changed it to freely changeable until the deadline.) It is the
// `challenge` the team already had — only the leader could set it before, and
// with tickets off that is still how it works. Juries are made of challenges,
// so this is what decides which room a team presents in.

// windowSettings is a staff switch over a stretch of time: auto follows the
// clock; on and off override it.
type windowSettings struct {
	Manual string `json:"manual"`
}

var errChallengeLocked = errors.New("challenge already chosen")
var errChallengeFull = errors.New("challenge full")

func loadWindowSettings(app core.App, key string) windowSettings {
	s := windowSettings{Manual: manualAuto}
	loadSetting(app, key, &s)
	if s.Manual != manualOn && s.Manual != manualOff {
		s.Manual = manualAuto
	}
	return s
}

// challengePickOpen: whether participants may change their team's challenge.
// Auto is open on Saturday morning until challengeCloseAt, and again
// whenever sign-up to present is open — a team can still swap its challenge
// there, independently of what it asks for in the ticket. Staff's "on"/"off"
// still wins outright, either way.
func challengePickOpen(app core.App, now time.Time) bool {
	switch loadWindowSettings(app, "challenge").Manual {
	case manualOn:
		return true
	case manualOff:
		return false
	}
	return now.Before(challengeCloseAt) || registrationOpen(app, now)
}

// challengeOptions is every challenge, by name, with how many teams are
// already on it: what a team chooses from, and whether choosing it is still
// possible (challengeCapacity).
func challengeOptions(app core.App) ([]map[string]any, error) {
	rows, err := app.FindAllRecords("challenges")
	if err != nil {
		return nil, err
	}
	sort.Slice(rows, func(i, j int) bool { return rows[i].GetString("name") < rows[j].GetString("name") })
	out := make([]map[string]any, 0, len(rows))
	for _, r := range rows {
		full := false
		if name := r.GetString("name"); isCappedChallenge(name) {
			count, err := app.CountRecords("teams", dbx.HashExp{"challenge": r.Id})
			if err != nil {
				return nil, err
			}
			full = count >= challengeCapacity
		}
		out = append(out, map[string]any{"id": r.Id, "name": r.GetString("name"), "full": full})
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

// pickChallenge sets the team's challenge, for any member while it is open —
// including changing it to a different one, as many times as they like,
// until challengePickOpen says no more (Lucía, 2026-11-13: teams may change
// their mind, not only pick once). Two members at once: whichever write lands
// last stands; there is nothing left to referee once a later pick is always
// allowed.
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
		if isCappedChallenge(challenge.GetString("name")) {
			count, err := tx.CountRecords("teams", dbx.HashExp{"challenge": challenge.Id})
			if err != nil {
				return err
			}
			if count >= challengeCapacity {
				return errChallengeFull
			}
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
	case errors.Is(err, errChallengeFull):
		return refuse(re, "challenge-full")
	case errors.Is(err, errNotFound):
		return refuse(re, "not-found")
	case err != nil:
		return re.InternalServerError("Could not save the challenge", err)
	}
	return pitchMe(re)
}

// registerChallengeFollow keeps a team's drawn turn in the jury that hears its
// challenge. Without it, a team whose challenge changed after the draw — staff
// fixing it on the team, or a member while staff kept the choice open — kept
// its turn in the old challenge's queue: the card sent it to the wrong room,
// that room's scanner was the only one that found it, and a rebalance refused
// to move the challenge. On the model hook, so every path that saves a team
// (pickChallenge, a staff PATCH, the dashboard) goes through it, and in the
// same transaction as the save: both happen, or neither.
func registerChallengeFollow(app core.App) {
	app.OnRecordUpdate("teams").BindFunc(func(e *core.RecordEvent) error {
		before := e.Record.Original().GetString("challenge")
		if before == e.Record.GetString("challenge") {
			return e.Next()
		}
		save := func(tx core.App) error {
			e.App = tx
			if err := e.Next(); err != nil {
				return err
			}
			return followChallenge(tx, e.Record, before)
		}
		if e.App.IsTransactional() {
			return save(e.App)
		}
		return e.App.RunInTransaction(save)
	})
}

// followChallenge moves the team's pending turn to the end of the jury that
// hears its new challenge (challengeFollowJury), and logs it with no actor:
// the change of challenge is logged by whoever made it.
func followChallenge(tx core.App, team *core.Record, before string) error {
	rows, slots, err := loadPitchSlots(tx)
	if err != nil {
		return err
	}
	i := slices.IndexFunc(slots, func(s pitchSlot) bool { return s.Team == team.Id })
	if i < 0 {
		return nil
	}
	juries, err := loadJuries(tx)
	if err != nil {
		return err
	}
	jury := challengeFollowJury(&slots[i], juries, team.GetString("challenge"))
	if jury == 0 {
		return nil
	}
	settings := loadPitchSettings(tx)
	startAt, _ := time.Parse(time.RFC3339, settings.StartAt)
	after := movePitchSlot(slots, team.Id, jury, math.MaxInt32, settings.MinutesPerTeam, startAt)
	if err := savePitchSlots(tx, rows, slots, after); err != nil {
		return err
	}
	j := slices.IndexFunc(after, func(s pitchSlot) bool { return s.Team == team.Id })
	return writeAudit(tx, auditEntry{
		Action: "challenge_follow", TargetType: "pitch_slot", TargetID: team.Id,
		TargetLabel: teamName(team),
		Reason:      fmt.Sprintf("challenge %s → %s: jury %d → %d", before, team.GetString("challenge"), slots[i].Jury, jury),
		Before:      slots[i], After: after[j],
	})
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
