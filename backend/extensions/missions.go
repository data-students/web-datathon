package extensions

import (
	"net/http"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// Data Missions on the server: the staff scan, the staff overview and the
// reminders. The rules live in missions_rules.go; the collections in
// pb_migrations/1790000700_data_missions.js.
//
// Participants read their own progress and the programme straight from the
// collections, whose rules allow exactly that. Recording anything takes a staff
// account and goes through here, because only the server can check the QR's
// signature.

func registerMissions(app *pocketbase.PocketBase) {
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		e.Router.POST("/api/missions/scan/{token}", scanMission).Bind(apis.RequireAuth("admins", "volunteers"))
		e.Router.GET("/api/missions/overview", missionOverview).Bind(apis.RequireAuth("admins"))
		return e.Next()
	})
	registerMissionReminders(app)
}

// loadMissionStates is the catalogue with staff's changes applied, and the
// prize stand's own row.
func loadMissionStates(app core.App) ([]missionState, missionSetting, error) {
	rows, err := app.FindAllRecords("mission_settings")
	if err != nil {
		return nil, missionSetting{}, err
	}
	settings := make(map[string]missionSetting, len(rows))
	for _, row := range rows {
		settings[row.GetString("mission")] = missionSetting{
			ScheduledAt: row.GetDateTime("scheduled_at").Time(),
			Override:    row.GetString("active_override"),
		}
	}
	return withMissionSettings(settings), settings[missionPrize], nil
}

// standOpenNow is the prize stand's state, its default time being the closing
// ceremony's as staff have left it.
func standOpenNow(states []missionState, stand missionSetting, now time.Time) bool {
	var ceremony time.Time
	for _, m := range states {
		if m.ID == "ceremonia" {
			ceremony = m.ScheduledAt
		}
	}
	return prizeStandOpen(stand, ceremony, now)
}

// progress is what one participant has done, and their prize if collected.
type progress struct {
	Done map[string]bool
	// When each mission was done, to tell which level a prize was given for.
	DoneAt  map[string]time.Time
	PrizeAt time.Time
}

// tierAt is the level somebody had at a moment: the missions done by then.
func (p progress) tierAt(at time.Time) string {
	n := 0
	for id := range p.Done {
		if !p.DoneAt[id].After(at) {
			n++
		}
	}
	return missionTier(n)
}

func missionProgress(app core.App, uid string) (progress, error) {
	rows, err := app.FindAllRecords("mission_scans", dbx.HashExp{"uid": uid})
	if err != nil {
		return progress{}, err
	}
	p := progress{Done: map[string]bool{}, DoneAt: map[string]time.Time{}}
	for _, row := range rows {
		mission := row.GetString("mission")
		switch {
		case mission == missionPrize:
			p.PrizeAt = row.GetDateTime("created").Time()
		// Only the current catalogue counts: a row for a mission since dropped
		// from it (challenges) is kept, but is no longer progress.
		case isMission(mission):
			p.Done[mission] = true
			p.DoneAt[mission] = row.GetDateTime("created").Time()
		}
	}
	return p, nil
}

type scanReply struct {
	// One of the outcomes of decideScan or decidePrize, or "invalid" for a code
	// that is not a QR of a verified participant.
	Outcome string `json:"outcome"`
	// The name the person scanning reads back out loud.
	Who string `json:"who"`
	// Missions done, and the level they earn: for a prize, the one to hand
	// over (or the one already given).
	Done int    `json:"done"`
	Tier string `json:"tier"`
}

func scanMission(re *core.RequestEvent) error {
	var body struct {
		Mission string `json:"mission"`
		Mode    string `json:"mode"`
	}
	if err := re.BindBody(&body); err != nil {
		return re.BadRequestError("Invalid body", err)
	}
	visit := body.Mode == scanVisit && isMission(body.Mission)
	prize := body.Mode == scanPrize && body.Mission == missionPrize
	if !visit && !prize {
		return re.BadRequestError("Unknown mission or mode", nil)
	}

	// A function, not a value: re.JSON writes the response the moment it runs.
	invalid := func() error { return re.JSON(http.StatusOK, scanReply{Outcome: "invalid"}) }

	uid, ok := qrTokenUser(re.Request.PathValue("token"))
	if !ok {
		return invalid()
	}
	// The game is for confirmed places only, checked here and not only when the
	// QR was issued: a decision can be reversed after it.
	user, err := re.App.FindRecordById("users", uid)
	if err != nil || user.GetString("status") != StatusVerified {
		return invalid()
	}

	p, err := missionProgress(re.App, uid)
	if err != nil {
		return re.InternalServerError("Could not load progress", err)
	}
	states, stand, err := loadMissionStates(re.App)
	if err != nil {
		return re.InternalServerError("Could not load the programme", err)
	}
	now := time.Now()

	if prize {
		done := doneCount(p.Done)
		talk := attendedTalk(p.Done)
		outcome := decidePrize(done, talk, !p.PrizeAt.IsZero(), standOpenNow(states, stand, now))
		tier := shownTier(done, talk)
		if outcome == "claimed" {
			if err := saveMissionScan(re.App, uid, missionPrize, re.Auth.Id); err != nil {
				// The unique index refused a second stand that got here first.
				if existing, _ := findMissionScan(re.App, uid, missionPrize); existing == nil {
					return re.InternalServerError("Could not record the prize", err)
				}
				outcome = "already-claimed"
				p, _ = missionProgress(re.App, uid)
			}
		}
		if outcome == "already-claimed" {
			tier = p.tierAt(p.PrizeAt)
		}
		return re.JSON(http.StatusOK, scanReply{Outcome: outcome, Who: attendeeName(re.App, uid), Done: done, Tier: tier})
	}

	// The VR runs on turns once tickets are on: the door checks the turn before
	// the mission rules. Off, this never refuses (tickets_vr.go). Every other
	// mission never goes through it.
	if body.Mission == "vr" && !p.Done["vr"] {
		if refusal := vrDoorRefusal(re.App, uid); refusal != "" {
			return re.JSON(http.StatusOK, scanReply{Outcome: refusal, Who: attendeeName(re.App, uid)})
		}
	}

	outcome := decideScan(states, p.Done, body.Mission, now)
	if outcome == "recorded" {
		err := re.App.RunInTransaction(func(tx core.App) error {
			if body.Mission != "vr" {
				return saveMissionScan(tx, uid, body.Mission, re.Auth.Id)
			}
			// Staff may have moved the turn since the check above: the door looks
			// again where the visit and the check-in are written together.
			if refusal := vrDoorRefusal(tx, uid); refusal != "" {
				outcome = refusal
				return nil
			}
			if err := saveMissionScan(tx, uid, body.Mission, re.Auth.Id); err != nil {
				return err
			}
			return vrDoorCheckIn(tx, uid, re.Auth.Id)
		})
		if err != nil {
			// The unique index refused a second scanner that got here first.
			if existing, _ := findMissionScan(re.App, uid, body.Mission); existing != nil {
				outcome = "already"
			} else {
				return re.InternalServerError("Could not record the mission", err)
			}
		}
	}

	if outcome == "recorded" || outcome == "already" {
		p.Done[body.Mission] = true
	}
	done := doneCount(p.Done)
	return re.JSON(http.StatusOK, scanReply{
		Outcome: outcome, Who: attendeeName(re.App, uid), Done: done, Tier: shownTier(done, attendedTalk(p.Done)),
	})
}

func findMissionScan(app core.App, uid, mission string) (*core.Record, error) {
	return app.FindFirstRecordByFilter(
		"mission_scans",
		"uid = {:uid} && mission = {:mission}",
		dbx.Params{"uid": uid, "mission": mission},
	)
}

func saveMissionScan(app core.App, uid, mission, recorder string) error {
	collection, err := app.FindCollectionByNameOrId("mission_scans")
	if err != nil {
		return err
	}
	record := core.NewRecord(collection)
	record.Set("uid", uid)
	record.Set("mission", mission)
	record.Set("recorder", recorder)
	return app.Save(record)
}

// ensureMissionDone records a Data Mission for uid if it is not there yet.
// Best-effort and silent: the action it rides along with (a door scan, a
// staff override elsewhere) must never fail, or read as refused, over this
// side effect. The unique index on (uid, mission) makes a second call, from
// a rescan or from the missions scanner itself, a harmless no-op.
//
// Used where completing something outside the missions scanner implies a
// mission regardless (Lucía, 2026-11-14, live during the event):
// confirmAttendance for "checkin", vrOverrideRoute's mark_checked_in for "vr".
func ensureMissionDone(app core.App, uid, mission, recorder string) {
	if existing, _ := findMissionScan(app, uid, mission); existing != nil {
		return
	}
	if err := saveMissionScan(app, uid, mission, recorder); err != nil {
		app.Logger().Warn("could not record a mission as a side effect", "uid", uid, "mission", mission, "error", err)
	}
}

// missionOverview is numbers only: no names, no addresses.
func missionOverview(re *core.RequestEvent) error {
	rows, err := re.App.FindAllRecords("mission_scans")
	if err != nil {
		return re.InternalServerError("Could not count missions", err)
	}

	perMission := make(map[string]map[string]int, len(missionCatalog))
	for _, m := range missionCatalog {
		perMission[m.ID] = map[string]int{"done": 0}
	}
	people := map[string]*progress{}
	for _, row := range rows {
		uid, mission := row.GetString("uid"), row.GetString("mission")
		p := people[uid]
		if p == nil {
			p = &progress{Done: map[string]bool{}, DoneAt: map[string]time.Time{}}
			people[uid] = p
		}
		switch {
		case mission == missionPrize:
			p.PrizeAt = row.GetDateTime("created").Time()
		case isMission(mission):
			perMission[mission]["done"]++
			p.Done[mission] = true
			p.DoneAt[mission] = row.GetDateTime("created").Time()
		}
	}

	// Levels reached now, and prizes given by the level they were given for.
	reached := map[string]int{"explorer": 0, "runner": 0, "master": 0}
	given := map[string]int{"explorer": 0, "runner": 0, "master": 0}
	players := 0
	for _, p := range people {
		if len(p.Done) > 0 {
			players++
		}
		if tier := missionTier(doneCount(p.Done)); tier != "" {
			reached[tier]++
		}
		if !p.PrizeAt.IsZero() {
			if tier := p.tierAt(p.PrizeAt); tier != "" {
				given[tier]++
			}
		}
	}

	return re.JSON(http.StatusOK, map[string]any{
		"players":    players,
		"perMission": perMission,
		"reached":    reached,
		"given":      given,
	})
}
