package extensions

import (
	"fmt"
	"math"
	"slices"
	"sort"
	"time"
)

// Tickets: VR turns and the final presentations, the rules the server enforces,
// free of the app so the tests can reach them without a database.
//
// Everything here mirrors frontend/src/lib/tickets/{vr,pitch}.ts, which the
// screens and the mock run on. tickets_rules_test.go repeats the frontend's
// cases so the two cannot quietly drift apart.
//
// The participant's personal QR identifies a person and nothing else; which
// turn a scan is about is the station staff set up. A VR slot only limits
// recording the VR visit — claiming any prize never comes through here.

// vrSeats is how many headsets run at once. The schema caps a seat at it too.
const vrSeats = 16

// The day's values. The ones the web shows live there too, in
// frontend/src/lib/tickets/vr.ts and pitch.ts; schedule_sync_test.go fails when
// the two copies disagree.
const (
	vrSlotMinutes  = 15
	vrGraceMinutes = 5
	vrEarlyMinutes = 2

	// 5 min to present and 1 to change over.
	pitchMinutesPerTeam  = 6
	pitchOnTimeTolerance = 3 * time.Minute
	// A turn this late and still not started is flagged to staff; this late,
	// and with automatic advance on, it stops holding the queue.
	pitchAlertAfter = 2 * time.Minute
	pitchAutoAfter  = 4 * time.Minute

	// The least time between the end of one of a team's turns and the start of
	// its next, in another room. Mirrors PITCH_TRAVEL_MINUTES.
	pitchTravelMinutes = 6
	// How many teams a side challenge's person in each room picks.
	sideTopPerRoom = 3
)

// sideChallenge is one a team may opt for (one at most), and the jury that
// hears its round.
type sideChallenge struct {
	ID   string `json:"id"`
	Name string `json:"name"`
	Jury int    `json:"jury"`
}

// sideChallengeDefaults: staff can replace them on the day (ticket_settings
// `side_challenges`) from the presentations panel.
var sideChallengeDefaults = []sideChallenge{
	{ID: "tukey", Name: "FME Tukey", Jury: 4},
	{ID: "tinybird", Name: "Tinybird", Jury: 5},
}

var (
	vrWindowStart = mustTime("2026-11-14T16:30:00+01:00")
	vrWindowEnd   = mustTime("2026-11-14T19:00:00+01:00")
	pitchStart    = mustTime("2026-11-15T14:00:00+01:00")
	// Saturday at lunch: after it only staff change a team's challenge.
	challengeCloseAt = mustTime("2026-11-14T14:00:00+01:00")
	// Sunday: teams sign up to present until the last call for submissions.
	// closesAt is what the screens say and plan around; the real gate is 10
	// minutes later, so a save already under way when the clock strikes noon
	// is not refused on a technicality.
	registrationOpensAt     = mustTime("2026-11-15T09:00:00+01:00")
	registrationClosesAt    = mustTime("2026-11-15T12:00:00+01:00")
	registrationHardCloseAt = mustTime("2026-11-15T12:10:00+01:00")
)

// Manual switches: "auto" follows the clock, "on"/"off" is staff overriding it.
const (
	manualAuto = "auto"
	manualOn   = "on"
	manualOff  = "off"
)

/* ------------------------------------------------------------------ */
/*  VR                                                                 */
/* ------------------------------------------------------------------ */

type vrSlot struct {
	ID       string
	StartsAt time.Time
	EndsAt   time.Time
	Capacity int
	Manual   string
}

const (
	vrBooked    = "booked"
	vrCheckedIn = "checked_in"
	vrCancelled = "cancelled"
	vrNoShow    = "no_show"
)

type vrTicket struct {
	UID    string
	Slot   string
	Seat   int
	Status string
	Manual string
}

// vrHoldsSeat mirrors the partial unique index on (slot, seat).
func vrHoldsSeat(status string) bool {
	return status == vrBooked || status == vrCheckedIn
}

// generateVrSlots covers [start, end) back to back. A last stretch shorter than
// a slot is dropped: a turn that cannot run its full length is a turn cut short.
func generateVrSlots(start, end time.Time, minutes, capacity int) []vrSlot {
	step := time.Duration(minutes) * time.Minute
	var slots []vrSlot
	for at := start; !at.Add(step).After(end); at = at.Add(step) {
		slots = append(slots, vrSlot{
			ID:       at.UTC().Format(time.RFC3339),
			StartsAt: at,
			EndsAt:   at.Add(step),
			Capacity: min(capacity, vrSeats),
			Manual:   manualAuto,
		})
	}
	return slots
}

// shiftVrSlots moves every slot starting at or after `from`, for a running delay.
func shiftVrSlots(slots []vrSlot, from time.Time, minutes int) []vrSlot {
	by := time.Duration(minutes) * time.Minute
	out := make([]vrSlot, len(slots))
	for i, s := range slots {
		if !s.StartsAt.Before(from) {
			s.StartsAt, s.EndsAt = s.StartsAt.Add(by), s.EndsAt.Add(by)
		}
		out[i] = s
	}
	return out
}

// vrCanRequest: anybody who has not done the VR yet, even before it opens —
// the point is that the queue forms early. Mirrors canRequest in vr.ts.
func vrCanRequest(missionStatus string) bool {
	return missionStatus != "done"
}

type vrAssignment struct {
	// "existing", "assigned" or "full".
	Kind   string
	Ticket vrTicket
	Slot   vrSlot
	Seat   int
}

// assignVrSeat is where the next request goes: the first future slot with
// room, on its first free seat. Somebody who already has a ticket gets that
// one back, whatever state it is in — one turn per person, ever.
//
// The endpoint runs this inside a transaction and the unique indexes back it
// up, so a request racing another one gets a collision to retry, never a 17th
// seat.
func assignVrSeat(slots []vrSlot, tickets []vrTicket, uid string, now time.Time) vrAssignment {
	for _, t := range tickets {
		if t.UID == uid {
			return vrAssignment{Kind: "existing", Ticket: t}
		}
	}
	ordered := slices.Clone(slots)
	sort.SliceStable(ordered, func(i, j int) bool { return ordered[i].StartsAt.Before(ordered[j].StartsAt) })
	for _, slot := range ordered {
		if slot.Manual == manualOff || !slot.StartsAt.After(now) {
			continue
		}
		taken := map[int]bool{}
		for _, t := range tickets {
			if t.Slot == slot.ID && vrHoldsSeat(t.Status) {
				taken[t.Seat] = true
			}
		}
		for seat := 1; seat <= min(slot.Capacity, vrSeats); seat++ {
			if !taken[seat] {
				return vrAssignment{Kind: "assigned", Slot: slot, Seat: seat}
			}
		}
	}
	return vrAssignment{Kind: "full"}
}

// vrFirstFreeSeat is the first free seat in a slot, or 0. `except`'s own seat
// counts as free, so a move or a reassign can land back on it.
func vrFirstFreeSeat(slot vrSlot, tickets []vrTicket, except string) int {
	taken := map[int]bool{}
	for _, t := range tickets {
		if t.Slot == slot.ID && vrHoldsSeat(t.Status) && t.UID != except {
			taken[t.Seat] = true
		}
	}
	for seat := 1; seat <= min(slot.Capacity, vrSeats); seat++ {
		if !taken[seat] {
			return seat
		}
	}
	return 0
}

// vrChoosable: a slot can still be picked while it has not started and staff
// have not switched it off.
func vrChoosable(slot vrSlot, now time.Time) bool {
	return slot.Manual != manualOff && slot.StartsAt.After(now)
}

type vrOpenSlot struct {
	Slot vrSlot
	Free int
}

// vrOpenSlots is the participants' hour table: every slot still choosable,
// full ones included, with free seats only — never who holds them. Mirrors
// openSlots in vr.ts.
func vrOpenSlots(slots []vrSlot, tickets []vrTicket, now time.Time) []vrOpenSlot {
	ordered := slices.Clone(slots)
	sort.SliceStable(ordered, func(i, j int) bool { return ordered[i].StartsAt.Before(ordered[j].StartsAt) })
	out := []vrOpenSlot{}
	for _, slot := range ordered {
		if !vrChoosable(slot, now) {
			continue
		}
		held := 0
		for _, t := range tickets {
			if t.Slot == slot.ID && vrHoldsSeat(t.Status) {
				held++
			}
		}
		out = append(out, vrOpenSlot{Slot: slot, Free: max(0, min(slot.Capacity, vrSeats)-held)})
	}
	return out
}

type vrChoice struct {
	// "assigned", "moved", "same", "full", "unavailable" or "fixed".
	Kind string
	Slot vrSlot
	Seat int
}

// chooseVrSlot is a participant picking their own hour, so friends can pick
// the same one; no seat is held for anybody. Without a ticket it gives one;
// with a booked ticket whose slot has not started it moves that same ticket,
// so it is still one turn per person. Mirrors chooseSlot in vr.ts.
func chooseVrSlot(slots []vrSlot, tickets []vrTicket, uid, slotID string, now time.Time) vrChoice {
	var target *vrSlot
	for i := range slots {
		if slots[i].ID == slotID {
			target = &slots[i]
		}
	}
	if target == nil || !vrChoosable(*target, now) {
		return vrChoice{Kind: "unavailable"}
	}
	var mine *vrTicket
	for i := range tickets {
		if tickets[i].UID == uid {
			mine = &tickets[i]
		}
	}
	if mine != nil {
		if mine.Status != vrBooked {
			return vrChoice{Kind: "fixed"}
		}
		for _, s := range slots {
			if s.ID == mine.Slot && !s.StartsAt.After(now) {
				return vrChoice{Kind: "fixed"}
			}
		}
		if mine.Slot == slotID {
			return vrChoice{Kind: "same"}
		}
	}
	seat := vrFirstFreeSeat(*target, tickets, uid)
	if seat == 0 {
		return vrChoice{Kind: "full"}
	}
	if mine != nil {
		return vrChoice{Kind: "moved", Slot: *target, Seat: seat}
	}
	return vrChoice{Kind: "assigned", Slot: *target, Seat: seat}
}

// vrScanWindow: a little early, so a queue can form, until the grace runs out.
func vrScanWindow(slot vrSlot) (from, until time.Time) {
	return slot.StartsAt.Add(-vrEarlyMinutes * time.Minute), slot.StartsAt.Add(vrGraceMinutes * time.Minute)
}

// vrEffectiveStatus: a booked ticket past its grace is a no-show, whether or
// not anybody has written that down yet.
func vrEffectiveStatus(t vrTicket, slot vrSlot, now time.Time) string {
	if t.Status != vrBooked || t.Manual == manualOn || slot.Manual == manualOn {
		return t.Status
	}
	if _, until := vrScanWindow(slot); now.After(until) {
		return vrNoShow
	}
	return vrBooked
}

// seen is what a staff screen showed of a ticket, a slot or a turn when somebody
// asked to change it. Only the fields that thing has are filled in.
type seen struct {
	Slot   string `json:"slot"`
	Status string `json:"status"`
	Manual string `json:"manual"`
	Jury   int    `json:"jury"`
}

// vrTicketChanged: another staff member changed the ticket since the screen
// loaded it, so the change is refused ("changed") rather than written over
// theirs. The status compared is the effective one, as the screen shows it.
// Mirrors vrTicketChanged in vr.ts.
func vrTicketChanged(s seen, t vrTicket, slot *vrSlot, now time.Time) bool {
	status := t.Status
	if slot != nil {
		status = vrEffectiveStatus(t, *slot, now)
	}
	return s.Slot != t.Slot || s.Status != status || s.Manual != t.Manual
}

// vrSlotChanged is the same for a slot's switch.
func vrSlotChanged(s seen, slot vrSlot) bool {
	return s.Manual != slot.Manual
}

// vrGate decides whether a VR *visit* scan may go on to decideScan. Only ever
// called for mode visit on mission vr. A ticket already used passes, so the
// mission rules answer "already" as for any repeated scan. Staff's switches
// win over the clock: the ticket's first, then the slot's.
func vrGate(t *vrTicket, slot *vrSlot, now time.Time) string {
	if t == nil || slot == nil || t.Status == vrCancelled {
		return "no-ticket"
	}
	if t.Status == vrCheckedIn {
		return "ok"
	}
	switch {
	case t.Manual == manualOff:
		return "forced-off"
	case t.Manual == manualOn:
		return "ok"
	case slot.Manual == manualOff:
		return "forced-off"
	case slot.Manual == manualOn:
		return "ok"
	case t.Status == vrNoShow:
		return "too-late"
	}
	from, until := vrScanWindow(*slot)
	if now.Before(from) {
		return "too-early"
	}
	if now.After(until) {
		return "too-late"
	}
	return "ok"
}

/* ------------------------------------------------------------------ */
/*  Presentations                                                      */
/* ------------------------------------------------------------------ */

type pitchJury struct {
	Number     int
	Label      string
	Room       string
	Challenges []string
}

type pitchMember struct {
	UID       string
	CheckedIn bool
}

type pitchTeam struct {
	ID        string
	Challenge string
	// Signed up to present (pitch_registrations): a team that did not is left out.
	Registered bool
	// Everybody in the team, the leader included.
	Members []pitchMember
	// The ticket's answers; nil while the side rounds are off.
	Request *pitchRequest
}

const (
	pitchPending = "pending"
	pitchDone    = "done"
	pitchSkipped = "skipped"
)

// A turn is "done" once it has started: a member scanned, staff pressed
// "Comença presentació", or automatic advance moved on. Only a member's scan
// confirms it; until then the team reads "pendent de confirmació".
type pitchSlot struct {
	Team        string
	Jury        int
	Position    int
	ScheduledAt time.Time
	Status      string
	Manual      string
	// Zero until the turn starts.
	StartedAt time.Time
	// A member's QR has been scanned for it (done_by is set). Never saved from
	// here: only the scan writes it.
	Confirmed bool
}

// intN is a random integer in [0, n). Injected so tests, and the audit seed,
// can replay a draw; the endpoint passes crypto/rand.
type intN func(n int) int

// seededIntN is a replayable draw from a seed: mulberry32, the same 32-bit
// steps as seededIntN in pitch.ts. The seed goes to the log with the draft, so
// the same seed gives back the same order on either side.
func seededIntN(seed uint32) intN {
	a := seed
	return func(n int) int {
		a += 0x6d2b79f5
		t := a
		t = (t ^ (t >> 15)) * (t | 1)
		t ^= t + (t^(t>>7))*(t|61)
		x := t ^ (t >> 14)
		return int(uint64(x) * uint64(n) >> 32)
	}
}

// queueBlock is which block of its jury's queue a team goes in: the side
// challenges first, one group each in the list's order (a team that asked for
// several goes by whichever comes first in that order); then the rest.
// Without answers every team is "rest". Mirrors queueBlock in pitch.ts.
func queueBlock(t pitchTeam, sides []sideChallenge) int {
	if t.Request != nil {
		for _, side := range t.Request.Sides {
			if i := slices.IndexFunc(sides, func(s sideChallenge) bool { return s.ID == side }); i >= 0 {
				return i
			}
		}
	}
	return len(sides)
}

// shuffle is Fisher–Yates in the exact order pitch.ts uses, so one draw gives
// one order on both sides.
func shuffle[T any](items []T, rnd intN) []T {
	out := slices.Clone(items)
	for i := len(out) - 1; i > 0; i-- {
		j := rnd(i + 1)
		out[i], out[j] = out[j], out[i]
	}
	return out
}

// pitchJuryProblems stops a draw: a challenge in two juries, or a repeated number.
func pitchJuryProblems(juries []pitchJury) []string {
	var problems []string
	owner := map[string]int{}
	numbers := map[int]bool{}
	for _, j := range juries {
		if numbers[j.Number] {
			problems = append(problems, fmt.Sprintf("jury %d is listed twice", j.Number))
		}
		numbers[j.Number] = true
		for _, c := range j.Challenges {
			if first, ok := owner[c]; ok && first != j.Number {
				problems = append(problems, fmt.Sprintf("challenge %s is in juries %d and %d", c, first, j.Number))
			}
			owner[c] = j.Number
		}
	}
	return problems
}

type pitchExclusion struct {
	Team string
	// "no-challenge", "no-jury" or "no-checked-in".
	Reason string
}

// generatePitchSchedule draws a draft. Teams are taken in id order before any
// draw, so the result depends on the draw alone and not on how the database
// happened to list them. A team with nobody checked in is left out and
// reported, not given a turn nobody can show up to. Inside each jury the order
// goes by block (queueBlock), each block drawn on its own.
func generatePitchSchedule(
	teams []pitchTeam,
	juries []pitchJury,
	startAt time.Time,
	minutesPerTeam int,
	rnd intN,
	sides []sideChallenge,
) ([]pitchSlot, []pitchExclusion) {
	juryOf := map[string]int{}
	for _, j := range juries {
		for _, c := range j.Challenges {
			juryOf[c] = j.Number
		}
	}

	ordered := slices.Clone(teams)
	sort.SliceStable(ordered, func(i, j int) bool { return ordered[i].ID < ordered[j].ID })

	var excluded []pitchExclusion
	byJury := map[int][]pitchTeam{}
	for _, t := range ordered {
		jury, known := juryOf[t.Challenge]
		switch {
		case t.Challenge == "":
			excluded = append(excluded, pitchExclusion{t.ID, "no-challenge"})
		case !known:
			excluded = append(excluded, pitchExclusion{t.ID, "no-jury"})
		case !t.Registered:
			excluded = append(excluded, pitchExclusion{t.ID, "not-registered"})
		case !slices.ContainsFunc(t.Members, func(m pitchMember) bool { return m.CheckedIn }):
			excluded = append(excluded, pitchExclusion{t.ID, "no-checked-in"})
		default:
			byJury[jury] = append(byJury[jury], t)
		}
	}

	numbers := make([]int, 0, len(byJury))
	for n := range byJury {
		numbers = append(numbers, n)
	}
	sort.Ints(numbers)

	step := time.Duration(minutesPerTeam) * time.Minute
	var slots []pitchSlot
	for _, jury := range numbers {
		blocks := map[int][]pitchTeam{}
		var keys []int
		for _, t := range byJury[jury] {
			b := queueBlock(t, sides)
			if _, seen := blocks[b]; !seen {
				keys = append(keys, b)
			}
			blocks[b] = append(blocks[b], t)
		}
		sort.Ints(keys)
		var order []pitchTeam
		for _, b := range keys {
			order = append(order, shuffle(blocks[b], rnd)...)
		}
		for i, t := range order {
			slots = append(slots, pitchSlot{
				Team:        t.ID,
				Jury:        jury,
				Position:    i + 1,
				ScheduledAt: startAt.Add(time.Duration(i) * step),
				Status:      pitchPending,
				Manual:      manualAuto,
			})
		}
	}
	return slots, excluded
}

/* ------------------------------------------------------------------ */
/*  Second turns                                                       */
/* ------------------------------------------------------------------ */

const (
	extraSide     = "side"
	extraPromoted = "promoted"
)

// pitchExtraSlot is a team's second turn: "side", presenting again in its side
// challenge's round; "promoted", moved up by the AED jury to the end of the
// queue of the challenge that fits it. Staff add each one by hand. Mirrors
// PitchExtraSlot in pitch.ts; one row of pitch_extra_slots each.
type pitchExtraSlot struct {
	Kind        string    `json:"kind"`
	Team        string    `json:"team"`
	Jury        int       `json:"jury"`
	Position    int       `json:"position"`
	ScheduledAt time.Time `json:"scheduledAt"`
	Status      string    `json:"status"`
	Manual      string    `json:"manual"`
	StartedAt   time.Time `json:"startedAt"`
	Confirmed   bool      `json:"confirmed"`
	// Kept on the row, not shown: the staff whose scan confirmed it, and why
	// staff added it.
	DoneBy string `json:"-"`
	Reason string `json:"-"`
}

func (e pitchExtraSlot) slot() pitchSlot {
	return pitchSlot{
		Team: e.Team, Jury: e.Jury, Position: e.Position, ScheduledAt: e.ScheduledAt,
		Status: e.Status, Manual: e.Manual, StartedAt: e.StartedAt, Confirmed: e.Confirmed,
	}
}

// pitchJuryQueue is one jury's queue as its room runs it: its own teams, then
// the second turns sent to it, positions running on without a gap — so every
// queue rule applies unchanged, one queue at a time. Mirrors juryQueue.
func pitchJuryQueue(main []pitchSlot, extra []pitchExtraSlot, jury int) []pitchSlot {
	var own []pitchSlot
	for _, s := range main {
		if s.Jury == jury {
			own = append(own, s)
		}
	}
	sort.SliceStable(own, func(i, j int) bool { return own[i].Position < own[j].Position })
	var sent []pitchExtraSlot
	for _, e := range extra {
		if e.Jury == jury {
			sent = append(sent, e)
		}
	}
	sort.SliceStable(sent, func(i, j int) bool { return sent[i].Position < sent[j].Position })
	queue := slices.Clone(own)
	for i, e := range sent {
		s := e.slot()
		s.Position = len(own) + i + 1
		queue = append(queue, s)
	}
	return queue
}

// pitchQueueJuries is every jury that has a queue, in order.
func pitchQueueJuries(main []pitchSlot, extra []pitchExtraSlot) []int {
	seen := map[int]bool{}
	var out []int
	add := func(j int) {
		if !seen[j] {
			seen[j] = true
			out = append(out, j)
		}
	}
	for _, s := range main {
		add(s.Jury)
	}
	for _, e := range extra {
		add(e.Jury)
	}
	sort.Ints(out)
	return out
}

// pitchQueues is every jury's queue, by jury.
func pitchQueues(main []pitchSlot, extra []pitchExtraSlot) map[int][]pitchSlot {
	out := map[int][]pitchSlot{}
	for _, j := range pitchQueueJuries(main, extra) {
		out[j] = pitchJuryQueue(main, extra, j)
	}
	return out
}

// nextExtraAt is when a second turn added now is planned: one turn after the
// last planned in that queue, and never sooner than the walk to the room.
// Mirrors nextExtraAt in pitch.ts.
func nextExtraAt(queue []pitchSlot, now time.Time, minutesPerTeam, travelMinutes int) time.Time {
	at := now.Add(time.Duration(travelMinutes) * time.Minute)
	for _, s := range queue {
		if next := s.ScheduledAt.Add(time.Duration(minutesPerTeam) * time.Minute); next.After(at) {
			at = next
		}
	}
	return at
}

type pitchTurnTime struct {
	Jury    int
	At      time.Time
	Pending bool
}

// pitchTurnTimes is every turn of a team that still counts — skipped ones do
// not: when it started, or when it is now expected. Mirrors turnTimes.
func pitchTurnTimes(main []pitchSlot, extra []pitchExtraSlot, team string, now time.Time, minutesPerTeam int) []pitchTurnTime {
	var out []pitchTurnTime
	for _, jury := range pitchQueueJuries(main, extra) {
		queue := pitchJuryQueue(main, extra, jury)
		mine, ok := findPitchSlot(queue, team)
		if !ok || mine.Status == pitchSkipped {
			continue
		}
		at := mine.ScheduledAt
		if mine.Status == pitchDone {
			if !mine.StartedAt.IsZero() {
				at = mine.StartedAt
			}
		} else if est := pitchEstimate(queue, team, now, minutesPerTeam); !est.IsZero() {
			at = est
		}
		out = append(out, pitchTurnTime{Jury: jury, At: at, Pending: mine.Status == pitchPending})
	}
	return out
}

// pitchTurnsClash: two of a team's turns closer than a turn plus the walk
// between rooms, at least one of them still to go. Mirrors turnsClash.
func pitchTurnsClash(times []pitchTurnTime, minutesPerTeam, travelMinutes int) bool {
	gap := time.Duration(minutesPerTeam+travelMinutes) * time.Minute
	for i, a := range times {
		for _, b := range times[i+1:] {
			d := a.At.Sub(b.At)
			if d < 0 {
				d = -d
			}
			if (a.Pending || b.Pending) && d < gap {
				return true
			}
		}
	}
	return false
}

// appendPitchSlot puts a team left out of the draw at the end of a jury's
// queue, one turn after its last. Mirrors appendToQueue in pitch.ts.
func appendPitchSlot(slots []pitchSlot, team string, jury, minutesPerTeam int, startAt time.Time) []pitchSlot {
	base := time.Time{}
	n := 0
	for _, s := range slots {
		if s.Jury == jury {
			n++
			if base.IsZero() || s.ScheduledAt.Before(base) {
				base = s.ScheduledAt
			}
		}
	}
	if base.IsZero() {
		base = startAt
	}
	return append(slices.Clone(slots), pitchSlot{
		Team: team, Jury: jury, Position: n + 1,
		ScheduledAt: base.Add(time.Duration(n*minutesPerTeam) * time.Minute),
		Status:      pitchPending, Manual: manualAuto,
	})
}

func findPitchSlot(slots []pitchSlot, team string) (pitchSlot, bool) {
	for _, s := range slots {
		if s.Team == team {
			return s, true
		}
	}
	return pitchSlot{}, false
}

// pitchAhead is the teams still to go before this one, in its own jury only.
func pitchAhead(slots []pitchSlot, team string) int {
	mine, ok := findPitchSlot(slots, team)
	if !ok {
		return 0
	}
	n := 0
	for _, s := range slots {
		if s.Jury == mine.Jury && s.Position < mine.Position && s.Status == pitchPending {
			n++
		}
	}
	return n
}

// pitchEstimate is when this team should expect to start, from how the jury
// is actually running: the jury's first planned turn, or the end of the team
// on stage when that is later, plus one turn per team still ahead. Delays move
// the estimate, never ScheduledAt. Zero when there is nothing to estimate.
func pitchEstimate(slots []pitchSlot, team string, now time.Time, minutesPerTeam int) time.Time {
	mine, ok := findPitchSlot(slots, team)
	if !ok {
		return time.Time{}
	}
	if mine.Status == pitchDone {
		return mine.StartedAt
	}
	step := time.Duration(minutesPerTeam) * time.Minute
	base := now
	juryStart := time.Unix(math.MaxInt32, 0)
	for _, s := range slots {
		if s.Jury != mine.Jury {
			continue
		}
		if s.ScheduledAt.Before(juryStart) {
			juryStart = s.ScheduledAt
		}
		if !s.StartedAt.IsZero() && s.StartedAt.Add(step).After(base) {
			base = s.StartedAt.Add(step)
		}
	}
	if juryStart.After(base) {
		base = juryStart
	}
	return base.Add(time.Duration(pitchAhead(slots, team)) * step)
}

func pitchOnTime(slot pitchSlot, estimate time.Time, tolerance time.Duration) bool {
	return estimate.IsZero() || !estimate.After(slot.ScheduledAt.Add(tolerance))
}

// pitchDue is when the next team of a jury should be on: its planned time, or
// one turn after the last team that started, whichever is later.
func pitchDue(slots []pitchSlot, team string, minutesPerTeam int) time.Time {
	mine, ok := findPitchSlot(slots, team)
	if !ok {
		return time.Time{}
	}
	due := mine.ScheduledAt
	step := time.Duration(minutesPerTeam) * time.Minute
	for _, s := range slots {
		if s.Jury == mine.Jury && !s.StartedAt.IsZero() && s.StartedAt.Add(step).After(due) {
			due = s.StartedAt.Add(step)
		}
	}
	return due
}

type pitchLate struct {
	Team string
	By   time.Duration
}

// pitchOverdue is, per jury, the team whose turn it is and that is more than
// `after` past due without starting: the one holding the queue. A team staff
// put on hold is waited for on purpose and never counted. Mirrors overdue()
// in pitch.ts.
func pitchOverdue(slots []pitchSlot, now time.Time, minutesPerTeam int, after time.Duration) []pitchLate {
	var late []pitchLate
	for _, s := range slots {
		if s.Status != pitchPending || s.Manual == manualOff || pitchAhead(slots, s.Team) > 0 {
			continue
		}
		if by := now.Sub(pitchDue(slots, s.Team, minutesPerTeam)); by > after {
			late = append(late, pitchLate{s.Team, by})
		}
	}
	return late
}

// pitchWindowOpen is a stretch of time participants act in: choosing the
// team's challenge, signing up to present. Staff's switch wins over the clock —
// on keeps it open outside its hours, off closes it early. A zero `opens` means
// open from the start. Mirrors windowOpen in pitch.ts.
func pitchWindowOpen(manual string, opens, closes, now time.Time) bool {
	switch manual {
	case manualOn:
		return true
	case manualOff:
		return false
	}
	return (opens.IsZero() || !now.Before(opens)) && now.Before(closes)
}

// pitchRequest is what a team answers when it asks for its ticket, besides its
// challenge: the side challenges it opts for, zero, one or two, in no
// particular order. Mirrors PitchRequest in pitch.ts.
type pitchRequest struct {
	Sides []string `json:"sides"`
}

// normalizedSides is a request's sides, sorted, so two requests that name the
// same set in a different order compare equal.
func normalizedSides(ids []string) []string {
	out := slices.Clone(ids)
	sort.Strings(out)
	return out
}

// sameRequest: the same set of side challenges, regardless of order. Structs
// with a slice field are not comparable with ==, so this stands in for it.
func sameRequest(a, b pitchRequest) bool {
	return slices.Equal(normalizedSides(a.Sides), normalizedSides(b.Sides))
}

// pitchRequestProblem: more than two sides, a repeated one, or one that does
// not exist. Mirrors requestProblem in pitch.ts.
func pitchRequestProblem(r pitchRequest, sides []sideChallenge) string {
	if len(r.Sides) > 2 {
		return "unknown-side"
	}
	seen := map[string]bool{}
	for _, id := range r.Sides {
		if seen[id] || !slices.ContainsFunc(sides, func(s sideChallenge) bool { return s.ID == id }) {
			return "unknown-side"
		}
		seen[id] = true
	}
	return ""
}

// pitchRequestChanged: another member changed the ticket since this one's
// screen loaded it, so the change is refused rather than one member's answers
// quietly replacing the other's. `current` is nil without a ticket. Mirrors
// requestChanged in pitch.ts.
func pitchRequestChanged(seenRegistered bool, seenRequest pitchRequest, current *pitchRequest) bool {
	if seenRegistered != (current != nil) {
		return true
	}
	return current != nil && !sameRequest(*current, seenRequest)
}

// pitchSlotChanged: another staff member changed the turn since the screen
// loaded it. Positions are left out on purpose: they shift whenever any team of
// the jury moves, and that does not make a skip or a start any less meant.
// Mirrors pitchSlotChanged in pitch.ts.
func pitchSlotChanged(s seen, slot pitchSlot) bool {
	return s.Jury != slot.Jury || s.Status != slot.Status || s.Manual != slot.Manual
}

type pitchScanInput struct {
	Published bool
	Slots     []pitchSlot
	// The scanned participant's team, or "" for none.
	Team string
	Jury int
	// This person is already recorded as having presented.
	Scanned bool
}

// decidePitchScan runs from "this is not your queue at all" to "not yet", so
// the screen names the most useful fix: the right room before the wait. Any
// member counts: the first one scanned starts the turn, and every other
// member who presents is recorded on it ("joined"). Staff's "on" skips the
// wait only.
func decidePitchScan(in pitchScanInput) string {
	if !in.Published {
		return "not-published"
	}
	mine, ok := findPitchSlot(in.Slots, in.Team)
	if in.Team == "" || !ok {
		return "no-team"
	}
	switch {
	case mine.Jury != in.Jury:
		return "wrong-jury"
	case mine.Status == pitchDone && in.Scanned:
		return "already"
	case mine.Status == pitchDone:
		return "joined"
	case mine.Status == pitchSkipped:
		return "skipped"
	case mine.Manual == manualOff:
		return "forced-off"
	case mine.Manual == manualOn:
		return "recorded"
	case pitchAhead(in.Slots, mine.Team) == 0:
		return "recorded"
	default:
		return "not-yet"
	}
}

type pitchQueueAlert struct {
	Team string
	Left int
}

// pitchQueueAlerts is the teams to tell, after a change to the queue, that one
// team or none is left ahead of them: only those whose count just reached 1 or
// 0. A team already there has been told, and the unique index on
// ticket_notifications is what stops a second message if two changes race.
func pitchQueueAlerts(before, after []pitchSlot) []pitchQueueAlert {
	var alerts []pitchQueueAlert
	for _, s := range after {
		if s.Status != pitchPending {
			continue
		}
		now := pitchAhead(after, s.Team)
		if now > 1 {
			continue
		}
		was := math.MaxInt
		if _, ok := findPitchSlot(before, s.Team); ok {
			was = pitchAhead(before, s.Team)
		}
		if now < was {
			alerts = append(alerts, pitchQueueAlert{s.Team, now})
		}
	}
	return alerts
}

type pitchRebalance struct {
	OK     bool
	Slots  []pitchSlot
	Moved  []string
	Reason string // "jury-problems", "challenge-started" or "unassigned-challenge"
	// The challenge that stopped it, for the last two.
	Challenge string
}

// rebalancePitch applies new juries to a published schedule: whole challenges
// move, never single teams, and only challenges none of whose teams has
// presented — a jury that has heard part of a challenge hears the rest of it.
// Moved teams keep their order and go on after what their new jury has; every
// jury touched is renumbered without gaps and its pending turns replanned from
// its first one. Mirrors rebalance() in pitch.ts.
func rebalancePitch(
	slots []pitchSlot,
	juries []pitchJury,
	teamChallenge map[string]string,
	startAt time.Time,
	minutesPerTeam int,
) pitchRebalance {
	if len(pitchJuryProblems(juries)) > 0 {
		return pitchRebalance{Reason: "jury-problems"}
	}
	owner := map[string]int{}
	for _, j := range juries {
		for _, c := range j.Challenges {
			owner[c] = j.Number
		}
	}

	out := slices.Clone(slots)
	byChallenge := map[string][]int{}
	for i, s := range out {
		c := teamChallenge[s.Team]
		byChallenge[c] = append(byChallenge[c], i)
	}
	challenges := make([]string, 0, len(byChallenge))
	for c := range byChallenge {
		challenges = append(challenges, c)
	}
	sort.Strings(challenges)

	var moved []string
	touched := map[int]bool{}
	for _, c := range challenges {
		group := byChallenge[c]
		target, ok := owner[c]
		if !ok {
			return pitchRebalance{Reason: "unassigned-challenge", Challenge: c}
		}
		from := out[group[0]].Jury
		if from == target {
			continue
		}
		for _, i := range group {
			if out[i].Status != pitchPending {
				return pitchRebalance{Reason: "challenge-started", Challenge: c}
			}
		}
		tail := 0
		for _, s := range out {
			if s.Jury == target && s.Position > tail {
				tail = s.Position
			}
		}
		sort.SliceStable(group, func(a, b int) bool { return out[group[a]].Position < out[group[b]].Position })
		for n, i := range group {
			out[i].Jury = target
			out[i].Position = tail + 1 + n
			moved = append(moved, out[i].Team)
		}
		touched[from], touched[target] = true, true
	}

	step := time.Duration(minutesPerTeam) * time.Minute
	for jury := range touched {
		var mine []int
		base := time.Time{}
		for i, s := range slots {
			if s.Jury == jury && (base.IsZero() || s.ScheduledAt.Before(base)) {
				base = s.ScheduledAt
			}
			if out[i].Jury == jury {
				mine = append(mine, i)
			}
		}
		if base.IsZero() {
			base = startAt
		}
		sort.SliceStable(mine, func(a, b int) bool { return out[mine[a]].Position < out[mine[b]].Position })
		for n, i := range mine {
			out[i].Position = n + 1
			// Teams that have presented keep the plan they had: it is history.
			if out[i].Status == pitchPending {
				out[i].ScheduledAt = base.Add(time.Duration(n) * step)
			}
		}
	}
	return pitchRebalance{OK: true, Slots: out, Moved: moved}
}

// challengeFollowJury: a team's challenge changed after the draw, and its turn
// is still in the jury of the old one, which does not hear the new one. The
// turn follows the team to the end of the jury that does; 0 is "it stays" — no
// turn, already presented (history), already in the right jury, or no jury
// hears the new challenge yet. Mirrors challengeFollowJury in pitch.ts.
func challengeFollowJury(slot *pitchSlot, juries []pitchJury, challenge string) int {
	if slot == nil || slot.Status != pitchPending {
		return 0
	}
	for _, j := range juries {
		if slices.Contains(j.Challenges, challenge) {
			if j.Number == slot.Jury {
				return 0
			}
			return j.Number
		}
	}
	return 0
}

// movePitchSlot puts one team at a place in a jury's queue — the same jury or
// another — and renumbers both queues without gaps, replanning their pending
// turns from each jury's first. A place past the end is the end, which is how
// "back in the queue" is asked for.
func movePitchSlot(slots []pitchSlot, team string, jury, position, minutesPerTeam int, startAt time.Time) []pitchSlot {
	out := slices.Clone(slots)
	from := -1
	for i, s := range out {
		if s.Team == team {
			from = i
		}
	}
	if from < 0 {
		return out
	}
	oldJury := out[from].Jury

	queue := func(j int, skip int) []int {
		var idx []int
		for i, s := range out {
			if s.Jury == j && i != skip {
				idx = append(idx, i)
			}
		}
		sort.SliceStable(idx, func(a, b int) bool { return out[idx[a]].Position < out[idx[b]].Position })
		return idx
	}
	firstPlan := func(j int) time.Time {
		base := time.Time{}
		for _, s := range slots {
			if s.Jury == j && (base.IsZero() || s.ScheduledAt.Before(base)) {
				base = s.ScheduledAt
			}
		}
		if base.IsZero() {
			return startAt
		}
		return base
	}
	step := time.Duration(minutesPerTeam) * time.Minute
	renumber := func(j int, idx []int) {
		base := firstPlan(j)
		for n, i := range idx {
			out[i].Jury = j
			out[i].Position = n + 1
			if out[i].Status == pitchPending {
				out[i].ScheduledAt = base.Add(time.Duration(n) * step)
			}
		}
	}

	target := queue(jury, from)
	at := max(0, min(position-1, len(target)))
	target = slices.Insert(target, at, from)
	if oldJury != jury {
		renumber(oldJury, queue(oldJury, from))
	}
	renumber(jury, target)
	return out
}
