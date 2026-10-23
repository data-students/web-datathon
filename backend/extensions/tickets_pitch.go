package extensions

import (
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"math"
	"net/http"
	"regexp"
	"slices"
	"sort"
	"strings"
	"time"

	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/types"
)

// The final presentations: staff set juries and draw an order, teams see their
// own turn (numbers only, never another team's name), and each jury's scanner
// takes the QR of every member who presents. The first one starts the turn;
// each one is recorded as the `presentacions` mission, which is also the record
// of who presented.

func pitchSlotFromRecord(r *core.Record) pitchSlot {
	manual := r.GetString("manual")
	if manual == "" {
		manual = manualAuto
	}
	return pitchSlot{
		Team:        r.GetString("team"),
		Jury:        r.GetInt("jury"),
		Position:    r.GetInt("position"),
		ScheduledAt: r.GetDateTime("scheduled_at").Time(),
		Status:      r.GetString("status"),
		Manual:      manual,
		StartedAt:   r.GetDateTime("started_at").Time(),
		Confirmed:   r.GetString("done_by") != "",
	}
}

func loadPitchSlots(app core.App) (map[string]*core.Record, []pitchSlot, error) {
	rows, err := app.FindAllRecords("pitch_slots")
	if err != nil {
		return nil, nil, err
	}
	byTeam := make(map[string]*core.Record, len(rows))
	slots := make([]pitchSlot, 0, len(rows))
	for _, r := range rows {
		byTeam[r.GetString("team")] = r
		slots = append(slots, pitchSlotFromRecord(r))
	}
	sort.Slice(slots, func(i, j int) bool {
		if slots[i].Jury != slots[j].Jury {
			return slots[i].Jury < slots[j].Jury
		}
		return slots[i].Position < slots[j].Position
	})
	return byTeam, slots, nil
}

// loadPitchExtra is the second turns (a side challenge's round, or moved up by
// the AED jury), one pitch_extra_slots row each (pb_migrations/1790001500),
// which only staff may read. In jury and position order.
func loadPitchExtra(app core.App) []pitchExtraSlot {
	extra := []pitchExtraSlot{}
	rows, err := app.FindAllRecords("pitch_extra_slots")
	if err != nil {
		return extra
	}
	for _, r := range rows {
		manual := r.GetString("manual")
		if manual == "" {
			manual = manualAuto
		}
		extra = append(extra, pitchExtraSlot{
			Kind:        r.GetString("kind"),
			Team:        r.GetString("team"),
			Jury:        r.GetInt("jury"),
			Position:    r.GetInt("position"),
			ScheduledAt: r.GetDateTime("scheduled_at").Time(),
			Status:      r.GetString("status"),
			Manual:      manual,
			StartedAt:   r.GetDateTime("started_at").Time(),
			Confirmed:   r.GetString("done_by") != "",
			DoneBy:      r.GetString("done_by"),
			Reason:      r.GetString("reason"),
		})
	}
	sort.SliceStable(extra, func(i, j int) bool {
		if extra[i].Jury != extra[j].Jury {
			return extra[i].Jury < extra[j].Jury
		}
		return extra[i].Position < extra[j].Position
	})
	return extra
}

// savePitchExtra makes pitch_extra_slots what `extra` says: rows that are no
// longer there are deleted, changed ones updated and new ones created, a turn
// being its (jury, team). As in savePitchSlots, changed rows pass through
// negative positions first, so the unique (jury, position) index never sees
// two rows collide while a queue is reordered.
func savePitchExtra(tx core.App, extra []pitchExtraSlot) error {
	collection, err := tx.FindCollectionByNameOrId("pitch_extra_slots")
	if err != nil {
		return err
	}
	rows, err := tx.FindAllRecords(collection)
	if err != nil {
		return err
	}
	key := func(jury int, team string) string { return fmt.Sprintf("%d/%s", jury, team) }
	want := make(map[string]bool, len(extra))
	for _, e := range extra {
		want[key(e.Jury, e.Team)] = true
	}
	byKey := make(map[string]*core.Record, len(rows))
	for _, r := range rows {
		k := key(r.GetInt("jury"), r.GetString("team"))
		if !want[k] {
			if err := tx.Delete(r); err != nil {
				return err
			}
			continue
		}
		byKey[k] = r
	}
	for i, e := range extra {
		if r := byKey[key(e.Jury, e.Team)]; r != nil && r.GetInt("position") != e.Position {
			r.Set("position", -(i + 1))
			if err := tx.Save(r); err != nil {
				return err
			}
		}
	}
	for _, e := range extra {
		r := byKey[key(e.Jury, e.Team)]
		if r == nil {
			r = core.NewRecord(collection)
			r.Set("kind", e.Kind)
			r.Set("team", e.Team)
			r.Set("jury", e.Jury)
		}
		r.Set("position", e.Position)
		r.Set("scheduled_at", e.ScheduledAt)
		r.Set("status", e.Status)
		r.Set("manual", e.Manual)
		if e.StartedAt.IsZero() {
			r.Set("started_at", "")
		} else {
			r.Set("started_at", e.StartedAt)
		}
		if !e.Confirmed {
			r.Set("done_by", "")
		} else if e.DoneBy != "" {
			r.Set("done_by", e.DoneBy)
		}
		r.Set("reason", e.Reason)
		if err := tx.Save(r); err != nil {
			return err
		}
	}
	return nil
}

// loadPitchQueues is every jury's queue as its room runs it, by jury: what a
// change is compared against to tell teams that one team is left ahead.
func loadPitchQueues(app core.App, main []pitchSlot) map[int][]pitchSlot {
	return pitchQueues(main, loadPitchExtra(app))
}

// extraIndex is where a team's second turn in a jury is, or -1.
func extraIndex(extra []pitchExtraSlot, team string, jury int) int {
	return slices.IndexFunc(extra, func(e pitchExtraSlot) bool { return e.Team == team && e.Jury == jury })
}

func loadJuries(app core.App) ([]pitchJury, error) {
	rows, err := app.FindAllRecords("pitch_juries")
	if err != nil {
		return nil, err
	}
	juries := make([]pitchJury, 0, len(rows))
	for _, r := range rows {
		juries = append(juries, pitchJury{
			Number:     r.GetInt("number"),
			Label:      r.GetString("label"),
			Room:       r.GetString("room"),
			Challenges: r.GetStringSlice("challenges"),
		})
	}
	sort.Slice(juries, func(i, j int) bool { return juries[i].Number < juries[j].Number })
	return juries, nil
}

func juryJSON(j pitchJury) map[string]any {
	challenges := j.Challenges
	if challenges == nil {
		challenges = []string{}
	}
	return map[string]any{"number": j.Number, "label": j.Label, "room": j.Room, "challenges": challenges}
}

// savePitchSlots writes every changed row of `after`. Positions pass through
// negative values first, so the unique (jury, position) index never sees two
// rows on the same place halfway through a reorder.
func savePitchSlots(tx core.App, rows map[string]*core.Record, before, after []pitchSlot) error {
	was := make(map[string]pitchSlot, len(before))
	for _, s := range before {
		was[s.Team] = s
	}
	var changed []pitchSlot
	for _, s := range after {
		if old, ok := was[s.Team]; !ok || old != s {
			changed = append(changed, s)
		}
	}
	for i, s := range changed {
		row := rows[s.Team]
		if row == nil {
			return errNotFound
		}
		row.Set("position", -(i + 1))
		if err := tx.Save(row); err != nil {
			return err
		}
	}
	for _, s := range changed {
		row := rows[s.Team]
		row.Set("jury", s.Jury)
		row.Set("position", s.Position)
		row.Set("scheduled_at", s.ScheduledAt)
		row.Set("status", s.Status)
		row.Set("manual", s.Manual)
		if s.StartedAt.IsZero() {
			row.Set("started_at", "")
		} else {
			row.Set("started_at", s.StartedAt)
		}
		if err := tx.Save(row); err != nil {
			return err
		}
	}
	return nil
}

/* ------------------------------------------------------------------ */
/*  Participant                                                        */
/* ------------------------------------------------------------------ */

// presented is whether this person is recorded as having presented: the
// `presentacions` mission, which a jury's scan writes.
func presented(app core.App, uid string) bool {
	row, _ := findMissionScan(app, uid, missionPresentations)
	return row != nil
}

func pitchView(app core.App, uid string) (map[string]any, error) {
	now := time.Now()
	settings := loadPitchSettings(app)
	view := map[string]any{
		"published":    settings.Published,
		"turn":         nil,
		"extra":        []map[string]any{},
		"challenge":    nil,
		"registration": nil,
		"serverNow":    iso(now),
	}
	team := teamOf(app, uid)
	if team == nil {
		return view, nil
	}
	challenge, err := challengeView(app, team, now)
	if err != nil {
		return nil, err
	}
	view["challenge"] = challenge
	view["registration"] = registrationView(app, team, now)
	if !settings.Published {
		return view, nil
	}

	_, slots, err := loadPitchSlots(app)
	if err != nil {
		return nil, err
	}
	juries, err := loadJuries(app)
	if err != nil {
		return nil, err
	}
	extra := loadPitchExtra(app)
	scanned := presented(app, uid)
	if mine, ok := findPitchSlot(slots, team.Id); ok {
		view["turn"] = pitchTurnJSON(pitchJuryQueue(slots, extra, mine.Jury), team.Id, mine.Jury, juries, now, settings, scanned)
	}
	second := []map[string]any{}
	for _, e := range extra {
		if e.Team != team.Id {
			continue
		}
		turn := pitchTurnJSON(pitchJuryQueue(slots, extra, e.Jury), team.Id, e.Jury, juries, now, settings, scanned)
		turn["kind"] = e.Kind
		second = append(second, turn)
	}
	sort.Slice(second, func(i, j int) bool { return second[i]["jury"].(int) < second[j]["jury"].(int) })
	view["extra"] = second
	return view, nil
}

// pitchTurnJSON is one of a team's turns as its page shows it, read off the
// queue of the jury it is in.
func pitchTurnJSON(queue []pitchSlot, team string, juryNumber int, juries []pitchJury, now time.Time, settings pitchSettings, scanned bool) map[string]any {
	mine, _ := findPitchSlot(queue, team)
	jury := pitchJury{Number: juryNumber}
	for _, j := range juries {
		if j.Number == juryNumber {
			jury = j
		}
	}
	estimate := pitchEstimate(queue, team, now, settings.MinutesPerTeam)
	// Whether the jury's scanner would start the turn right now.
	active := mine.Status == pitchPending && decidePitchScan(pitchScanInput{
		Published: true, Slots: queue, Team: team, Jury: juryNumber,
	}) == "recorded"
	return map[string]any{
		"jury":        juryNumber,
		"juryLabel":   jury.Label,
		"room":        jury.Room,
		"position":    mine.Position,
		"ahead":       pitchAhead(queue, team),
		"scheduledAt": iso(mine.ScheduledAt),
		"estimatedAt": isoOrNil(estimate),
		"onTime":      pitchOnTime(mine, estimate, pitchOnTimeTolerance),
		"status":      mine.Status,
		"active":      active,
		"unconfirmed": mine.Status == pitchDone && !mine.Confirmed,
		"meScanned":   scanned,
	}
}

func pitchMe(re *core.RequestEvent) error {
	applyPitchAutoAdvance(re.App, time.Now())
	view, err := pitchView(re.App, re.Auth.Id)
	if err != nil {
		return re.InternalServerError("Could not load the presentation", err)
	}
	return re.JSON(http.StatusOK, view)
}

// applyPitchAutoAdvance moves on every turn that has held its jury's queue
// for pitchAutoAfter, when staff have switched automatic advance on (it starts
// off). Nobody runs a timer: every look at the presentations — a team's card,
// the staff panel, a scan — catches up. Each one is logged with no actor and
// the action "auto_start", and the team reads "pendent de confirmació" until a
// member is scanned.
func applyPitchAutoAdvance(app core.App, now time.Time) {
	settings := loadPitchSettings(app)
	if !settings.Published || !settings.AutoAdvance {
		return
	}
	// Every team's card polls through here: a plain read first, so a write
	// transaction — one at a time for the whole server — only opens when some
	// turn is actually due to move. Inside it the check runs again.
	anyLate := func(queues map[int][]pitchSlot) bool {
		for _, queue := range queues {
			if len(pitchOverdue(queue, now, settings.MinutesPerTeam, pitchAutoAfter)) > 0 {
				return true
			}
		}
		return false
	}
	if _, slots, err := loadPitchSlots(app); err != nil || !anyLate(loadPitchQueues(app, slots)) {
		return
	}
	var before map[int][]pitchSlot
	moved := false
	err := app.RunInTransaction(func(tx core.App) error {
		rows, slots, err := loadPitchSlots(tx)
		if err != nil {
			return err
		}
		extra := loadPitchExtra(tx)
		before = pitchQueues(slots, extra)
		extraMoved := false
		for _, jury := range pitchQueueJuries(slots, extra) {
			for _, late := range pitchOverdue(before[jury], now, settings.MinutesPerTeam, pitchAutoAfter) {
				if row := rows[late.Team]; row != nil && row.GetInt("jury") == jury {
					row.Set("status", pitchDone)
					row.Set("started_at", now)
					if err := tx.Save(row); err != nil {
						return err
					}
				} else if i := extraIndex(extra, late.Team, jury); i >= 0 {
					extra[i].Status, extra[i].StartedAt = pitchDone, now
					extraMoved = true
				} else {
					continue
				}
				label := late.Team
				if team, err := tx.FindRecordById("teams", late.Team); err == nil {
					label = teamName(team)
				}
				if err := writeAudit(tx, auditEntry{
					Action: "auto_start", TargetType: "pitch_slot", TargetID: late.Team, TargetLabel: label,
					Reason: fmt.Sprintf("automatic: %d min past due", int(late.By.Minutes())),
				}); err != nil {
					return err
				}
				moved = true
			}
		}
		if extraMoved {
			return savePitchExtra(tx, extra)
		}
		return nil
	})
	if err != nil {
		log.Printf("tickets: automatic advance failed: %v", err)
		return
	}
	if moved {
		notifyPitchQueueChange(app, before)
	}
}

/* ------------------------------------------------------------------ */
/*  Staff                                                              */
/* ------------------------------------------------------------------ */

func pitchSchedule(app core.App) (map[string]any, error) {
	now := time.Now()
	settings := loadPitchSettings(app)
	juries, err := loadJuries(app)
	if err != nil {
		return nil, err
	}
	_, slots, err := loadPitchSlots(app)
	if err != nil {
		return nil, err
	}
	challengeRows, err := app.FindAllRecords("challenges")
	if err != nil {
		return nil, err
	}
	signedUp, err := registeredTeams(app)
	if err != nil {
		return nil, err
	}
	registered := len(signedUp)
	teamRows, err := app.FindAllRecords("teams")
	if err != nil {
		return nil, err
	}
	teams := make(map[string]*core.Record, len(teamRows))
	perChallenge := map[string]int{}
	for _, t := range teamRows {
		teams[t.Id] = t
		perChallenge[t.GetString("challenge")]++
	}
	challengeName := map[string]string{}
	challenges := make([]map[string]any, 0, len(challengeRows))
	for _, c := range challengeRows {
		challengeName[c.Id] = c.GetString("name")
		challenges = append(challenges, map[string]any{
			"id": c.Id, "name": c.GetString("name"), "teams": perChallenge[c.Id],
		})
	}

	rounds := pitchRoundsEnabled()
	answers := map[string]pitchAnswer{}
	if rounds {
		answers = loadPitchAnswers(app)
	}
	extra := loadPitchExtra(app)
	// Each jury's queue as its room runs it: the second turns sent there go
	// after its own teams. A team with a second turn shows up in both queues.
	rows := make([]map[string]any, 0, len(slots)+len(extra))
	for _, jury := range pitchQueueJuries(slots, extra) {
		queue := pitchJuryQueue(slots, extra, jury)
		late := map[string]int{}
		if settings.Published {
			for _, l := range pitchOverdue(queue, now, settings.MinutesPerTeam, pitchAlertAfter) {
				late[l.Team] = int(l.By.Minutes())
			}
		}
		for _, s := range queue {
			rows = append(rows, pitchRowJSON(app, s, queue, teams, challengeName, late, answers, extra, slots, now, settings))
		}
	}
	excluded := make([]map[string]string, 0, len(settings.Excluded))
	for _, e := range settings.Excluded {
		label := e.Team
		if t := teams[e.Team]; t != nil {
			label = teamName(t)
		}
		excluded = append(excluded, map[string]string{"team": e.Team, "reason": e.Reason, "teamName": label})
	}
	juryList := make([]map[string]any, 0, len(juries))
	for _, j := range juries {
		juryList = append(juryList, juryJSON(j))
	}
	sideList := []sideChallenge{}
	if rounds {
		sideList = loadSideChallenges(app)
	}
	return map[string]any{
		"published":      settings.Published,
		"draft":          settings.Draft,
		"seed":           lastDrawSeed(app),
		"rounds":         rounds,
		"sides":          sideList,
		"juries":         juryList,
		"challenges":     challenges,
		"minutesPerTeam": settings.MinutesPerTeam,
		"rows":           rows,
		"excluded":       excluded,
		"autoAdvance":    settings.AutoAdvance,
		"alertMinutes":   int(pitchAlertAfter.Minutes()),
		"autoMinutes":    int(pitchAutoAfter.Minutes()),
		"challengePick": map[string]any{
			"manual":   loadWindowSettings(app, "challenge").Manual,
			"open":     challengePickOpen(app, now),
			"closesAt": iso(challengeCloseAt),
		},
		"registration": map[string]any{
			"manual":     loadWindowSettings(app, "registration").Manual,
			"open":       registrationOpen(app, now),
			"opensAt":    iso(registrationOpensAt),
			"closesAt":   iso(registrationClosesAt),
			"registered": registered,
		},
	}, nil
}

// pitchRowJSON is one turn in a jury's queue as the staff panel shows it.
func pitchRowJSON(
	app core.App, s pitchSlot, queue []pitchSlot, teams map[string]*core.Record, challengeName map[string]string,
	late map[string]int, answers map[string]pitchAnswer, extra []pitchExtraSlot, main []pitchSlot,
	now time.Time, settings pitchSettings,
) map[string]any {
	team := teams[s.Team]
	name, challenge, checkins := s.Team, "", []map[string]string{}
	if team != nil {
		name, challenge = teamName(team), challengeName[team.GetString("challenge")]
		// Who has presented: the members whose QR a jury scanned.
		for _, m := range teamMembers(team) {
			if presented(app, m) {
				checkins = append(checkins, map[string]string{"uid": m, "name": attendeeName(app, m)})
			}
		}
	}
	overdue := any(nil)
	if by, ok := late[s.Team]; ok {
		overdue = by
	}
	kind := "main"
	if i := extraIndex(extra, s.Team, s.Jury); i >= 0 {
		kind = extra[i].Kind
	}
	// Too close to another of the team's turns, as things are running now.
	conflict := settings.Published && pitchTurnsClash(
		pitchTurnTimes(main, extra, s.Team, now, settings.MinutesPerTeam), settings.MinutesPerTeam, pitchTravelMinutes)
	return map[string]any{
		"team":        s.Team,
		"teamName":    name,
		"challenge":   challenge,
		"jury":        s.Jury,
		"position":    s.Position,
		"scheduledAt": iso(s.ScheduledAt),
		"estimatedAt": isoOrNil(pitchEstimate(queue, s.Team, now, settings.MinutesPerTeam)),
		"checkins":    checkins,
		"status":      s.Status,
		"confirmed":   s.Confirmed,
		"overdue":     overdue,
		"manual":      s.Manual,
		"startedAt":   isoOrNil(s.StartedAt),
		"side":        sideOrNil(answers[s.Team].Side),
		"sponsor":     answers[s.Team].Sponsor,
		"kind":        kind,
		"conflict":    conflict,
	}
}

func sideOrNil(side string) any {
	if side == "" {
		return nil
	}
	return side
}

func pitchScheduleRoute(re *core.RequestEvent) error {
	applyPitchAutoAdvance(re.App, time.Now())
	schedule, err := pitchSchedule(re.App)
	if err != nil {
		return re.InternalServerError("Could not load the schedule", err)
	}
	return re.JSON(http.StatusOK, schedule)
}

type juriesBody struct {
	Juries []struct {
		Number     int      `json:"number"`
		Label      string   `json:"label"`
		Room       string   `json:"room"`
		Challenges []string `json:"challenges"`
	} `json:"juries"`
	Reason string `json:"reason"`
}

func (b juriesBody) juries() []pitchJury {
	out := make([]pitchJury, 0, len(b.Juries))
	for _, j := range b.Juries {
		out = append(out, pitchJury{Number: j.Number, Label: truncate(j.Label, 64), Room: truncate(j.Room, 64), Challenges: j.Challenges})
	}
	return out
}

// replaceJuries swaps the jury rows for these. Only the presentation's own
// collection is touched; challenges are only pointed at.
func replaceJuries(tx core.App, juries []pitchJury) error {
	old, err := tx.FindAllRecords("pitch_juries")
	if err != nil {
		return err
	}
	for _, r := range old {
		if err := tx.Delete(r); err != nil {
			return err
		}
	}
	collection, err := tx.FindCollectionByNameOrId("pitch_juries")
	if err != nil {
		return err
	}
	for _, j := range juries {
		row := core.NewRecord(collection)
		row.Set("number", j.Number)
		row.Set("label", j.Label)
		row.Set("room", j.Room)
		row.Set("challenges", j.Challenges)
		if err := tx.Save(row); err != nil {
			return err
		}
	}
	return nil
}

func pitchSaveJuries(re *core.RequestEvent) error {
	var body juriesBody
	if err := re.BindBody(&body); err != nil {
		return re.BadRequestError("Invalid body", err)
	}
	if reasonOf(body.Reason) == "" {
		return refuse(re, "reason-required")
	}
	if loadPitchSettings(re.App).Published {
		return refuse(re, "published")
	}
	juries := body.juries()
	for _, j := range juries {
		if j.Number < 1 {
			return refuse(re, "jury-problems")
		}
	}
	if len(pitchJuryProblems(juries)) > 0 {
		return refuse(re, "jury-problems")
	}
	err := re.App.RunInTransaction(func(tx core.App) error {
		before, err := loadJuries(tx)
		if err != nil {
			return err
		}
		if err := replaceJuries(tx, juries); err != nil {
			return err
		}
		return writeAudit(tx, auditEntry{
			Admin: re.Auth.Id, Action: "save_juries", TargetType: "pitch_jury", TargetID: "*",
			Reason: body.Reason, Before: before, After: juries,
		})
	})
	if err != nil {
		return re.InternalServerError("Could not save the juries", err)
	}
	return re.JSON(http.StatusOK, map[string]bool{"ok": true})
}

// lastDrawSeed is the seed of the latest draft, from the log: the settings row
// is readable by participants, the log only by staff.
func lastDrawSeed(app core.App) any {
	rows, err := app.FindRecordsByFilter("ticket_audit", "action = 'generate'", "-created", 1, 0)
	if err != nil || len(rows) == 0 {
		return nil
	}
	var after struct {
		Seed *uint32 `json:"seed"`
	}
	if raw := rows[0].GetString("after"); raw != "" {
		_ = json.Unmarshal([]byte(raw), &after)
	}
	if after.Seed == nil {
		return nil
	}
	return *after.Seed
}

// draftChanged: the screen saw another draft than the one there is now.
func draftChanged(seen *int, settings pitchSettings) bool {
	return seen != nil && *seen != settings.Draft
}

func pitchGenerate(re *core.RequestEvent) error {
	var body struct {
		StartAt        string `json:"startAt"`
		MinutesPerTeam int    `json:"minutesPerTeam"`
		// Replays an earlier draw; without it, a new random one.
		Seed *uint32 `json:"seed"`
		// The draft this screen showed.
		Draft *int `json:"draft"`
	}
	if err := re.BindBody(&body); err != nil {
		return re.BadRequestError("Invalid body", err)
	}
	startAt, err := time.Parse(time.RFC3339, body.StartAt)
	if err != nil || body.MinutesPerTeam < 1 || body.MinutesPerTeam > 60 {
		return re.BadRequestError("Invalid start or minutes", nil)
	}
	settings := loadPitchSettings(re.App)
	if settings.Published {
		return refuse(re, "published")
	}
	if draftChanged(body.Draft, settings) {
		return refuse(re, "changed")
	}
	seed := cryptoSeed()
	if body.Seed != nil {
		seed = *body.Seed
	}
	rounds := pitchRoundsEnabled()
	answers := map[string]pitchAnswer{}
	sides := []sideChallenge{}
	if rounds {
		answers = loadPitchAnswers(re.App)
		sides = loadSideChallenges(re.App)
	}
	juries, err := loadJuries(re.App)
	if err != nil {
		return re.InternalServerError("Could not load the juries", err)
	}

	teamRows, err := re.App.FindAllRecords("teams")
	if err != nil {
		return re.InternalServerError("Could not load the teams", err)
	}
	signedUp, err := registeredTeams(re.App)
	if err != nil {
		return re.InternalServerError("Could not load the sign-ups", err)
	}
	teams := make([]pitchTeam, 0, len(teamRows))
	for _, t := range teamRows {
		members := []pitchMember{}
		for _, m := range teamMembers(t) {
			members = append(members, pitchMember{UID: m, CheckedIn: checkedIn(re.App, m)})
		}
		team := pitchTeam{
			ID: t.Id, Challenge: t.GetString("challenge"), Registered: signedUp[t.Id], Members: members,
		}
		if answer, ok := answers[t.Id]; ok && rounds {
			team.Request = &answer.pitchRequest
		}
		teams = append(teams, team)
	}
	slots, excluded := generatePitchSchedule(teams, juries, startAt, body.MinutesPerTeam, seededIntN(seed), sides)

	refusal := ""
	err = re.App.RunInTransaction(func(tx core.App) error {
		// Checked again inside: two staff drawing at once, the second one is told.
		current := loadPitchSettings(tx)
		if current.Published {
			refusal = "published"
			return nil
		}
		if draftChanged(body.Draft, current) {
			refusal = "changed"
			return nil
		}
		settings = current
		old, err := tx.FindAllRecords("pitch_slots")
		if err != nil {
			return err
		}
		for _, r := range old {
			if err := tx.Delete(r); err != nil {
				return err
			}
		}
		collection, err := tx.FindCollectionByNameOrId("pitch_slots")
		if err != nil {
			return err
		}
		for _, s := range slots {
			row := core.NewRecord(collection)
			row.Set("team", s.Team)
			row.Set("jury", s.Jury)
			row.Set("position", s.Position)
			row.Set("scheduled_at", s.ScheduledAt)
			row.Set("status", s.Status)
			row.Set("manual", s.Manual)
			if err := tx.Save(row); err != nil {
				return err
			}
		}
		settings.StartAt = iso(startAt)
		settings.MinutesPerTeam = body.MinutesPerTeam
		settings.Excluded = excluded
		settings.Draft++
		if err := saveSetting(tx, "pitch", settings); err != nil {
			return err
		}
		return writeAudit(tx, auditEntry{
			Admin: re.Auth.Id, Action: "generate", TargetType: "pitch_slot", TargetID: "*",
			Reason: "order drawn", After: map[string]any{
				"startAt": settings.StartAt, "minutesPerTeam": body.MinutesPerTeam, "teams": len(slots),
				"seed": seed, "draft": settings.Draft, "rounds": rounds,
			},
		})
	})
	if refusal != "" {
		return refuse(re, refusal)
	}
	if err != nil {
		return re.InternalServerError("Could not draw the order", err)
	}
	return pitchScheduleRoute(re)
}

// pitchPublish makes the order visible to the teams, and — only with
// TICKETS_NOTIFY_ENABLED — tells each of them their jury and time by email.
func pitchPublish(re *core.RequestEvent) error {
	var body struct {
		// The draft this screen showed; left out, whatever is there is published.
		Draft *int `json:"draft"`
	}
	if err := re.BindBody(&body); err != nil {
		return re.BadRequestError("Invalid body", err)
	}
	_, slots, err := loadPitchSlots(re.App)
	if err != nil {
		return re.InternalServerError("Could not load the schedule", err)
	}
	if len(slots) == 0 {
		return refuse(re, "empty")
	}
	refusal := ""
	err = re.App.RunInTransaction(func(tx core.App) error {
		settings := loadPitchSettings(tx)
		if draftChanged(body.Draft, settings) {
			refusal = "changed"
			return nil
		}
		settings.Published = true
		if err := saveSetting(tx, "pitch", settings); err != nil {
			return err
		}
		return writeAudit(tx, auditEntry{
			Admin: re.Auth.Id, Action: "publish", TargetType: "pitch_slot", TargetID: "*", Reason: "order published",
		})
	})
	if refusal != "" {
		return refuse(re, refusal)
	}
	if err != nil {
		return re.InternalServerError("Could not publish", err)
	}
	notifyPitchPublished(re.App)
	return re.JSON(http.StatusOK, map[string]bool{"ok": true})
}

func pitchRebalanceRoute(re *core.RequestEvent) error {
	var body juriesBody
	if err := re.BindBody(&body); err != nil {
		return re.BadRequestError("Invalid body", err)
	}
	if reasonOf(body.Reason) == "" {
		return refuse(re, "reason-required")
	}
	settings := loadPitchSettings(re.App)
	if !settings.Published {
		return refuse(re, "not-published")
	}
	juries := body.juries()

	var moved []string
	var before map[int][]pitchSlot
	refusal := ""
	err := re.App.RunInTransaction(func(tx core.App) error {
		rows, slots, err := loadPitchSlots(tx)
		if err != nil {
			return err
		}
		before = loadPitchQueues(tx, slots)
		teamChallenge := map[string]string{}
		for team := range rows {
			if t, err := tx.FindRecordById("teams", team); err == nil {
				teamChallenge[team] = t.GetString("challenge")
			}
		}
		// A jury with second turns in its queue cannot go: they would be left nowhere.
		for _, e := range loadPitchExtra(tx) {
			if !slices.ContainsFunc(juries, func(j pitchJury) bool { return j.Number == e.Jury }) {
				refusal = "jury-has-turns"
				return nil
			}
		}
		startAt, _ := time.Parse(time.RFC3339, settings.StartAt)
		result := rebalancePitch(slots, juries, teamChallenge, startAt, settings.MinutesPerTeam)
		if !result.OK {
			refusal = result.Reason
			return nil
		}
		before, err := loadJuries(tx)
		if err != nil {
			return err
		}
		if err := replaceJuries(tx, juries); err != nil {
			return err
		}
		if err := savePitchSlots(tx, rows, slots, result.Slots); err != nil {
			return err
		}
		moved = result.Moved
		return writeAudit(tx, auditEntry{
			Admin: re.Auth.Id, Action: "rebalance", TargetType: "pitch_jury", TargetID: "*",
			Reason: body.Reason, Before: before, After: map[string]any{"juries": juries, "moved": moved},
		})
	})
	if refusal != "" {
		return refuse(re, refusal)
	}
	if err != nil {
		return re.InternalServerError("Could not rebalance", err)
	}
	notifyPitchQueueChange(re.App, before)
	if moved == nil {
		moved = []string{}
	}
	return re.JSON(http.StatusOK, map[string]any{"moved": moved})
}

// overrideExtraTurn is a staff change to a second turn: the same actions as
// on a drawn turn, within its own queue, plus taking it away. No move across
// queues: remove it and add it where it should go.
func overrideExtraTurn(tx core.App, admin, action, team string, jury int, reason string, expect *seen) error {
	extra := loadPitchExtra(tx)
	k := extraIndex(extra, team, jury)
	if k < 0 {
		return errNotFound
	}
	before := extra[k]
	if expect != nil && action != "remove" && pitchSlotChanged(*expect, before.slot()) {
		return errChanged
	}
	// Positions 1..n among the jury's second turns, in this order.
	renumber := func(order []int) {
		for n, i := range order {
			extra[i].Position = n + 1
		}
	}
	others := func() []int {
		var idx []int
		for i, e := range extra {
			if e.Jury == jury && i != k {
				idx = append(idx, i)
			}
		}
		sort.SliceStable(idx, func(a, b int) bool { return extra[idx[a]].Position < extra[idx[b]].Position })
		return idx
	}
	auditAction := action
	switch action {
	case "start":
		extra[k].Status = pitchDone
		if extra[k].StartedAt.IsZero() {
			extra[k].StartedAt = time.Now()
		}
	case "force_on":
		extra[k].Manual = manualOn
	case "force_off":
		extra[k].Manual = manualOff
	case "auto":
		extra[k].Manual = manualAuto
	case "skip":
		extra[k].Status = pitchSkipped
	case "requeue":
		extra[k].Status, extra[k].StartedAt = pitchPending, time.Time{}
		renumber(append(others(), k))
	case "remove":
		renumber(others())
		extra = slices.Delete(extra, k, k+1)
		auditAction = "remove_turn"
	default:
		return errNotFound
	}
	if err := savePitchExtra(tx, extra); err != nil {
		return err
	}
	label := team
	if t, err := tx.FindRecordById("teams", team); err == nil {
		label = teamName(t)
	}
	var after any
	if action != "remove" {
		after = extra[k]
	}
	return writeAudit(tx, auditEntry{
		Admin: admin, Action: auditAction, TargetType: "pitch_slot", TargetID: team,
		TargetLabel: label, Reason: reason, Before: before, After: after,
	})
}

// pitchTurnRoute gives a team a second turn, at the end of a jury's queue: a
// side challenge's round, or moved up by the AED jury. Only with the side
// rounds on and the order out. Too close to another of the team's turns is
// refused ("clash") unless staff insist (`force`), saying why.
func pitchTurnRoute(re *core.RequestEvent) error {
	var body struct {
		Team   string `json:"team"`
		Jury   int    `json:"jury"`
		Kind   string `json:"kind"`
		Reason string `json:"reason"`
		Force  bool   `json:"force"`
	}
	if err := re.BindBody(&body); err != nil {
		return re.BadRequestError("Invalid body", err)
	}
	if !pitchRoundsEnabled() {
		return refuse(re, "rounds-off")
	}
	if reasonOf(body.Reason) == "" {
		return refuse(re, "reason-required")
	}
	if body.Kind != extraSide && body.Kind != extraPromoted {
		return re.BadRequestError("Invalid kind", nil)
	}
	refusal := ""
	var before map[int][]pitchSlot
	err := re.App.RunInTransaction(func(tx core.App) error {
		settings := loadPitchSettings(tx)
		if !settings.Published {
			refusal = "not-published"
			return nil
		}
		juries, err := loadJuries(tx)
		if err != nil {
			return err
		}
		if !slices.ContainsFunc(juries, func(j pitchJury) bool { return j.Number == body.Jury }) {
			refusal = "no-jury"
			return nil
		}
		team, err := tx.FindRecordById("teams", body.Team)
		if err != nil {
			refusal = "not-found"
			return nil
		}
		_, slots, err := loadPitchSlots(tx)
		if err != nil {
			return err
		}
		extra := loadPitchExtra(tx)
		before = pitchQueues(slots, extra)
		queue := before[body.Jury]
		if _, ok := findPitchSlot(queue, body.Team); ok {
			refusal = "already-in-queue"
			return nil
		}
		now := time.Now()
		planned := nextExtraAt(queue, now, settings.MinutesPerTeam, pitchTravelMinutes)
		times := append(pitchTurnTimes(slots, extra, body.Team, now, settings.MinutesPerTeam),
			pitchTurnTime{Jury: body.Jury, At: planned, Pending: true})
		if !body.Force && pitchTurnsClash(times, settings.MinutesPerTeam, pitchTravelMinutes) {
			refusal = "clash"
			return nil
		}
		position := 1
		for _, e := range extra {
			if e.Jury == body.Jury {
				position++
			}
		}
		turn := pitchExtraSlot{
			Kind: body.Kind, Team: body.Team, Jury: body.Jury, Position: position,
			ScheduledAt: planned, Status: pitchPending, Manual: manualAuto, Reason: body.Reason,
		}
		if err := savePitchExtra(tx, append(extra, turn)); err != nil {
			return err
		}
		return writeAudit(tx, auditEntry{
			Admin: re.Auth.Id, Action: "turn_" + body.Kind, TargetType: "pitch_slot", TargetID: body.Team,
			TargetLabel: teamName(team), Reason: body.Reason, After: map[string]any{"turn": turn, "forced": body.Force},
		})
	})
	if refusal != "" {
		return refuse(re, refusal)
	}
	if err != nil {
		return re.InternalServerError("Could not add the turn", err)
	}
	notifyPitchExtraTurn(re.App, body.Team, body.Jury)
	notifyPitchQueueChange(re.App, before)
	return re.JSON(http.StatusOK, map[string]bool{"ok": true})
}

var sideIDPattern = regexp.MustCompile(`^[a-z0-9_-]{1,32}$`)

// pitchSidesRoute replaces the side challenges teams may opt for, and the jury
// of each one's round. Answers already given keep their id; one that no longer
// exists simply groups with no side challenge in the next draw.
func pitchSidesRoute(re *core.RequestEvent) error {
	var body struct {
		Sides  []sideChallenge `json:"sides"`
		Reason string          `json:"reason"`
	}
	if err := re.BindBody(&body); err != nil {
		return re.BadRequestError("Invalid body", err)
	}
	if !pitchRoundsEnabled() {
		return refuse(re, "rounds-off")
	}
	if reasonOf(body.Reason) == "" {
		return refuse(re, "reason-required")
	}
	seenIDs := map[string]bool{}
	sides := make([]sideChallenge, 0, len(body.Sides))
	for _, s := range body.Sides {
		s.ID, s.Name = strings.TrimSpace(s.ID), truncate(strings.TrimSpace(s.Name), 64)
		if !sideIDPattern.MatchString(s.ID) || seenIDs[s.ID] || s.Name == "" || s.Jury < 1 {
			return refuse(re, "bad-sides")
		}
		seenIDs[s.ID] = true
		sides = append(sides, s)
	}
	err := re.App.RunInTransaction(func(tx core.App) error {
		before := loadSideChallenges(tx)
		if err := saveSetting(tx, "side_challenges", sides); err != nil {
			return err
		}
		return writeAudit(tx, auditEntry{
			Admin: re.Auth.Id, Action: "save_sides", TargetType: "pitch_jury", TargetID: "*",
			Reason: body.Reason, Before: before, After: sides,
		})
	})
	if err != nil {
		return re.InternalServerError("Could not save the side challenges", err)
	}
	return re.JSON(http.StatusOK, map[string]bool{"ok": true})
}

func pitchScan(re *core.RequestEvent) error {
	var body struct {
		Jury int `json:"jury"`
	}
	if err := re.BindBody(&body); err != nil {
		return re.BadRequestError("Invalid body", err)
	}
	uid := verifiedUser(re.App, re.Request.PathValue("token"))
	if uid == "" {
		return re.JSON(http.StatusOK, map[string]string{"outcome": "invalid", "who": "", "teamName": ""})
	}
	applyPitchAutoAdvance(re.App, time.Now())

	reply := map[string]any{"who": attendeeName(re.App, uid), "teamName": ""}
	var before map[int][]pitchSlot
	err := re.App.RunInTransaction(func(tx core.App) error {
		rows, slots, err := loadPitchSlots(tx)
		if err != nil {
			return err
		}
		before = loadPitchQueues(tx, slots)
		team := teamOf(tx, uid)
		teamID := ""
		if team != nil {
			teamID = team.Id
			reply["teamName"] = teamName(team)
		}
		// The team's turn in this room if it has one there — its draw or a
		// second turn — else its own jury's, to point at the right room.
		extra := loadPitchExtra(tx)
		queue := slots
		second := -1
		if here := pitchJuryQueue(slots, extra, body.Jury); teamID != "" {
			if _, ok := findPitchSlot(here, teamID); ok {
				queue = here
				second = extraIndex(extra, teamID, body.Jury)
			}
		}
		outcome := decidePitchScan(pitchScanInput{
			Published: loadPitchSettings(tx).Published, Slots: queue, Team: teamID,
			Jury: body.Jury, Scanned: presented(tx, uid),
		})
		reply["outcome"] = outcome
		mine, _ := findPitchSlot(slots, teamID)
		switch outcome {
		case "wrong-jury":
			reply["jury"] = mine.Jury
		case "not-yet":
			reply["ahead"] = pitchAhead(queue, teamID)
		case "recorded", "joined":
			if second >= 0 {
				if outcome == "recorded" {
					extra[second].Status, extra[second].StartedAt = pitchDone, time.Now()
				}
				extra[second].Confirmed = true
				if extra[second].DoneBy == "" {
					extra[second].DoneBy = re.Auth.Id
				}
				if err := savePitchExtra(tx, extra); err != nil {
					return err
				}
				if existing, _ := findMissionScan(tx, uid, missionPresentations); existing == nil {
					return saveMissionScan(tx, uid, missionPresentations, re.Auth.Id)
				}
				return nil
			}
			row := rows[teamID]
			if outcome == "recorded" {
				row.Set("status", pitchDone)
				row.Set("started_at", types.NowDateTime())
			}
			// A member scanned: the turn is confirmed, whoever started it.
			if row.GetString("done_by") == "" {
				row.Set("done_by", re.Auth.Id)
			}
			if err := tx.Save(row); err != nil {
				return err
			}
			// Who presented, and their mission 10. Already there (scanned at the
			// mission's own scanner) is fine.
			if existing, _ := findMissionScan(tx, uid, missionPresentations); existing == nil {
				return saveMissionScan(tx, uid, missionPresentations, re.Auth.Id)
			}
		}
		return nil
	})
	if err != nil {
		return re.InternalServerError("Could not record the scan", err)
	}
	if reply["outcome"] == "recorded" {
		notifyPitchQueueChange(re.App, before)
	}
	return re.JSON(http.StatusOK, reply)
}

// pitchAutoRoute switches automatic advance on or off. It starts off.
func pitchAutoRoute(re *core.RequestEvent) error {
	var body struct {
		On     bool   `json:"on"`
		Reason string `json:"reason"`
	}
	if err := re.BindBody(&body); err != nil {
		return re.BadRequestError("Invalid body", err)
	}
	if reasonOf(body.Reason) == "" {
		return refuse(re, "reason-required")
	}
	err := re.App.RunInTransaction(func(tx core.App) error {
		settings := loadPitchSettings(tx)
		before := settings.AutoAdvance
		settings.AutoAdvance = body.On
		if err := saveSetting(tx, "pitch", settings); err != nil {
			return err
		}
		action := "auto_advance_off"
		if body.On {
			action = "auto_advance_on"
		}
		return writeAudit(tx, auditEntry{
			Admin: re.Auth.Id, Action: action, TargetType: "pitch_slot", TargetID: "*",
			Reason: body.Reason, Before: before, After: body.On,
		})
	})
	if err != nil {
		return re.InternalServerError("Could not save", err)
	}
	return re.JSON(http.StatusOK, map[string]bool{"ok": true})
}

func pitchOverrideRoute(re *core.RequestEvent) error {
	var body struct {
		Action   string `json:"action"`
		Team     string `json:"team"`
		Jury     int    `json:"jury"`
		Position int    `json:"position"`
		Reason   string `json:"reason"`
		// What the panel showed; without it the change applies as it always did.
		Expect *seen `json:"expect"`
		// The draft the panel showed, before the order is published.
		Draft *int `json:"draft"`
		// Which of the team's turns: the jury whose queue it is in. Another
		// jury than the drawn one's is a second turn.
		Queue *int `json:"queue"`
	}
	if err := re.BindBody(&body); err != nil {
		return re.BadRequestError("Invalid body", err)
	}
	if reasonOf(body.Reason) == "" {
		return refuse(re, "reason-required")
	}
	settings := loadPitchSettings(re.App)
	startAt, _ := time.Parse(time.RFC3339, settings.StartAt)
	refusal := ""
	var before map[int][]pitchSlot

	err := re.App.RunInTransaction(func(tx core.App) error {
		rows, slots, err := loadPitchSlots(tx)
		if err != nil {
			return err
		}
		before = loadPitchQueues(tx, slots)
		current := loadPitchSettings(tx)
		if !current.Published && draftChanged(body.Draft, current) {
			return errChanged
		}
		if body.Action == "add" {
			// A team left out of the draw, put in by hand at the end of a jury
			// before the order is out (docs/PLAN_DIA_D_V2.md §3.1).
			switch {
			case current.Published:
				refusal = "published"
				return nil
			case slices.ContainsFunc(slots, func(s pitchSlot) bool { return s.Team == body.Team }):
				refusal = "already-scheduled"
				return nil
			}
			team, err := tx.FindRecordById("teams", body.Team)
			if err != nil {
				return errNotFound
			}
			juries, err := loadJuries(tx)
			if err != nil {
				return err
			}
			if !slices.ContainsFunc(juries, func(j pitchJury) bool { return j.Number == body.Jury }) {
				refusal = "no-jury"
				return nil
			}
			added := appendPitchSlot(slots, body.Team, body.Jury, current.MinutesPerTeam, startAt)
			s := added[len(added)-1]
			collection, err := tx.FindCollectionByNameOrId("pitch_slots")
			if err != nil {
				return err
			}
			row := core.NewRecord(collection)
			row.Set("team", s.Team)
			row.Set("jury", s.Jury)
			row.Set("position", s.Position)
			row.Set("scheduled_at", s.ScheduledAt)
			row.Set("status", s.Status)
			row.Set("manual", s.Manual)
			if err := tx.Save(row); err != nil {
				return err
			}
			// Off the left-out list: it has a turn now.
			current.Excluded = slices.DeleteFunc(current.Excluded, func(e pitchExclusion) bool { return e.Team == body.Team })
			if err := saveSetting(tx, "pitch", current); err != nil {
				return err
			}
			return writeAudit(tx, auditEntry{
				Admin: re.Auth.Id, Action: "add", TargetType: "pitch_slot", TargetID: body.Team,
				TargetLabel: teamName(team), Reason: body.Reason, After: s,
			})
		}
		i := slices.IndexFunc(slots, func(s pitchSlot) bool { return s.Team == body.Team })
		if body.Queue != nil && (i < 0 || slots[i].Jury != *body.Queue) {
			return overrideExtraTurn(tx, re.Auth.Id, body.Action, body.Team, *body.Queue, body.Reason, body.Expect)
		}
		if i < 0 || body.Action == "remove" {
			return errNotFound
		}
		if body.Expect != nil && pitchSlotChanged(*body.Expect, slots[i]) {
			return errChanged
		}
		after := slices.Clone(slots)
		s := &after[i]
		switch body.Action {
		case "start":
			// "Comença presentació": the turn stops holding the queue. It stays
			// unconfirmed until a member's QR is scanned.
			s.Status = pitchDone
			if s.StartedAt.IsZero() {
				s.StartedAt = time.Now()
			}
		case "force_on":
			s.Manual = manualOn
		case "force_off":
			s.Manual = manualOff
		case "auto":
			s.Manual = manualAuto
		case "skip":
			s.Status = pitchSkipped
		case "requeue":
			// Back at the end of its jury: the teams already waiting keep their place.
			s.Status, s.StartedAt = pitchPending, time.Time{}
			after = movePitchSlot(after, body.Team, s.Jury, math.MaxInt32, settings.MinutesPerTeam, startAt)
		case "move":
			juries, err := loadJuries(tx)
			if err != nil {
				return err
			}
			if !slices.ContainsFunc(juries, func(j pitchJury) bool { return j.Number == body.Jury }) {
				refusal = "no-jury"
				return nil
			}
			after = movePitchSlot(after, body.Team, body.Jury, body.Position, settings.MinutesPerTeam, startAt)
		default:
			return errNotFound
		}
		if err := savePitchSlots(tx, rows, slots, after); err != nil {
			return err
		}
		label := body.Team
		if team, err := tx.FindRecordById("teams", body.Team); err == nil {
			label = teamName(team)
		}
		return writeAudit(tx, auditEntry{
			Admin: re.Auth.Id, Action: body.Action, TargetType: "pitch_slot", TargetID: body.Team,
			TargetLabel: label, Reason: body.Reason, Before: slots[i],
			After: after[slices.IndexFunc(after, func(p pitchSlot) bool { return p.Team == body.Team })],
		})
	})
	switch {
	case refusal != "":
		return refuse(re, refusal)
	case errors.Is(err, errNotFound):
		return refuse(re, "not-found")
	case errors.Is(err, errChanged):
		return refuse(re, "changed")
	case err != nil:
		return re.InternalServerError("Could not apply the change", err)
	}
	notifyPitchQueueChange(re.App, before)
	return re.JSON(http.StatusOK, map[string]bool{"ok": true})
}
