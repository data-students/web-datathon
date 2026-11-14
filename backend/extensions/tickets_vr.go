package extensions

import (
	"errors"
	"net/http"
	"sort"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/types"
)

// VR turns: participants ask for one, staff run the slots, and the VR door —
// the Data Missions scanner on the `vr` mission — checks it (vrDoorRefusal).

func slotFromRecord(r *core.Record) vrSlot {
	manual := r.GetString("manual")
	if manual == "" {
		manual = manualAuto
	}
	return vrSlot{
		ID:       r.Id,
		StartsAt: r.GetDateTime("starts_at").Time(),
		EndsAt:   r.GetDateTime("ends_at").Time(),
		Capacity: r.GetInt("capacity"),
		Manual:   manual,
	}
}

func ticketFromRecord(r *core.Record) vrTicket {
	manual := r.GetString("manual")
	if manual == "" {
		manual = manualAuto
	}
	return vrTicket{
		UID:    r.GetString("uid"),
		Slot:   r.GetString("slot"),
		Seat:   r.GetInt("seat"),
		Status: r.GetString("status"),
		Manual: manual,
	}
}

func loadVrSlots(app core.App) ([]vrSlot, error) {
	rows, err := app.FindAllRecords("vr_slots")
	if err != nil {
		return nil, err
	}
	slots := make([]vrSlot, 0, len(rows))
	for _, r := range rows {
		slots = append(slots, slotFromRecord(r))
	}
	sort.Slice(slots, func(i, j int) bool { return slots[i].StartsAt.Before(slots[j].StartsAt) })
	return slots, nil
}

func loadVrTickets(app core.App) ([]*core.Record, []vrTicket, error) {
	rows, err := app.FindAllRecords("vr_tickets")
	if err != nil {
		return nil, nil, err
	}
	tickets := make([]vrTicket, 0, len(rows))
	for _, r := range rows {
		tickets = append(tickets, ticketFromRecord(r))
	}
	return rows, tickets, nil
}

// madrid is Barcelona's clock, for the labels in the log. Without a zone
// database it falls back to CET, which is right for the whole event.
var madrid = func() *time.Location {
	if loc, err := time.LoadLocation("Europe/Madrid"); err == nil {
		return loc
	}
	return time.FixedZone("CET", 3600)
}()

func clock(t time.Time) string { return t.In(madrid).Format("15:04") }

/* ------------------------------------------------------------------ */
/*  Participant                                                        */
/* ------------------------------------------------------------------ */

func vrView(app core.App, uid string) (map[string]any, error) {
	now := time.Now()
	view := map[string]any{
		"queueOpen": loadVrSettings(app).QueueOpen,
		"ticket":    nil,
		"serverNow": iso(now),
	}
	row, err := app.FindFirstRecordByData("vr_tickets", "uid", uid)
	if err != nil || row == nil {
		return view, nil
	}
	slotRow, err := app.FindRecordById("vr_slots", row.GetString("slot"))
	if err != nil {
		return nil, err
	}
	slot, ticket := slotFromRecord(slotRow), ticketFromRecord(row)
	from, until := vrScanWindow(slot)
	view["ticket"] = map[string]any{
		"slot":   slotJSON(slot),
		"seat":   ticket.Seat,
		"status": vrEffectiveStatus(ticket, slot, now),
		"window": map[string]string{"from": iso(from), "until": iso(until)},
	}
	return view, nil
}

func slotJSON(s vrSlot) map[string]any {
	return map[string]any{
		"id":       s.ID,
		"startsAt": iso(s.StartsAt),
		"endsAt":   iso(s.EndsAt),
		"capacity": s.Capacity,
		"manual":   s.Manual,
	}
}

func vrMe(re *core.RequestEvent) error {
	view, err := vrView(re.App, re.Auth.Id)
	if err != nil {
		return re.InternalServerError("Could not load the turn", err)
	}
	return re.JSON(http.StatusOK, view)
}

var errSlotTaken = errors.New("slot taken")

// vrRequest gives the participant their one VR turn: the first future slot with
// room, on its first free seat, decided inside a transaction. Two people asking
// at the same moment are serialised by the database; if one still finds the
// seat it chose gone — the unique index refused it — it tries again.
func vrRequest(re *core.RequestEvent) error {
	uid := re.Auth.Id
	if re.Auth.GetString("status") != StatusVerified {
		return re.ForbiddenError("Only verified participants can ask for a turn", nil)
	}

	answer := func(outcome string) error {
		if outcome == "assigned" || outcome == "existing" {
			view, err := vrView(re.App, uid)
			if err != nil {
				return re.InternalServerError("Could not load the turn", err)
			}
			return re.JSON(http.StatusOK, map[string]any{"outcome": outcome, "view": view})
		}
		return re.JSON(http.StatusOK, map[string]string{"outcome": outcome})
	}

	// Asking twice is not a second request: whatever the queue or the mission
	// say now, an existing turn comes back.
	if row, _ := re.App.FindFirstRecordByData("vr_tickets", "uid", uid); row != nil {
		return answer("existing")
	}
	if tooSoon(uid) {
		return re.JSON(http.StatusTooManyRequests, map[string]string{"code": "too-fast"})
	}
	if !loadVrSettings(re.App).QueueOpen {
		return answer("closed")
	}

	// The `vr` mission must not be done yet, by the same rules the scan uses.
	// Refused, the answer keeps the contract's name, "locked".
	states, _, err := loadMissionStates(re.App)
	if err != nil {
		return re.InternalServerError("Could not load the programme", err)
	}
	p, err := missionProgress(re.App, uid)
	if err != nil {
		return re.InternalServerError("Could not load progress", err)
	}
	allowed := false
	for _, m := range states {
		if m.ID == "vr" {
			allowed = vrCanRequest(missionStatus(m, p.Done, time.Now()))
		}
	}
	if !allowed {
		return answer("locked")
	}

	for attempt := 0; attempt < 3; attempt++ {
		outcome := ""
		err := re.App.RunInTransaction(func(tx core.App) error {
			if row, _ := tx.FindFirstRecordByData("vr_tickets", "uid", uid); row != nil {
				outcome = "existing"
				return nil
			}
			slots, err := loadVrSlots(tx)
			if err != nil {
				return err
			}
			_, tickets, err := loadVrTickets(tx)
			if err != nil {
				return err
			}
			a := assignVrSeat(slots, tickets, uid, time.Now())
			if a.Kind != "assigned" {
				outcome = a.Kind
				return nil
			}
			collection, err := tx.FindCollectionByNameOrId("vr_tickets")
			if err != nil {
				return err
			}
			row := core.NewRecord(collection)
			row.Set("uid", uid)
			row.Set("slot", a.Slot.ID)
			row.Set("seat", a.Seat)
			row.Set("status", vrBooked)
			row.Set("manual", manualAuto)
			if err := tx.Save(row); err != nil {
				// Most likely the unique index: somebody else got this seat first.
				return errors.Join(errSlotTaken, err)
			}
			outcome = "assigned"
			return nil
		})
		if err == nil {
			return answer(outcome)
		}
		if !errors.Is(err, errSlotTaken) {
			return re.InternalServerError("Could not give a turn", err)
		}
	}
	// Three collisions in a row: a rush. Asking again in a moment will work.
	return re.JSON(http.StatusServiceUnavailable, map[string]string{"code": "busy"})
}

// vrOpen is the hour table a participant picks from: when, and how many seats
// are free. Never names.
func vrOpen(re *core.RequestEvent) error {
	slots, err := loadVrSlots(re.App)
	if err != nil {
		return re.InternalServerError("Could not load the slots", err)
	}
	_, tickets, err := loadVrTickets(re.App)
	if err != nil {
		return re.InternalServerError("Could not load the turns", err)
	}
	now := time.Now()
	out := []map[string]any{}
	for _, o := range vrOpenSlots(slots, tickets, now) {
		out = append(out, map[string]any{"slot": slotJSON(o.Slot), "free": o.Free})
	}
	return re.JSON(http.StatusOK, map[string]any{"slots": out, "serverNow": iso(now)})
}

// vrChoose gives the participant a turn in the slot they picked, or moves the
// one they have. Same guards as vrRequest; the seat is decided inside a
// transaction and the unique (slot, seat) index refuses a 17th, so two people
// picking the last seat at once get one seat and one retry.
func vrChoose(re *core.RequestEvent) error {
	uid := re.Auth.Id
	if re.Auth.GetString("status") != StatusVerified {
		return re.ForbiddenError("Only verified participants can ask for a turn", nil)
	}
	var body struct {
		Slot string `json:"slot"`
	}
	if err := re.BindBody(&body); err != nil || body.Slot == "" {
		return re.BadRequestError("Invalid body", err)
	}
	answer := func(outcome string) error {
		if outcome == "assigned" || outcome == "moved" || outcome == "same" {
			view, err := vrView(re.App, uid)
			if err != nil {
				return re.InternalServerError("Could not load the turn", err)
			}
			return re.JSON(http.StatusOK, map[string]any{"outcome": outcome, "view": view})
		}
		return re.JSON(http.StatusOK, map[string]string{"outcome": outcome})
	}
	if tooSoon(uid) {
		return re.JSON(http.StatusTooManyRequests, map[string]string{"code": "too-fast"})
	}
	// Closed means staff froze the table: no new turns and no moves.
	if !loadVrSettings(re.App).QueueOpen {
		return answer("closed")
	}
	if row, _ := re.App.FindFirstRecordByData("vr_tickets", "uid", uid); row == nil {
		states, _, err := loadMissionStates(re.App)
		if err != nil {
			return re.InternalServerError("Could not load the programme", err)
		}
		p, err := missionProgress(re.App, uid)
		if err != nil {
			return re.InternalServerError("Could not load progress", err)
		}
		for _, m := range states {
			if m.ID == "vr" && !vrCanRequest(missionStatus(m, p.Done, time.Now())) {
				return answer("locked")
			}
		}
	}

	for attempt := 0; attempt < 3; attempt++ {
		outcome := ""
		err := re.App.RunInTransaction(func(tx core.App) error {
			slots, err := loadVrSlots(tx)
			if err != nil {
				return err
			}
			rows, tickets, err := loadVrTickets(tx)
			if err != nil {
				return err
			}
			c := chooseVrSlot(slots, tickets, uid, body.Slot, time.Now())
			outcome = c.Kind
			var row *core.Record
			switch c.Kind {
			case "assigned":
				collection, err := tx.FindCollectionByNameOrId("vr_tickets")
				if err != nil {
					return err
				}
				row = core.NewRecord(collection)
				row.Set("uid", uid)
				row.Set("status", vrBooked)
				row.Set("manual", manualAuto)
			case "moved":
				for _, r := range rows {
					if r.GetString("uid") == uid {
						row = r
					}
				}
			default:
				return nil
			}
			// The same row moves: the old seat is freed by the very write that
			// takes the new one.
			row.Set("slot", c.Slot.ID)
			row.Set("seat", c.Seat)
			if err := tx.Save(row); err != nil {
				return errors.Join(errSlotTaken, err)
			}
			return nil
		})
		if err == nil {
			return answer(outcome)
		}
		if !errors.Is(err, errSlotTaken) {
			return re.InternalServerError("Could not give a turn", err)
		}
	}
	return re.JSON(http.StatusServiceUnavailable, map[string]string{"code": "busy"})
}

/* ------------------------------------------------------------------ */
/*  The VR door                                                        */
/* ------------------------------------------------------------------ */

// vrDoorRefusal is what the VR door says before the mission rules, for a VR
// visit only: "" lets the scan go on. With VR off it always says "", so
// the `vr` mission scans exactly as it did before tickets existed. Prizes never
// come through here.
func vrDoorRefusal(app core.App, uid string) string {
	if !vrEnabled() {
		return ""
	}
	row, _ := app.FindFirstRecordByData("vr_tickets", "uid", uid)
	if row == nil {
		return "no-ticket"
	}
	ticket := ticketFromRecord(row)
	var slot *vrSlot
	if s, err := app.FindRecordById("vr_slots", ticket.Slot); err == nil {
		v := slotFromRecord(s)
		slot = &v
	}
	if outcome := vrGate(&ticket, slot, time.Now()); outcome != "ok" {
		return outcome
	}
	return ""
}

// vrDoorCheckIn marks the turn used. The scan calls it in the same transaction
// that records the VR visit, so the two are saved together or not at all: a
// visit never ends up recorded on a ticket still reading "booked".
func vrDoorCheckIn(app core.App, uid, recorder string) error {
	if !vrEnabled() {
		return nil
	}
	row, _ := app.FindFirstRecordByData("vr_tickets", "uid", uid)
	if row == nil || row.GetString("status") == vrCheckedIn {
		return nil
	}
	row.Set("status", vrCheckedIn)
	row.Set("checked_in_at", types.NowDateTime())
	row.Set("checked_in_by", recorder)
	return app.Save(row)
}

// releaseVrTurn frees the VR seat of somebody who gave up their place, so the
// next person can book it. A turn already used, or already given up, stays as
// it is; with no VR turn there is nothing to do.
func releaseVrTurn(tx core.App, uid string) error {
	row, err := tx.FindFirstRecordByData("vr_tickets", "uid", uid)
	if err != nil || row.GetString("status") != vrBooked {
		return nil
	}
	before := row.GetString("status")
	row.Set("status", vrCancelled)
	if err := tx.Save(row); err != nil {
		return err
	}
	return writeAudit(tx, auditEntry{
		User: uid, Action: "withdrawn", TargetType: "vr_ticket", TargetID: uid,
		Before: map[string]any{"status": before}, After: map[string]any{"status": vrCancelled},
	})
}

/* ------------------------------------------------------------------ */
/*  Staff                                                              */
/* ------------------------------------------------------------------ */

func vrSlotsList(re *core.RequestEvent) error {
	slots, err := loadVrSlots(re.App)
	if err != nil {
		return re.InternalServerError("Could not load the slots", err)
	}
	_, tickets, err := loadVrTickets(re.App)
	if err != nil {
		return re.InternalServerError("Could not load the turns", err)
	}
	now := time.Now()
	out := make([]map[string]any, 0, len(slots))
	for _, s := range slots {
		mine := []map[string]any{}
		var inSlot []vrTicket
		for _, t := range tickets {
			if t.Slot == s.ID {
				inSlot = append(inSlot, t)
			}
		}
		sort.Slice(inSlot, func(i, j int) bool { return inSlot[i].Seat < inSlot[j].Seat })
		for _, t := range inSlot {
			mine = append(mine, map[string]any{
				"uid":    t.UID,
				"name":   attendeeName(re.App, t.UID),
				"seat":   t.Seat,
				"status": vrEffectiveStatus(t, s, now),
				"manual": t.Manual,
			})
		}
		out = append(out, map[string]any{"slot": slotJSON(s), "tickets": mine})
	}
	return re.JSON(http.StatusOK, out)
}

func vrQueueGet(re *core.RequestEvent) error {
	return re.JSON(http.StatusOK, map[string]bool{"open": loadVrSettings(re.App).QueueOpen})
}

func vrQueueSet(re *core.RequestEvent) error {
	var body struct {
		Open   bool   `json:"open"`
		Reason string `json:"reason"`
	}
	if err := re.BindBody(&body); err != nil {
		return re.BadRequestError("Invalid body", err)
	}
	err := re.App.RunInTransaction(func(tx core.App) error {
		before := loadVrSettings(tx)
		after := before
		after.QueueOpen = body.Open
		if err := saveSetting(tx, "vr", after); err != nil {
			return err
		}
		action := "queue_close"
		if body.Open {
			action = "queue_open"
		}
		return writeAudit(tx, auditEntry{
			Admin: re.Auth.Id, Action: action, TargetType: "vr_slot", TargetID: "*",
			Reason: body.Reason, Before: before, After: after,
		})
	})
	if err != nil {
		return re.InternalServerError("Could not change the queue", err)
	}
	return re.JSON(http.StatusOK, map[string]bool{"open": body.Open})
}

func vrGenerate(re *core.RequestEvent) error {
	var body struct {
		Start    string `json:"start"`
		End      string `json:"end"`
		Minutes  int    `json:"minutes"`
		Capacity int    `json:"capacity"`
	}
	if err := re.BindBody(&body); err != nil {
		return re.BadRequestError("Invalid body", err)
	}
	start, err1 := time.Parse(time.RFC3339, body.Start)
	end, err2 := time.Parse(time.RFC3339, body.End)
	if err1 != nil || err2 != nil || !end.After(start) || body.Minutes < 5 || body.Minutes > 120 ||
		body.Capacity < 1 || body.Capacity > vrSeats {
		return re.BadRequestError("Invalid slots", nil)
	}
	slots := generateVrSlots(start, end, body.Minutes, body.Capacity)

	err := re.App.RunInTransaction(func(tx core.App) error {
		// Redrawing is only safe while nobody holds a turn: a ticket points at
		// its slot, and moving the floor under it is what Shift is for.
		if rows, err := tx.FindAllRecords("vr_tickets"); err != nil {
			return err
		} else if len(rows) > 0 {
			return errTicketsExist
		}
		old, err := tx.FindAllRecords("vr_slots")
		if err != nil {
			return err
		}
		for _, r := range old {
			if err := tx.Delete(r); err != nil {
				return err
			}
		}
		collection, err := tx.FindCollectionByNameOrId("vr_slots")
		if err != nil {
			return err
		}
		for _, s := range slots {
			row := core.NewRecord(collection)
			row.Set("starts_at", s.StartsAt)
			row.Set("ends_at", s.EndsAt)
			row.Set("capacity", s.Capacity)
			row.Set("manual", manualAuto)
			if err := tx.Save(row); err != nil {
				return err
			}
		}
		return writeAudit(tx, auditEntry{
			Admin: re.Auth.Id, Action: "generate_slots", TargetType: "vr_slot", TargetID: "*",
			Reason: "slots drawn", After: body,
		})
	})
	if errors.Is(err, errTicketsExist) {
		return refuse(re, "tickets-exist")
	}
	if err != nil {
		return re.InternalServerError("Could not draw the slots", err)
	}
	return re.JSON(http.StatusOK, map[string]int{"slots": len(slots)})
}

var (
	errTicketsExist = errors.New("tickets exist")
	errNotFound     = errors.New("not found")
	errSlotFull     = errors.New("slot full")
	// Another staff member changed the target since the screen loaded it.
	errChanged = errors.New("changed meanwhile")
	// Choosing a challenge or signing up outside their hours, or without a team.
	errWindowClosed = errors.New("window closed")
	errNoTeam       = errors.New("no team")
)

func vrOverrideRoute(re *core.RequestEvent) error {
	var body struct {
		Action  string `json:"action"`
		UID     string `json:"uid"`
		Slot    string `json:"slot"`
		From    string `json:"from"`
		Minutes int    `json:"minutes"`
		Reason  string `json:"reason"`
		// What the panel showed; without it the change applies as it always did.
		Expect *seen `json:"expect"`
	}
	if err := re.BindBody(&body); err != nil {
		return re.BadRequestError("Invalid body", err)
	}
	admin := re.Auth.Id

	err := re.App.RunInTransaction(func(tx core.App) error {
		switch body.Action {
		case "shift_slots":
			from, err := time.Parse(time.RFC3339, body.From)
			if err != nil || body.Minutes == 0 {
				return errNotFound
			}
			rows, err := tx.FindRecordsByFilter("vr_slots", "starts_at >= {:from}", "starts_at", 0, 0,
				dbx.Params{"from": from.UTC().Format(types.DefaultDateLayout)})
			if err != nil {
				return err
			}
			// Later first when moving later, earlier first when moving earlier, so
			// no two slots ever share a start on the way (the index is unique).
			if body.Minutes > 0 {
				for i, j := 0, len(rows)-1; i < j; i, j = i+1, j-1 {
					rows[i], rows[j] = rows[j], rows[i]
				}
			}
			by := time.Duration(body.Minutes) * time.Minute
			for _, r := range rows {
				r.Set("starts_at", r.GetDateTime("starts_at").Time().Add(by))
				r.Set("ends_at", r.GetDateTime("ends_at").Time().Add(by))
				if err := tx.Save(r); err != nil {
					return err
				}
			}
			return writeAudit(tx, auditEntry{
				Admin: admin, Action: body.Action, TargetType: "vr_slot", TargetID: from.UTC().Format(time.RFC3339),
				TargetLabel: clock(from), Reason: body.Reason, After: map[string]int{"minutes": body.Minutes},
			})

		case "slot_on", "slot_off", "slot_auto":
			row, err := tx.FindRecordById("vr_slots", body.Slot)
			if err != nil {
				return errNotFound
			}
			if body.Expect != nil && vrSlotChanged(*body.Expect, slotFromRecord(row)) {
				return errChanged
			}
			before := row.GetString("manual")
			after := map[string]string{"slot_on": manualOn, "slot_off": manualOff, "slot_auto": manualAuto}[body.Action]
			row.Set("manual", after)
			if err := tx.Save(row); err != nil {
				return err
			}
			return writeAudit(tx, auditEntry{
				Admin: admin, Action: body.Action, TargetType: "vr_slot", TargetID: row.Id,
				TargetLabel: clock(row.GetDateTime("starts_at").Time()), Reason: body.Reason,
				Before: before, After: after,
			})
		}

		row, _ := tx.FindFirstRecordByData("vr_tickets", "uid", body.UID)
		if row == nil {
			return errNotFound
		}
		before := ticketFromRecord(row)
		if body.Expect != nil {
			var slot *vrSlot
			if s, err := tx.FindRecordById("vr_slots", before.Slot); err == nil {
				v := slotFromRecord(s)
				slot = &v
			}
			if vrTicketChanged(*body.Expect, before, slot, time.Now()) {
				return errChanged
			}
		}
		switch body.Action {
		case "force_on":
			row.Set("manual", manualOn)
		case "force_off":
			row.Set("manual", manualOff)
		case "auto":
			row.Set("manual", manualAuto)
		case "cancel":
			row.Set("status", vrCancelled)
		case "mark_checked_in":
			row.Set("status", vrCheckedIn)
			row.Set("checked_in_at", types.NowDateTime())
			row.Set("checked_in_by", admin)
			// The real door (vrDoorCheckIn, called from scanMission) completes
			// the "vr" Data Mission in the same breath; this manual override
			// must too, or Data Missions never finds out (Lucía, 2026-11-14).
			ensureMissionDone(tx, body.UID, "vr", admin)
		case "mark_no_show":
			row.Set("status", vrNoShow)
		case "reassign":
			target, err := tx.FindRecordById("vr_slots", body.Slot)
			if err != nil {
				return errNotFound
			}
			slot := slotFromRecord(target)
			_, tickets, err := loadVrTickets(tx)
			if err != nil {
				return err
			}
			seat := vrFirstFreeSeat(slot, tickets, body.UID)
			if seat == 0 {
				return errSlotFull
			}
			// The same row moves: one ticket per person stays true.
			row.Set("slot", slot.ID)
			row.Set("seat", seat)
			row.Set("status", vrBooked)
			row.Set("manual", manualAuto)
		default:
			return errNotFound
		}
		if err := tx.Save(row); err != nil {
			return err
		}
		return writeAudit(tx, auditEntry{
			Admin: admin, Action: body.Action, TargetType: "vr_ticket", TargetID: body.UID,
			TargetLabel: attendeeName(tx, body.UID), Reason: body.Reason,
			Before: before, After: ticketFromRecord(row),
		})
	})
	switch {
	case errors.Is(err, errNotFound):
		return refuse(re, "not-found")
	case errors.Is(err, errSlotFull):
		return refuse(re, "slot-full")
	case errors.Is(err, errChanged):
		return refuse(re, "changed")
	case err != nil:
		return re.InternalServerError("Could not apply the change", err)
	}
	return re.JSON(http.StatusOK, map[string]bool{"ok": true})
}
