package extensions

import (
	"net/http"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/types"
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
		e.Router.POST("/api/missions/scan/{token}", scanMission).Bind(apis.RequireAuth("admins"))
		e.Router.GET("/api/missions/overview", missionOverview).Bind(apis.RequireAuth("admins"))
		return e.Next()
	})
	registerMissionReminders(app)
}

// qrTokenUser reads the participant out of an entry QR, checking the signature
// and the expiry exactly as confirmAttendance in apis.go does. The missions
// reuse that QR so a participant has one code for the whole weekend.
func qrTokenUser(token string) (string, bool) {
	if len(jwtSecret) == 0 {
		return "", false
	}
	parsed, err := jwt.Parse(token, func(t *jwt.Token) (interface{}, error) {
		if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, jwt.ErrSignatureInvalid
		}
		return jwtSecret, nil
	})
	if err != nil || !parsed.Valid {
		return "", false
	}
	claims, _ := parsed.Claims.(jwt.MapClaims)
	uid, _ := claims["uid"].(string)
	return uid, uid != ""
}

// loadMissionStates is the catalogue with staff's changes applied.
func loadMissionStates(app core.App) ([]missionState, error) {
	rows, err := app.FindAllRecords("mission_settings")
	if err != nil {
		return nil, err
	}
	settings := make(map[string]missionSetting, len(rows))
	for _, row := range rows {
		settings[row.GetString("mission")] = missionSetting{
			ScheduledAt: row.GetDateTime("scheduled_at").Time(),
			Override:    row.GetString("active_override"),
		}
	}
	return withMissionSettings(settings), nil
}

// missionProgress is what one participant has done and collected.
func missionProgress(app core.App, uid string) (done, claimed map[string]bool, err error) {
	rows, err := app.FindAllRecords("mission_scans", dbx.HashExp{"uid": uid})
	if err != nil {
		return nil, nil, err
	}
	done, claimed = map[string]bool{}, map[string]bool{}
	for _, row := range rows {
		mission := row.GetString("mission")
		// Only the current catalogue counts: a row for a mission since dropped
		// from it (challenges) is kept, but is no longer progress.
		if isMission(mission) {
			done[mission] = true
		}
		if !row.GetDateTime("claimed_at").IsZero() {
			claimed[mission] = true
		}
	}
	return done, claimed, nil
}

type scanReply struct {
	// One of the outcomes in decideScan, or "invalid" for a code that is not a
	// current QR of a verified participant.
	Outcome string `json:"outcome"`
	// The name the person scanning reads back out loud.
	Who string `json:"who"`
	// After a visit: prizes earned and not collected yet, so whoever is at the
	// door can send them on to the prize table.
	Unclaimed []string `json:"unclaimed,omitempty"`
}

func scanMission(re *core.RequestEvent) error {
	var body struct {
		Mission string `json:"mission"`
		Mode    string `json:"mode"`
	}
	if err := re.BindBody(&body); err != nil {
		return re.BadRequestError("Invalid body", err)
	}
	validTarget := isMission(body.Mission) || (body.Mission == missionSpecial && body.Mode == scanClaim)
	if (body.Mode != scanVisit && body.Mode != scanClaim) || !validTarget {
		return re.BadRequestError("Unknown mission or mode", nil)
	}

	// A function, not a value: re.JSON writes the response the moment it runs.
	invalid := func() error { return re.JSON(http.StatusOK, scanReply{Outcome: "invalid"}) }

	uid, ok := qrTokenUser(re.Request.PathValue("token"))
	if !ok {
		return invalid()
	}
	// The game is for confirmed places only, checked here and not only when the
	// QR was issued: a decision can be reversed inside the token's lifetime.
	user, err := re.App.FindRecordById("users", uid)
	if err != nil || user.GetString("status") != StatusVerified {
		return invalid()
	}

	done, claimed, err := missionProgress(re.App, uid)
	if err != nil {
		return re.InternalServerError("Could not load progress", err)
	}
	states, err := loadMissionStates(re.App)
	if err != nil {
		return re.InternalServerError("Could not load the programme", err)
	}

	// The VR runs on turns once tickets are on: the door checks the turn before
	// the mission rules. Off, this never refuses (tickets_vr.go). Prizes and
	// every other mission never go through it.
	if body.Mission == "vr" && body.Mode == scanVisit && !done["vr"] {
		if refusal := vrDoorRefusal(re.App, uid); refusal != "" {
			return re.JSON(http.StatusOK, scanReply{Outcome: refusal, Who: attendeeName(re.App, uid)})
		}
	}

	outcome := decideScan(states, done, claimed, body.Mission, body.Mode, time.Now())

	switch outcome {
	case "recorded":
		if err := saveMissionScan(re.App, uid, body.Mission, re.Auth.Id, false); err != nil {
			// The unique index refused a second scanner that got here first.
			if existing, _ := findMissionScan(re.App, uid, body.Mission); existing != nil {
				outcome = "already"
			} else {
				return re.InternalServerError("Could not record the mission", err)
			}
		}
		if body.Mission == "vr" && outcome == "recorded" {
			vrDoorCheckIn(re.App, uid, re.Auth.Id)
		}
	case "claimed":
		if err := claimMissionPrize(re.App, uid, body.Mission, re.Auth.Id); err != nil {
			return re.InternalServerError("Could not record the prize", err)
		}
	}

	reply := scanReply{Outcome: outcome, Who: attendeeName(re.App, uid)}
	if outcome == "recorded" || outcome == "already" {
		done[body.Mission] = true
		reply.Unclaimed = unclaimedPrizes(done, claimed)
	}
	return re.JSON(http.StatusOK, reply)
}

func findMissionScan(app core.App, uid, mission string) (*core.Record, error) {
	return app.FindFirstRecordByFilter(
		"mission_scans",
		"uid = {:uid} && mission = {:mission}",
		dbx.Params{"uid": uid, "mission": mission},
	)
}

func saveMissionScan(app core.App, uid, mission, recorder string, claimedNow bool) error {
	collection, err := app.FindCollectionByNameOrId("mission_scans")
	if err != nil {
		return err
	}
	record := core.NewRecord(collection)
	record.Set("uid", uid)
	record.Set("mission", mission)
	record.Set("recorder", recorder)
	if claimedNow {
		record.Set("claimed_at", types.NowDateTime())
	}
	return app.Save(record)
}

// claimMissionPrize marks the prize as handed over. A mission's prize is the
// row its visit already created — inserting a second one is the bug the
// activities app had. The whole-route prize has no visit, so it is a row of its
// own.
func claimMissionPrize(app core.App, uid, mission, recorder string) error {
	if mission == missionSpecial {
		return saveMissionScan(app, uid, mission, recorder, true)
	}
	record, err := findMissionScan(app, uid, mission)
	if err != nil {
		return err
	}
	record.Set("claimed_at", types.NowDateTime())
	return app.Save(record)
}

type missionCount struct {
	Done    int `json:"done"`
	Claimed int `json:"claimed"`
}

// missionOverview is numbers only: no names, no addresses.
func missionOverview(re *core.RequestEvent) error {
	var rows []struct {
		Mission string `db:"mission"`
		Done    int    `db:"done"`
		Claimed int    `db:"claimed"`
	}
	err := re.App.DB().NewQuery(`
		SELECT mission,
		       COUNT(*) AS done,
		       COALESCE(SUM(CASE WHEN claimed_at != '' THEN 1 ELSE 0 END), 0) AS claimed
		FROM mission_scans
		GROUP BY mission
	`).All(&rows)
	if err != nil {
		return re.InternalServerError("Could not count missions", err)
	}

	var players struct {
		N int `db:"n"`
	}
	err = re.App.DB().
		NewQuery(`SELECT COUNT(DISTINCT uid) AS n FROM mission_scans WHERE mission != {:special}`).
		Bind(dbx.Params{"special": missionSpecial}).
		One(&players)
	if err != nil {
		return re.InternalServerError("Could not count players", err)
	}

	perMission := make(map[string]missionCount, len(missionCatalog))
	for _, m := range missionCatalog {
		perMission[m.ID] = missionCount{}
	}
	special := 0
	for _, row := range rows {
		if row.Mission == missionSpecial {
			special = row.Claimed
			continue
		}
		if _, known := perMission[row.Mission]; known {
			perMission[row.Mission] = missionCount{Done: row.Done, Claimed: row.Claimed}
		}
	}

	return re.JSON(http.StatusOK, map[string]any{
		"players":        players.N,
		"perMission":     perMission,
		"specialClaimed": special,
	})
}
