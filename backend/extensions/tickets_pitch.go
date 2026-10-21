package extensions

import (
	"errors"
	"math"
	"net/http"
	"slices"
	"sort"
	"time"

	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/types"
)

// The final presentations: staff set juries and draw an order, teams see their
// own turn (numbers only, never another team's name), and each jury's scanner
// takes the presenter whose turn it is.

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
		Presenter:   r.GetString("presenter"),
		Status:      r.GetString("status"),
		Manual:      manual,
		StartedAt:   r.GetDateTime("started_at").Time(),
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
		row.Set("presenter", s.Presenter)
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

func pitchView(app core.App, uid string) (map[string]any, error) {
	now := time.Now()
	settings := loadPitchSettings(app)
	view := map[string]any{
		"published":       settings.Published,
		"turn":            nil,
		"presenterChoice": nil,
		"serverNow":       iso(now),
	}
	team := teamOf(app, uid)
	if team == nil {
		return view, nil
	}
	members := teamMembers(team)

	_, slots, err := loadPitchSlots(app)
	if err != nil {
		return nil, err
	}
	var mine *pitchSlot
	for i := range slots {
		if slots[i].Team == team.Id {
			mine = &slots[i]
		}
	}

	chosen := any(nil)
	if pick, _ := app.FindFirstRecordByData("pitch_presenters", "team", team.Id); pick != nil {
		chosen = pick.GetString("presenter")
	} else if mine != nil {
		chosen = mine.Presenter
	}
	people := make([]map[string]string, 0, len(members))
	for _, m := range members {
		people = append(people, map[string]string{"uid": m, "name": attendeeName(app, m)})
	}
	view["presenterChoice"] = map[string]any{
		"deadline":  iso(pitchPresenterDeadline),
		"canChange": now.Before(pitchPresenterDeadline),
		"members":   people,
		"chosen":    chosen,
	}

	if !settings.Published || mine == nil {
		return view, nil
	}
	juries, err := loadJuries(app)
	if err != nil {
		return nil, err
	}
	jury := pitchJury{Number: mine.Jury}
	for _, j := range juries {
		if j.Number == mine.Jury {
			jury = j
		}
	}
	estimate := pitchEstimate(slots, team.Id, now, settings.MinutesPerTeam)
	active := decidePitchScan(pitchScanInput{
		Published: true, Slots: slots, Team: team.Id, Members: members, UID: mine.Presenter, Jury: mine.Jury,
	}) == "recorded"
	view["turn"] = map[string]any{
		"jury":        mine.Jury,
		"juryLabel":   jury.Label,
		"room":        jury.Room,
		"position":    mine.Position,
		"ahead":       pitchAhead(slots, team.Id),
		"scheduledAt": iso(mine.ScheduledAt),
		"estimatedAt": isoOrNil(estimate),
		"onTime":      pitchOnTime(*mine, estimate, pitchOnTimeTolerance),
		"status":      mine.Status,
		"active":      active,
		"presenter": map[string]any{
			"uid":  mine.Presenter,
			"name": attendeeName(app, mine.Presenter),
			"isMe": mine.Presenter == uid,
		},
	}
	return view, nil
}

func pitchMe(re *core.RequestEvent) error {
	view, err := pitchView(re.App, re.Auth.Id)
	if err != nil {
		return re.InternalServerError("Could not load the presentation", err)
	}
	return re.JSON(http.StatusOK, view)
}

func pitchChoosePresenter(re *core.RequestEvent) error {
	var body struct {
		UID string `json:"uid"`
	}
	if err := re.BindBody(&body); err != nil {
		return re.BadRequestError("Invalid body", err)
	}
	uid := re.Auth.Id
	team := teamOf(re.App, uid)
	if team == nil {
		return refuse(re, "no-team")
	}
	if !time.Now().Before(pitchPresenterDeadline) {
		return refuse(re, "deadline-passed")
	}
	if !slices.Contains(teamMembers(team), body.UID) {
		return refuse(re, "not-a-member")
	}
	// Only a request that would write counts towards the cooldown.
	if tooSoon(uid) {
		return re.JSON(http.StatusTooManyRequests, map[string]string{"code": "too-fast"})
	}

	err := re.App.RunInTransaction(func(tx core.App) error {
		row, _ := tx.FindFirstRecordByData("pitch_presenters", "team", team.Id)
		before := ""
		if row == nil {
			collection, err := tx.FindCollectionByNameOrId("pitch_presenters")
			if err != nil {
				return err
			}
			row = core.NewRecord(collection)
			row.Set("team", team.Id)
		} else {
			before = row.GetString("presenter")
		}
		row.Set("presenter", body.UID)
		row.Set("chosen_by", uid)
		if err := tx.Save(row); err != nil {
			return err
		}
		// A turn still to come follows the team's pick.
		if slot, _ := tx.FindFirstRecordByData("pitch_slots", "team", team.Id); slot != nil &&
			slot.GetString("status") == pitchPending {
			slot.Set("presenter", body.UID)
			if err := tx.Save(slot); err != nil {
				return err
			}
		}
		return writeAudit(tx, auditEntry{
			User: uid, Action: "choose_presenter", TargetType: "pitch_presenter", TargetID: team.Id,
			TargetLabel: teamName(team), Reason: "chosen by the team",
			Before: before, After: body.UID,
		})
	})
	if err != nil {
		return re.InternalServerError("Could not save the presenter", err)
	}
	return pitchMe(re)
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

	rows := make([]map[string]any, 0, len(slots))
	for _, s := range slots {
		team := teams[s.Team]
		name, challenge, members := s.Team, "", []map[string]string{}
		if team != nil {
			name, challenge = teamName(team), challengeName[team.GetString("challenge")]
			for _, m := range teamMembers(team) {
				members = append(members, map[string]string{"uid": m, "name": attendeeName(app, m)})
			}
		}
		rows = append(rows, map[string]any{
			"team":        s.Team,
			"teamName":    name,
			"challenge":   challenge,
			"jury":        s.Jury,
			"position":    s.Position,
			"scheduledAt": iso(s.ScheduledAt),
			"estimatedAt": isoOrNil(pitchEstimate(slots, s.Team, now, settings.MinutesPerTeam)),
			"presenter":   map[string]string{"uid": s.Presenter, "name": attendeeName(app, s.Presenter)},
			"members":     members,
			"status":      s.Status,
			"manual":      s.Manual,
			"startedAt":   isoOrNil(s.StartedAt),
		})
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
	return map[string]any{
		"published":      settings.Published,
		"juries":         juryList,
		"challenges":     challenges,
		"minutesPerTeam": settings.MinutesPerTeam,
		"rows":           rows,
		"excluded":       excluded,
	}, nil
}

func pitchScheduleRoute(re *core.RequestEvent) error {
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

func pitchGenerate(re *core.RequestEvent) error {
	var body struct {
		StartAt        string `json:"startAt"`
		MinutesPerTeam int    `json:"minutesPerTeam"`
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
	juries, err := loadJuries(re.App)
	if err != nil {
		return re.InternalServerError("Could not load the juries", err)
	}

	teamRows, err := re.App.FindAllRecords("teams")
	if err != nil {
		return re.InternalServerError("Could not load the teams", err)
	}
	teams := make([]pitchTeam, 0, len(teamRows))
	for _, t := range teamRows {
		members := []pitchMember{}
		for _, m := range teamMembers(t) {
			members = append(members, pitchMember{UID: m, CheckedIn: checkedIn(re.App, m)})
		}
		teams = append(teams, pitchTeam{ID: t.Id, Challenge: t.GetString("challenge"), Members: members})
	}
	picks := map[string]string{}
	if rows, err := re.App.FindAllRecords("pitch_presenters"); err == nil {
		for _, r := range rows {
			picks[r.GetString("team")] = r.GetString("presenter")
		}
	}

	slots, excluded := generatePitchSchedule(teams, juries, picks, startAt, body.MinutesPerTeam, cryptoIntN)

	err = re.App.RunInTransaction(func(tx core.App) error {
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
			row.Set("presenter", s.Presenter)
			row.Set("status", s.Status)
			row.Set("manual", s.Manual)
			if err := tx.Save(row); err != nil {
				return err
			}
		}
		settings.StartAt = iso(startAt)
		settings.MinutesPerTeam = body.MinutesPerTeam
		settings.Excluded = excluded
		if err := saveSetting(tx, "pitch", settings); err != nil {
			return err
		}
		return writeAudit(tx, auditEntry{
			Admin: re.Auth.Id, Action: "generate", TargetType: "pitch_slot", TargetID: "*",
			Reason: "order drawn", After: map[string]any{"startAt": settings.StartAt, "minutesPerTeam": body.MinutesPerTeam, "teams": len(slots)},
		})
	})
	if err != nil {
		return re.InternalServerError("Could not draw the order", err)
	}
	return pitchScheduleRoute(re)
}

// pitchPublish makes the order visible to the teams, and — only with
// TICKETS_NOTIFY_ENABLED — tells each of them their jury and time by email.
func pitchPublish(re *core.RequestEvent) error {
	_, slots, err := loadPitchSlots(re.App)
	if err != nil {
		return re.InternalServerError("Could not load the schedule", err)
	}
	if len(slots) == 0 {
		return refuse(re, "empty")
	}
	err = re.App.RunInTransaction(func(tx core.App) error {
		settings := loadPitchSettings(tx)
		settings.Published = true
		if err := saveSetting(tx, "pitch", settings); err != nil {
			return err
		}
		return writeAudit(tx, auditEntry{
			Admin: re.Auth.Id, Action: "publish", TargetType: "pitch_slot", TargetID: "*", Reason: "order published",
		})
	})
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
	var before []pitchSlot
	refusal := ""
	err := re.App.RunInTransaction(func(tx core.App) error {
		rows, slots, err := loadPitchSlots(tx)
		if err != nil {
			return err
		}
		before = slots
		teamChallenge := map[string]string{}
		for team := range rows {
			if t, err := tx.FindRecordById("teams", team); err == nil {
				teamChallenge[team] = t.GetString("challenge")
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

	reply := map[string]any{"who": attendeeName(re.App, uid), "teamName": ""}
	var before []pitchSlot
	err := re.App.RunInTransaction(func(tx core.App) error {
		rows, slots, err := loadPitchSlots(tx)
		if err != nil {
			return err
		}
		before = slots
		team := teamOf(tx, uid)
		teamID, members := "", []string{}
		if team != nil {
			teamID, members = team.Id, teamMembers(team)
			reply["teamName"] = teamName(team)
		}
		outcome := decidePitchScan(pitchScanInput{
			Published: loadPitchSettings(tx).Published, Slots: slots, Team: teamID,
			Members: members, UID: uid, Jury: body.Jury,
		})
		reply["outcome"] = outcome
		mine, _ := findPitchSlot(slots, teamID)
		switch outcome {
		case "wrong-jury":
			reply["jury"] = mine.Jury
		case "not-yet":
			reply["ahead"] = pitchAhead(slots, teamID)
		case "not-presenter":
			reply["presenter"] = attendeeName(tx, mine.Presenter)
		case "recorded":
			row := rows[teamID]
			row.Set("status", pitchDone)
			row.Set("started_at", types.NowDateTime())
			row.Set("done_by", re.Auth.Id)
			return tx.Save(row)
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

func pitchOverrideRoute(re *core.RequestEvent) error {
	var body struct {
		Action   string `json:"action"`
		Team     string `json:"team"`
		Jury     int    `json:"jury"`
		Position int    `json:"position"`
		UID      string `json:"uid"`
		Reason   string `json:"reason"`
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
	var before []pitchSlot

	err := re.App.RunInTransaction(func(tx core.App) error {
		rows, slots, err := loadPitchSlots(tx)
		if err != nil {
			return err
		}
		before = slots
		i := slices.IndexFunc(slots, func(s pitchSlot) bool { return s.Team == body.Team })
		if i < 0 {
			return errNotFound
		}
		after := slices.Clone(slots)
		s := &after[i]
		switch body.Action {
		case "mark_done":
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
		case "change_presenter":
			team, err := tx.FindRecordById("teams", body.Team)
			if err != nil || !slices.Contains(teamMembers(team), body.UID) {
				refusal = "not-a-member"
				return nil
			}
			s.Presenter = body.UID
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
	case err != nil:
		return re.InternalServerError("Could not apply the change", err)
	}
	notifyPitchQueueChange(re.App, before)
	return re.JSON(http.StatusOK, map[string]bool{"ok": true})
}
