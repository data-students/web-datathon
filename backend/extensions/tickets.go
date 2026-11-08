package extensions

import (
	"crypto/rand"
	"encoding/json"
	"log"
	"math/big"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// Tickets on the server: VR turns (tickets_vr.go) and the final presentations
// (tickets_pitch.go). The rules are in tickets_rules.go; the collections in
// pb_migrations/1790001600_tickets.js.
//
// Each has its own switch, VR_ENABLED and PITCH_ENABLED, off unless set, so
// either can run without the other. Off, not one of its routes is registered:
// with VR off the `vr` mission scans exactly as it did before turns existed,
// and with presentations off the challenge is edited as before.
//
// Nothing here sends anything to anybody, except tickets_notify.go — and that
// only with PITCH_NOTIFY_ENABLED, off by default. It only reads users,
// profiles, teams, challenges and attendance, and only ever writes to the
// collections the tickets migrations created.

func vrEnabled() bool    { return EnvBool("VR_ENABLED") }
func pitchEnabled() bool { return EnvBool("PITCH_ENABLED") }

func registerTickets(app *pocketbase.PocketBase) {
	vr, pitch := vrEnabled(), pitchEnabled()
	log.Printf("tickets: VR turns on: %v, presentations on: %v", vr, pitch)
	if !vr && !pitch {
		return
	}
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		participant := apis.RequireAuth("users")
		staff := apis.RequireAuth("admins")

		if vr {
			e.Router.GET("/api/tickets/vr/me", vrMe).Bind(participant)
			e.Router.POST("/api/tickets/vr/request", vrRequest).Bind(participant)
			e.Router.GET("/api/tickets/vr/open", vrOpen).Bind(participant)
			e.Router.POST("/api/tickets/vr/choose", vrChoose).Bind(participant)
			e.Router.GET("/api/tickets/vr/slots", vrSlotsList).Bind(staff)
			e.Router.GET("/api/tickets/vr/queue", vrQueueGet).Bind(staff)
			e.Router.POST("/api/tickets/vr/queue", vrQueueSet).Bind(staff)
			e.Router.POST("/api/tickets/vr/slots/generate", vrGenerate).Bind(staff)
			e.Router.POST("/api/tickets/vr/override", vrOverrideRoute).Bind(staff)
			e.Router.GET("/api/tickets/vr/scores", vrScoreBoard).Bind(staff)
			e.Router.POST("/api/tickets/vr/scores", vrScoreChange).Bind(staff)
		}

		if pitch {
			e.Router.GET("/api/tickets/pitch/me", pitchMe).Bind(participant)
			e.Router.GET("/api/tickets/pitch/schedule", pitchScheduleRoute).Bind(staff)
			e.Router.POST("/api/tickets/pitch/juries", pitchSaveJuries).Bind(staff)
			e.Router.POST("/api/tickets/pitch/generate", pitchGenerate).Bind(staff)
			e.Router.POST("/api/tickets/pitch/publish", pitchPublish).Bind(staff)
			e.Router.POST("/api/tickets/pitch/rebalance", pitchRebalanceRoute).Bind(staff)
			e.Router.POST("/api/tickets/pitch/scan/{token}", pitchScan).Bind(staff)
			e.Router.POST("/api/tickets/pitch/override", pitchOverrideRoute).Bind(staff)
			e.Router.POST("/api/tickets/pitch/turn", pitchTurnRoute).Bind(staff)
			e.Router.POST("/api/tickets/pitch/sides", pitchSidesRoute).Bind(staff)
			e.Router.POST("/api/tickets/pitch/auto", pitchAutoRoute).Bind(staff)
			e.Router.POST("/api/tickets/pitch/challenge", pickChallenge).Bind(participant)
			e.Router.POST("/api/tickets/pitch/challenge/switch", windowSwitch("challenge")).Bind(staff)
			e.Router.POST("/api/tickets/pitch/registration", registerPitch).Bind(participant)
			e.Router.POST("/api/tickets/pitch/registration/switch", windowSwitch("registration")).Bind(staff)
		}

		e.Router.GET("/api/tickets/audit", ticketsAudit).Bind(staff)
		return e.Next()
	})
	if pitch {
		registerChallengeFollow(app)
		registerTicketNotifyRetry(app)
	}
}

/* ------------------------------------------------------------------ */
/*  Answers                                                            */
/* ------------------------------------------------------------------ */

// refuse answers a request the rules turn down with the code the screens
// translate (contract.ts, TicketsError). 409, not 400: the request was well
// formed, the state of things said no.
func refuse(re *core.RequestEvent, code string) error {
	return re.JSON(http.StatusConflict, map[string]string{"code": code})
}

func iso(t time.Time) string {
	if t.IsZero() {
		return ""
	}
	return t.UTC().Format(time.RFC3339)
}

func isoOrNil(t time.Time) any {
	if t.IsZero() {
		return nil
	}
	return iso(t)
}

/* ------------------------------------------------------------------ */
/*  A participant asking too fast                                      */
/* ------------------------------------------------------------------ */

// tooSoon is a per-person cooldown on the requests that write. The real cap is
// in the data — one VR ticket per person — so this only keeps a button held
// down or a retry loop from queueing transactions behind each other.
var (
	lastWrite   = map[string]time.Time{}
	lastWriteMu sync.Mutex
)

const writeCooldown = 2 * time.Second

func tooSoon(uid string) bool {
	lastWriteMu.Lock()
	defer lastWriteMu.Unlock()
	now := time.Now()
	if at, ok := lastWrite[uid]; ok && now.Sub(at) < writeCooldown {
		return true
	}
	lastWrite[uid] = now
	// Kept small: drop anyone not seen for a while.
	if len(lastWrite) > 5000 {
		for k, at := range lastWrite {
			if now.Sub(at) > time.Minute {
				delete(lastWrite, k)
			}
		}
	}
	return false
}

/* ------------------------------------------------------------------ */
/*  Settings                                                           */
/* ------------------------------------------------------------------ */

type vrSettings struct {
	QueueOpen bool `json:"queueOpen"`
}

type pitchSettings struct {
	Published      bool             `json:"published"`
	StartAt        string           `json:"startAt"`
	MinutesPerTeam int              `json:"minutesPerTeam"`
	Excluded       []pitchExclusion `json:"excluded"`
	// Automatic advance: off unless staff switch it on.
	AutoAdvance bool `json:"autoAdvance"`
	// Counts the drafts: every draw adds one. Staff screens send the one they
	// saw when they move a team or publish, so nobody acts on a draft somebody
	// else has just redrawn. The seed itself is only in the log (staff only):
	// this row is readable by any participant with a session.
	Draft int `json:"draft"`
}

// loadSetting reads one `ticket_settings` row into out, leaving out as it was
// when there is none: the defaults are whatever the caller started with.
func loadSetting(app core.App, key string, out any) {
	row, err := app.FindFirstRecordByData("ticket_settings", "key", key)
	if err != nil {
		return
	}
	if raw := row.GetString("value"); raw != "" {
		_ = json.Unmarshal([]byte(raw), out)
	}
}

func saveSetting(app core.App, key string, value any) error {
	row, err := app.FindFirstRecordByData("ticket_settings", "key", key)
	if err != nil {
		collection, err := app.FindCollectionByNameOrId("ticket_settings")
		if err != nil {
			return err
		}
		row = core.NewRecord(collection)
		row.Set("key", key)
	}
	row.Set("value", value)
	return app.Save(row)
}

func loadVrSettings(app core.App) vrSettings {
	s := vrSettings{QueueOpen: true}
	loadSetting(app, "vr", &s)
	return s
}

func loadPitchSettings(app core.App) pitchSettings {
	s := pitchSettings{StartAt: iso(pitchStart), MinutesPerTeam: pitchMinutesPerTeam}
	loadSetting(app, "pitch", &s)
	if s.MinutesPerTeam <= 0 {
		s.MinutesPerTeam = pitchMinutesPerTeam
	}
	return s
}

/* ------------------------------------------------------------------ */
/*  The log                                                            */
/* ------------------------------------------------------------------ */

type auditEntry struct {
	// At most one of these: a staff account or a participant. Neither is an
	// automatic change (auto_start).
	Admin, User string
	Action      string
	TargetType  string
	TargetID    string
	TargetLabel string
	Reason      string
	Before      any
	After       any
}

// writeAudit adds a row to `ticket_audit`. Called with the transaction's app,
// so the change and its record are saved together or not at all. The reason is
// optional (Lucía, 2026-10-23): who, when and what are always there. An empty
// one is stored as auditNoReason, because the column is required and changing
// it would be a migration; the log reads it back as empty.
func writeAudit(app core.App, e auditEntry) error {
	collection, err := app.FindCollectionByNameOrId("ticket_audit")
	if err != nil {
		return err
	}
	row := core.NewRecord(collection)
	if e.Admin != "" {
		row.Set("actor", e.Admin)
	}
	if e.User != "" {
		row.Set("actor_user", e.User)
	}
	row.Set("action", e.Action)
	row.Set("target_type", e.TargetType)
	row.Set("target_id", e.TargetID)
	row.Set("target_label", truncate(e.TargetLabel, 200))
	reason := truncate(strings.TrimSpace(e.Reason), 500)
	if reason == "" {
		reason = auditNoReason
	}
	row.Set("reason", reason)
	if e.Before != nil {
		row.Set("before", e.Before)
	}
	if e.After != nil {
		row.Set("after", e.After)
	}
	return app.Save(row)
}

func truncate(s string, n int) string {
	if r := []rune(s); len(r) > n {
		return string(r[:n])
	}
	return s
}

// auditNoReason stands for "no reason given" in ticket_audit.reason, which
// the schema requires (1790000800_tickets.js).
const auditNoReason = "(sense motiu)"

func ticketsAudit(re *core.RequestEvent) error {
	rows, err := re.App.FindRecordsByFilter("ticket_audit", "", "-created", 500, 0)
	if err != nil {
		return re.InternalServerError("Could not load the log", err)
	}
	type entry struct {
		At          string `json:"at"`
		Actor       string `json:"actor"`
		Action      string `json:"action"`
		TargetType  string `json:"targetType"`
		TargetID    string `json:"targetId"`
		TargetLabel string `json:"targetLabel,omitempty"`
		Reason      string `json:"reason"`
	}
	out := make([]entry, 0, len(rows))
	for _, row := range rows {
		actor := ""
		if id := row.GetString("actor"); id != "" {
			if a, err := re.App.FindRecordById("admins", id); err == nil {
				actor = a.GetString("email")
			}
		} else if id := row.GetString("actor_user"); id != "" {
			actor = attendeeName(re.App, id)
		}
		out = append(out, entry{
			At:          iso(row.GetDateTime("created").Time()),
			Actor:       actor,
			Action:      row.GetString("action"),
			TargetType:  row.GetString("target_type"),
			TargetID:    row.GetString("target_id"),
			TargetLabel: row.GetString("target_label"),
			Reason:      strings.TrimPrefix(row.GetString("reason"), auditNoReason),
		})
	}
	return re.JSON(http.StatusOK, out)
}

/* ------------------------------------------------------------------ */
/*  People and teams                                                   */
/* ------------------------------------------------------------------ */

// verifiedUser is the participant behind a QR, or "" when the code is not a
// current QR of somebody with a confirmed place — checked now, not when the
// QR was issued, as the door and the missions do.
func verifiedUser(app core.App, token string) string {
	uid, ok := qrTokenUser(token)
	if !ok {
		return ""
	}
	user, err := app.FindRecordById("users", uid)
	if err != nil || user.GetString("status") != StatusVerified {
		return ""
	}
	return uid
}

// teamOf is the team somebody leads or belongs to, if any.
func teamOf(app core.App, uid string) *core.Record {
	team, err := app.FindFirstRecordByFilter(
		"teams",
		"leader = {:uid} || team_members ~ {:uid}",
		dbx.Params{"uid": uid},
	)
	if err != nil {
		return nil
	}
	return team
}

// teamMembers is everybody in a team, the leader first.
func teamMembers(team *core.Record) []string {
	members := []string{}
	if leader := team.GetString("leader"); leader != "" {
		members = append(members, leader)
	}
	for _, m := range team.GetStringSlice("team_members") {
		if m != "" && m != team.GetString("leader") {
			members = append(members, m)
		}
	}
	return members
}

func checkedIn(app core.App, uid string) bool {
	row, err := app.FindFirstRecordByData("attendance", "uid", uid)
	return err == nil && row != nil
}

func teamName(team *core.Record) string {
	if name := strings.TrimSpace(team.GetString("name")); name != "" {
		return name
	}
	return team.GetString("code")
}

// cryptoSeed is a draw's seed when staff do not give one: crypto/rand, so
// nobody can predict the order from the outside. It is kept in the log, so
// staff can replay it (seededIntN).
func cryptoSeed() uint32 {
	return uint32(cryptoIntN(1 << 32))
}

// cryptoIntN draws the presentation order: crypto/rand, so nobody can predict
// or replay it from the outside.
func cryptoIntN(n int) int {
	v, err := rand.Int(rand.Reader, big.NewInt(int64(n)))
	if err != nil {
		// The system's randomness failing is not something to work around.
		panic(err)
	}
	return int(v.Int64())
}
