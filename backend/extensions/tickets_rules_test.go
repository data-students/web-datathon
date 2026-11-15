package extensions

import (
	"fmt"
	"math"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"
)

// The same cases as frontend/src/lib/tickets/{vr,pitch}.test.ts, so the server
// and the screen cannot quietly disagree.

func testVrSlots() []vrSlot {
	return generateVrSlots(mustTime("2026-11-14T17:00:00+01:00"), mustTime("2026-11-14T17:50:00+01:00"), 15, 16)
}

func testTicket(slot string) vrTicket {
	return vrTicket{UID: "u1", Slot: slot, Seat: 1, Status: vrBooked, Manual: manualAuto}
}

func TestVrSlotsRunBackToBack(t *testing.T) {
	slots := testVrSlots()
	if len(slots) != 3 {
		t.Fatalf("want 17:00, 17:15, 17:30; got %d slots", len(slots))
	}
	if got := slots[0].ID; got != "2026-11-14T16:00:00Z" {
		t.Errorf("first slot id %s", got)
	}
	if !slots[0].EndsAt.Equal(slots[1].StartsAt) {
		t.Error("slots are not back to back")
	}
	if c := generateVrSlots(vrWindowStart, vrWindowEnd, 15, 99)[0].Capacity; c != vrSeats {
		t.Errorf("capacity above the headsets: %d", c)
	}
}

func TestVrWindowOpensWithTheMission(t *testing.T) {
	vr := stateOf(withMissionSettings(nil), "vr")
	if vrWindowStart.Before(vr.ScheduledAt) || !vrWindowEnd.After(vrWindowStart) {
		t.Errorf("VR window %v-%v against the mission at %v", vrWindowStart, vrWindowEnd, vr.ScheduledAt)
	}
	// The presentations mission opens when the presentations start.
	if p := stateOf(withMissionSettings(nil), missionPresentations); !p.ScheduledAt.Equal(pitchStart) {
		t.Errorf("presentacions at %v, presentations at %v", p.ScheduledAt, pitchStart)
	}
}

func TestVrCanRequestUntilDone(t *testing.T) {
	for status, want := range map[string]bool{"scheduled": true, "open": true, "inactive": true, "done": false} {
		if got := vrCanRequest(status); got != want {
			t.Errorf("%s: got %v", status, got)
		}
	}
}

func TestVrRequestsFillSeatBySeat(t *testing.T) {
	slots := testVrSlots()
	before := mustTime("2026-11-14T16:00:00+01:00")
	var tickets []vrTicket
	for n := 0; n < 60; n++ {
		uid := fmt.Sprintf("u%d", n)
		a := assignVrSeat(slots, tickets, uid, before)
		if a.Kind != "assigned" {
			if a.Kind != "full" || n < 48 {
				t.Fatalf("request %d: %s", n, a.Kind)
			}
			continue
		}
		tickets = append(tickets, vrTicket{UID: uid, Slot: a.Slot.ID, Seat: a.Seat, Status: vrBooked, Manual: manualAuto})
	}
	if len(tickets) != 48 {
		t.Fatalf("want 48 tickets, got %d", len(tickets))
	}
	assertNoOverbooking(t, slots, tickets)
	if tickets[1].Slot != slots[0].ID || tickets[1].Seat != 2 {
		t.Error("not first come, first served")
	}
}

func assertNoOverbooking(t *testing.T, slots []vrSlot, tickets []vrTicket) {
	t.Helper()
	for _, s := range slots {
		seats := map[int]bool{}
		for _, tk := range tickets {
			if tk.Slot != s.ID || !vrHoldsSeat(tk.Status) {
				continue
			}
			if seats[tk.Seat] || tk.Seat < 1 || tk.Seat > vrSeats {
				t.Errorf("slot %s: seat %d twice or out of range", s.ID, tk.Seat)
			}
			seats[tk.Seat] = true
		}
		if len(seats) > vrSeats {
			t.Errorf("slot %s has %d seats", s.ID, len(seats))
		}
	}
	people := map[string]bool{}
	for _, tk := range tickets {
		if people[tk.UID] {
			t.Errorf("%s has two tickets", tk.UID)
		}
		people[tk.UID] = true
	}
}

// TestVrConcurrentRequests plays the endpoint against an in-memory store that
// behaves like the database: one writer at a time, and the two unique indexes
// refusing a second (slot, seat) or a second ticket for the same person. Every
// request reads a snapshot first, as a request outside the write lock would,
// so they really do race for the same seats and must retry.
func TestVrConcurrentRequests(t *testing.T) {
	slots := testVrSlots()
	now := mustTime("2026-11-14T16:00:00+01:00")

	var mu sync.Mutex
	var tickets []vrTicket
	insert := func(tk vrTicket) error {
		mu.Lock()
		defer mu.Unlock()
		for _, existing := range tickets {
			if existing.UID == tk.UID {
				return fmt.Errorf("idx_vr_one_per_user")
			}
			if existing.Slot == tk.Slot && existing.Seat == tk.Seat && vrHoldsSeat(existing.Status) {
				return fmt.Errorf("idx_vr_seat")
			}
		}
		tickets = append(tickets, tk)
		return nil
	}
	snapshot := func() []vrTicket {
		mu.Lock()
		defer mu.Unlock()
		return slices.Clone(tickets)
	}

	var wg sync.WaitGroup
	for n := 0; n < 200; n++ {
		// Every fourth person taps twice.
		for tap := 0; tap <= n%4/3; tap++ {
			wg.Add(1)
			go func(uid string) {
				defer wg.Done()
				for attempt := 0; attempt < 50; attempt++ {
					a := assignVrSeat(slots, snapshot(), uid, now)
					if a.Kind != "assigned" {
						return
					}
					if insert(vrTicket{UID: uid, Slot: a.Slot.ID, Seat: a.Seat, Status: vrBooked, Manual: manualAuto}) == nil {
						return
					}
				}
			}(fmt.Sprintf("u%d", n))
		}
	}
	wg.Wait()

	assertNoOverbooking(t, slots, tickets)
	if len(tickets) != 48 {
		t.Errorf("200 people for 48 seats should fill all of them, got %d", len(tickets))
	}
}

func TestVrOneTicketEver(t *testing.T) {
	slots := testVrSlots()
	for _, status := range []string{vrBooked, vrCheckedIn, vrCancelled, vrNoShow} {
		mine := testTicket(slots[0].ID)
		mine.Status = status
		a := assignVrSeat(slots, []vrTicket{mine}, "u1", mustTime("2026-11-14T16:00:00+01:00"))
		if a.Kind != "existing" || a.Ticket != mine {
			t.Errorf("%s: got %s", status, a.Kind)
		}
	}
}

func TestVrFreedStartedAndSwitchedOff(t *testing.T) {
	slots := testVrSlots()
	early := mustTime("2026-11-14T16:00:00+01:00")
	cancelled := vrTicket{UID: "other", Slot: slots[0].ID, Seat: 1, Status: vrCancelled, Manual: manualAuto}
	if a := assignVrSeat(slots, []vrTicket{cancelled}, "u2", early); a.Seat != 1 {
		t.Errorf("a cancelled seat should be free, got %d", a.Seat)
	}
	if a := assignVrSeat(slots, nil, "u2", mustTime("2026-11-14T17:00:00+01:00")); a.Slot.ID != slots[1].ID {
		t.Error("a slot at its start is past")
	}
	off := slices.Clone(slots)
	off[0].Manual = manualOff
	if a := assignVrSeat(off, nil, "u2", early); a.Slot.ID != slots[1].ID {
		t.Error("a switched-off slot takes nobody")
	}
	if a := assignVrSeat(slots, nil, "u2", mustTime("2026-11-14T18:00:00+01:00")); a.Kind != "full" {
		t.Error("no future slot should read as full")
	}
}

func TestVrGateWindow(t *testing.T) {
	slots := testVrSlots()
	tk := testTicket(slots[0].ID)
	for at, want := range map[string]string{
		"2026-11-14T16:57:59+01:00": "too-early",
		"2026-11-14T16:58:00+01:00": "ok",
		"2026-11-14T17:05:00+01:00": "ok",
		"2026-11-14T17:05:01+01:00": "too-late",
	} {
		if got := vrGate(&tk, &slots[0], mustTime(at)); got != want {
			t.Errorf("%s: got %s, want %s", at, got, want)
		}
	}
}

func TestVrGateStatesAndSwitches(t *testing.T) {
	slots := testVrSlots()
	late := mustTime("2026-11-14T17:30:00+01:00")
	inside := mustTime("2026-11-14T17:01:00+01:00")
	with := func(status, manual string) *vrTicket {
		tk := testTicket(slots[0].ID)
		tk.Status, tk.Manual = status, manual
		return &tk
	}
	slotWith := func(manual string) *vrSlot {
		s := slots[0]
		s.Manual = manual
		return &s
	}
	cases := []struct {
		name string
		tk   *vrTicket
		slot *vrSlot
		now  time.Time
		want string
	}{
		{"no ticket", nil, nil, late, "no-ticket"},
		{"cancelled", with(vrCancelled, manualAuto), &slots[0], late, "no-ticket"},
		{"used", with(vrCheckedIn, manualAuto), &slots[0], late, "ok"},
		{"no-show", with(vrNoShow, manualAuto), &slots[0], late, "too-late"},
		{"ticket on", with(vrBooked, manualOn), &slots[0], late, "ok"},
		{"no-show on", with(vrNoShow, manualOn), &slots[0], late, "ok"},
		{"slot on", with(vrBooked, manualAuto), slotWith(manualOn), late, "ok"},
		{"ticket off", with(vrBooked, manualOff), &slots[0], inside, "forced-off"},
		{"slot off", with(vrBooked, manualAuto), slotWith(manualOff), inside, "forced-off"},
		{"ticket wins", with(vrBooked, manualOn), slotWith(manualOff), inside, "ok"},
	}
	for _, c := range cases {
		if got := vrGate(c.tk, c.slot, c.now); got != c.want {
			t.Errorf("%s: got %s, want %s", c.name, got, c.want)
		}
	}
}

func TestVrEffectiveStatus(t *testing.T) {
	slots := testVrSlots()
	tk := testTicket(slots[0].ID)
	if s := vrEffectiveStatus(tk, slots[0], mustTime("2026-11-14T17:05:00+01:00")); s != vrBooked {
		t.Errorf("inside the grace: %s", s)
	}
	if s := vrEffectiveStatus(tk, slots[0], mustTime("2026-11-14T17:06:00+01:00")); s != vrNoShow {
		t.Errorf("past the grace: %s", s)
	}
	tk.Manual = manualOn
	if s := vrEffectiveStatus(tk, slots[0], mustTime("2026-11-14T18:00:00+01:00")); s != vrBooked {
		t.Errorf("staff on: %s", s)
	}
}

func TestVrShift(t *testing.T) {
	slots := testVrSlots()
	moved := shiftVrSlots(slots, slots[1].StartsAt, 10)
	if !moved[0].StartsAt.Equal(slots[0].StartsAt) {
		t.Error("an earlier slot moved")
	}
	if !moved[1].StartsAt.Equal(mustTime("2026-11-14T17:25:00+01:00")) || !moved[2].EndsAt.Equal(mustTime("2026-11-14T17:55:00+01:00")) {
		t.Errorf("shifted to %v / %v", moved[1].StartsAt, moved[2].EndsAt)
	}
}

/* ------------------------------------------------------------------ */

func draw(values ...int) intN {
	i := 0
	return func(n int) int {
		v := values[i%len(values)] % n
		i++
		return v
	}
}

func testTeam(id, challenge string, checkedIn bool) pitchTeam {
	return pitchTeam{ID: id, Challenge: challenge, Registered: true, Members: []pitchMember{{id + "-a", checkedIn}, {id + "-b", false}}}
}

var testJuries = []pitchJury{
	{Number: 1, Label: "Jurat 1", Room: "A1", Challenges: []string{"c1"}},
	{Number: 2, Label: "Jurat 2", Room: "A2", Challenges: []string{"c2", "c3"}},
}

func testPitch(team string, jury, position int) pitchSlot {
	return pitchSlot{
		Team:        team,
		Jury:        jury,
		Position:    position,
		ScheduledAt: mustTime("2026-11-15T09:00:00+01:00").Add(time.Duration(position-1) * 8 * time.Minute),
		Status:      pitchPending,
		Manual:      manualAuto,
	}
}

func withStatus(s pitchSlot, status string) pitchSlot {
	s.Status = status
	return s
}

func TestShuffleIsReplayable(t *testing.T) {
	if got := shuffle([]string{"a", "b", "c", "d"}, draw(0)); !slices.Equal(got, []string{"b", "c", "d", "a"}) {
		t.Errorf("draw(0): %v", got)
	}
	if got := shuffle([]string{"a", "b", "c", "d"}, draw(3, 2, 1)); !slices.Equal(got, []string{"a", "b", "c", "d"}) {
		t.Errorf("draw(3,2,1): %v", got)
	}
}

func TestPitchJuryProblems(t *testing.T) {
	if p := pitchJuryProblems(testJuries); len(p) != 0 {
		t.Errorf("valid juries: %v", p)
	}
	if p := pitchJuryProblems(append(slices.Clone(testJuries), pitchJury{Number: 3, Challenges: []string{"c1"}})); len(p) != 1 {
		t.Errorf("a challenge in two juries: %v", p)
	}
	dup := testJuries[1]
	dup.Number = 1
	if p := pitchJuryProblems([]pitchJury{testJuries[0], dup}); len(p) != 1 {
		t.Errorf("a repeated number: %v", p)
	}
}

func TestPitchSchedule(t *testing.T) {
	teams := []pitchTeam{
		testTeam("t4", "c2", true), testTeam("t1", "c1", true), testTeam("t3", "c3", true),
		testTeam("t2", "c1", true), testTeam("t5", "", true), testTeam("t6", "c9", true),
		testTeam("t7", "c1", false), testTeam("t8", "c1", true),
	}
	teams[len(teams)-1].Registered = false
	slots, excluded := generatePitchSchedule(teams, testJuries, mustTime("2026-11-15T09:00:00+01:00"), 8, draw(0), nil)

	wantExcluded := []pitchExclusion{{"t5", "no-challenge"}, {"t6", "no-jury"}, {"t7", "no-checked-in"}, {"t8", "not-registered"}}
	if !slices.Equal(excluded, wantExcluded) {
		t.Errorf("excluded %v", excluded)
	}
	var got []string
	for _, s := range slots {
		got = append(got, fmt.Sprintf("%s/%d/%d", s.Team, s.Jury, s.Position))
	}
	if !slices.Equal(got, []string{"t2/1/1", "t1/1/2", "t4/2/1", "t3/2/2"}) {
		t.Errorf("schedule %v", got)
	}
	if !slots[1].ScheduledAt.Equal(mustTime("2026-11-15T09:08:00+01:00")) || !slots[2].ScheduledAt.Equal(mustTime("2026-11-15T09:00:00+01:00")) {
		t.Error("turns are not 8 minutes apart, or juries do not run in parallel")
	}
}

func TestPitchAhead(t *testing.T) {
	slots := []pitchSlot{
		withStatus(testPitch("a", 1, 1), pitchDone), withStatus(testPitch("b", 1, 2), pitchSkipped),
		testPitch("c", 1, 3), testPitch("d", 1, 4), testPitch("x", 2, 1), testPitch("y", 2, 2),
	}
	for team, want := range map[string]int{"c": 0, "d": 1, "y": 1, "nobody": 0} {
		if got := pitchAhead(slots, team); got != want {
			t.Errorf("%s: %d ahead, want %d", team, got, want)
		}
	}
}

func TestPitchEstimate(t *testing.T) {
	fresh := []pitchSlot{testPitch("a", 1, 1), testPitch("b", 1, 2), testPitch("c", 1, 3)}
	if got := pitchEstimate(fresh, "c", mustTime("2026-11-15T07:00:00+01:00"), 8); !got.Equal(mustTime("2026-11-15T09:16:00+01:00")) {
		t.Errorf("before the start: %v", got)
	}

	late := slices.Clone(fresh)
	late[0] = withStatus(late[0], pitchDone)
	late[0].StartedAt = mustTime("2026-11-15T09:10:00+01:00")
	now := mustTime("2026-11-15T09:12:00+01:00")
	b, c := pitchEstimate(late, "b", now, 8), pitchEstimate(late, "c", now, 8)
	if !b.Equal(mustTime("2026-11-15T09:18:00+01:00")) || !c.Equal(mustTime("2026-11-15T09:26:00+01:00")) {
		t.Errorf("running late: b %v, c %v", b, c)
	}
	if pitchOnTime(late[2], c, 5*time.Minute) || pitchOnTime(late[1], b, 5*time.Minute) || !pitchOnTime(late[1], b, 10*time.Minute) {
		t.Error("on-time against the tolerance")
	}

	stage := []pitchSlot{withStatus(testPitch("a", 1, 1), pitchDone), testPitch("b", 1, 2)}
	stage[0].StartedAt = mustTime("2026-11-15T09:00:00+01:00")
	if got := pitchEstimate(stage, "a", mustTime("2026-11-15T09:30:00+01:00"), 8); !got.Equal(stage[0].StartedAt) {
		t.Errorf("a team on stage: %v", got)
	}
	if got := pitchEstimate(stage, "b", mustTime("2026-11-15T09:20:00+01:00"), 8); !got.Equal(mustTime("2026-11-15T09:20:00+01:00")) {
		t.Errorf("running over: %v", got)
	}
	if got := pitchEstimate(stage, "nobody", now, 8); !got.IsZero() {
		t.Errorf("unknown team: %v", got)
	}
}

func TestDecidePitchScan(t *testing.T) {
	slots := []pitchSlot{
		withStatus(testPitch("a", 1, 1), pitchDone), testPitch("b", 1, 2),
		testPitch("c", 1, 3), withStatus(testPitch("s", 1, 4), pitchSkipped),
	}
	base := pitchScanInput{Published: true, Slots: slots, Team: "b", Jury: 1}
	cases := []struct {
		name string
		edit func(*pitchScanInput)
		want string
	}{
		{"next in line: any member starts the turn", func(*pitchScanInput) {}, "recorded"},
		{"not published", func(in *pitchScanInput) { in.Published = false }, "not-published"},
		{"no team", func(in *pitchScanInput) { in.Team = "" }, "no-team"},
		{"team without a turn", func(in *pitchScanInput) { in.Team = "z" }, "no-team"},
		{"wrong jury", func(in *pitchScanInput) { in.Jury = 2 }, "wrong-jury"},
		{"another member once started", func(in *pitchScanInput) { in.Team = "a" }, "joined"},
		{"the same member again", func(in *pitchScanInput) { in.Team, in.Scanned = "a", true }, "already"},
		{"skipped", func(in *pitchScanInput) { in.Team = "s" }, "skipped"},
		{"not yet", func(in *pitchScanInput) { in.Team = "c" }, "not-yet"},
	}
	for _, c := range cases {
		in := base
		c.edit(&in)
		if got := decidePitchScan(in); got != c.want {
			t.Errorf("%s: got %s, want %s", c.name, got, c.want)
		}
	}
}

func TestDecidePitchScanSwitches(t *testing.T) {
	b, c := testPitch("b", 1, 2), testPitch("c", 1, 3)
	b.Manual, c.Manual = manualOn, manualOff
	slots := []pitchSlot{testPitch("a", 1, 1), b, c}
	scan := func(team string, jury int, slots []pitchSlot) string {
		return decidePitchScan(pitchScanInput{Published: true, Slots: slots, Team: team, Jury: jury})
	}
	if got := scan("b", 1, slots); got != "recorded" {
		t.Errorf("on skips the wait: %s", got)
	}
	if got := scan("b", 2, slots); got != "wrong-jury" {
		t.Errorf("on keeps the jury: %s", got)
	}
	if got := scan("a", 1, slots); got != "recorded" {
		t.Errorf("first in line: %s", got)
	}
	alone := c
	alone.Position = 1
	if got := scan("c", 1, []pitchSlot{alone}); got != "forced-off" {
		t.Errorf("off: %s", got)
	}
}

// A turn holding its jury is flagged after the margin and moved on after the
// longer one; only the head of each queue, never a team on hold.
func TestPitchOverdue(t *testing.T) {
	a, b := withStatus(testPitch("a", 1, 1), pitchDone), testPitch("b", 1, 2)
	a.StartedAt = mustTime("2026-11-15T09:05:00+01:00")
	slots := []pitchSlot{a, b, testPitch("c", 1, 3), testPitch("x", 2, 1)}
	teams := func(now string, after time.Duration, slots []pitchSlot) []string {
		var out []string
		for _, l := range pitchOverdue(slots, mustTime(now), 8, after) {
			out = append(out, l.Team)
		}
		return out
	}
	// b is due at 09:13 (a ran late), x at 09:00.
	if got := pitchDue(slots, "b", 8); !got.Equal(mustTime("2026-11-15T09:13:00+01:00")) {
		t.Errorf("due %v", got)
	}
	if got := teams("2026-11-15T09:04:00+01:00", 5*time.Minute, slots); len(got) != 0 {
		t.Errorf("within the margin: %v", got)
	}
	if got := teams("2026-11-15T09:19:00+01:00", 5*time.Minute, slots); !slices.Equal(got, []string{"b", "x"}) {
		t.Errorf("past the margin: %v", got)
	}
	if got := teams("2026-11-15T09:19:00+01:00", 10*time.Minute, slots); !slices.Equal(got, []string{"x"}) {
		t.Errorf("past the automatic margin: %v", got)
	}
	held := slices.Clone(slots)
	held[1].Manual = manualOff
	if got := teams("2026-11-15T09:30:00+01:00", 5*time.Minute, held); !slices.Equal(got, []string{"x"}) {
		t.Errorf("a team on hold is waited for: %v", got)
	}
}

func TestPitchQueueAlerts(t *testing.T) {
	before := []pitchSlot{
		testPitch("a", 1, 1), testPitch("b", 1, 2), testPitch("c", 1, 3), testPitch("d", 1, 4),
		testPitch("x", 2, 1), testPitch("y", 2, 2),
	}
	after := slices.Clone(before)
	after[0] = withStatus(after[0], pitchDone)
	if got := pitchQueueAlerts(before, after); !slices.Equal(got, []pitchQueueAlert{{"b", 0}, {"c", 1}}) {
		t.Errorf("after a: %v", got)
	}
	if got := pitchQueueAlerts(after, after); len(got) != 0 {
		t.Errorf("nothing changed: %v", got)
	}
	skipTwo := slices.Clone(after)
	skipTwo[1], skipTwo[2] = withStatus(skipTwo[1], pitchSkipped), withStatus(skipTwo[2], pitchSkipped)
	if got := pitchQueueAlerts(after, skipTwo); !slices.Equal(got, []pitchQueueAlert{{"d", 0}}) {
		t.Errorf("straight to none: %v", got)
	}
}

func TestRebalancePitch(t *testing.T) {
	slots := []pitchSlot{
		withStatus(testPitch("a", 1, 1), pitchDone), testPitch("b", 1, 2),
		testPitch("x", 2, 1), testPitch("y", 2, 2), testPitch("z", 2, 3),
	}
	teamChallenge := map[string]string{"a": "c1", "b": "c1", "x": "c2", "y": "c2", "z": "c3"}
	start := mustTime("2026-11-15T09:00:00+01:00")
	run := func(juries ...pitchJury) pitchRebalance {
		return rebalancePitch(slots, juries, teamChallenge, start, 8)
	}
	layout := func(r pitchRebalance) []string {
		var out []string
		for _, s := range r.Slots {
			out = append(out, fmt.Sprintf("%s/%d/%d", s.Team, s.Jury, s.Position))
		}
		return out
	}

	three := run(pitchJury{Number: 1, Challenges: []string{"c1"}}, pitchJury{Number: 2, Challenges: []string{"c2"}}, pitchJury{Number: 3, Challenges: []string{"c3"}})
	if !three.OK || !slices.Equal(three.Moved, []string{"z"}) || !slices.Equal(layout(three), []string{"a/1/1", "b/1/2", "x/2/1", "y/2/2", "z/3/1"}) {
		t.Errorf("a third jury: %+v %v", three, layout(three))
	}
	if !three.Slots[4].ScheduledAt.Equal(start) || slots[4].Jury != 2 {
		t.Error("a new jury starts at the start, and the input stays as it was")
	}

	one := run(pitchJury{Number: 1, Challenges: []string{"c1", "c2", "c3"}})
	if !one.OK || !slices.Equal(layout(one), []string{"a/1/1", "b/1/2", "x/1/3", "y/1/4", "z/1/5"}) {
		t.Errorf("one jury: %v", layout(one))
	}
	if !one.Slots[4].ScheduledAt.Equal(mustTime("2026-11-15T09:32:00+01:00")) || !one.Slots[0].ScheduledAt.Equal(slots[0].ScheduledAt) {
		t.Error("pending turns replanned from the jury's first; presented ones untouched")
	}

	if r := run(pitchJury{Number: 2, Challenges: []string{"c1", "c2", "c3"}}); r.OK || r.Reason != "challenge-started" || r.Challenge != "c1" {
		t.Errorf("started: %+v", r)
	}
	if r := run(pitchJury{Number: 1, Challenges: []string{"c1", "c2"}}); r.OK || r.Reason != "unassigned-challenge" || r.Challenge != "c3" {
		t.Errorf("orphan: %+v", r)
	}
	if r := run(pitchJury{Number: 1, Challenges: []string{"c1", "c2"}}, pitchJury{Number: 2, Challenges: []string{"c2", "c3"}}); r.OK || r.Reason != "jury-problems" {
		t.Errorf("twice: %+v", r)
	}
}

func TestMovePitchSlot(t *testing.T) {
	slots := []pitchSlot{
		withStatus(testPitch("a", 1, 1), pitchDone), testPitch("b", 1, 2), testPitch("c", 1, 3),
		testPitch("x", 2, 1), testPitch("y", 2, 2),
	}
	start := mustTime("2026-11-15T09:00:00+01:00")
	layout := func(s []pitchSlot) []string {
		var out []string
		for _, p := range s {
			out = append(out, fmt.Sprintf("%s/%d/%d", p.Team, p.Jury, p.Position))
		}
		return out
	}

	end := movePitchSlot(slots, "b", 1, math.MaxInt32, 8, start)
	if !slices.Equal(layout(end), []string{"a/1/1", "b/1/3", "c/1/2", "x/2/1", "y/2/2"}) {
		t.Errorf("to the end: %v", layout(end))
	}
	if !end[2].ScheduledAt.Equal(mustTime("2026-11-15T09:08:00+01:00")) {
		t.Errorf("c replanned to 09:08, got %v", end[2].ScheduledAt)
	}

	across := movePitchSlot(slots, "c", 2, 1, 8, start)
	if !slices.Equal(layout(across), []string{"a/1/1", "b/1/2", "c/2/1", "x/2/2", "y/2/3"}) {
		t.Errorf("to another jury: %v", layout(across))
	}
	if slots[2].Jury != 1 {
		t.Error("the input changed")
	}
	if got := movePitchSlot(slots, "nobody", 1, 1, 8, start); !slices.Equal(layout(got), layout(slots)) {
		t.Error("an unknown team moved something")
	}
}

func TestPitchAheadOneTeams(t *testing.T) {
	before := []pitchSlot{testPitch("a", 1, 1), testPitch("b", 1, 2), testPitch("c", 1, 3), testPitch("x", 2, 1), testPitch("y", 2, 2)}
	after := slices.Clone(before)
	after[0] = withStatus(after[0], pitchDone)
	// b reaches none ahead (the page says so, no email); c reaches one.
	if got := pitchAheadOneTeams(before, after); !slices.Equal(got, []string{"c"}) {
		t.Errorf("got %v", got)
	}
	if got := pitchAheadOneTeams(after, after); len(got) != 0 {
		t.Errorf("nothing changed, got %v", got)
	}
}

func TestPitchTurnEmail(t *testing.T) {
	base := pitchTurnEmail{
		mailShell: mailShell{Event: "Datathon FME", AppURL: "https://datathon.cat", Contact: "x@aed.cat"},
		Name:      "Mar", TeamName: "Els Bayesians",
		Jury: "Jurat 2", Room: "A2", Day: "diumenge", Time: "14:24",
	}
	render := func(data pitchTurnEmail) (string, string) {
		data = renderPitchTurnSubject(data)
		html, err := renderEmail("pitch_turn", data)
		if err != nil {
			t.Fatal(err)
		}
		return data.Subject, html
	}
	contains := func(html, want string) bool {
		return strings.Contains(html, want) || strings.Contains(html, strings.ReplaceAll(want, "'", "&#39;"))
	}

	published := base
	published.Kind = notifyPublished
	subject, html := render(published)
	if !strings.HasPrefix(subject, "Datathon FME: ") {
		t.Errorf("subject %q does not start with the event, as every other message does", subject)
	}
	for _, want := range []string{"Hola Mar,", "Els Bayesians", "Jurat 2", "(A2)", "diumenge", "14:24", "el seu QR", "/teams", "Veure l'equip"} {
		if !contains(html, want) {
			t.Errorf("published email misses %q", want)
		}
	}

	ahead := base
	ahead.Kind = notifyAhead1
	_, html = render(ahead)
	for _, want := range []string{"Només queda", "1 grup", "Els Bayesians", "el seu QR"} {
		if !contains(html, want) {
			t.Errorf("ahead1 email misses %q", want)
		}
	}
	if strings.Contains(html, "14:24") {
		t.Error("the one-left email should not repeat the planned time")
	}

	nameless := base
	nameless.Name = ""
	nameless.Kind = notifyPublished
	if _, html := render(nameless); !strings.Contains(html, "Hola,") {
		t.Error("somebody with no name is greeted with just Hola,")
	}
}

func TestVrOpenSlotsTable(t *testing.T) {
	slots := testVrSlots()
	early := mustTime("2026-11-14T16:00:00+01:00")
	cancelled := vrTicket{UID: "b", Slot: slots[0].ID, Seat: 2, Status: vrCancelled, Manual: manualAuto}
	table := vrOpenSlots(slots, []vrTicket{testTicket(slots[0].ID), cancelled}, early)
	if len(table) != 3 || table[0].Free != 15 || table[1].Free != 16 {
		t.Errorf("free seats wrong: %+v", table)
	}
	off := slices.Clone(slots)
	off[1].Manual = manualOff
	if got := vrOpenSlots(off, nil, mustTime("2026-11-14T17:00:00+01:00")); len(got) != 1 || got[0].Slot.ID != slots[2].ID {
		t.Error("started and switched-off slots should be left out")
	}
}

func TestVrChooseSlot(t *testing.T) {
	slots := testVrSlots()
	early := mustTime("2026-11-14T16:00:00+01:00")
	if c := chooseVrSlot(slots, nil, "u1", slots[1].ID, early); c.Kind != "assigned" || c.Seat != 1 || c.Slot.ID != slots[1].ID {
		t.Errorf("new ticket: %+v", c)
	}
	mine := testTicket(slots[0].ID)
	mine.Seat = 3
	if c := chooseVrSlot(slots, []vrTicket{mine}, "u1", slots[2].ID, early); c.Kind != "moved" || c.Seat != 1 {
		t.Errorf("move: %+v", c)
	}
	if c := chooseVrSlot(slots, []vrTicket{mine}, "u1", slots[0].ID, early); c.Kind != "same" {
		t.Errorf("same slot: %s", c.Kind)
	}
	for _, status := range []string{vrCheckedIn, vrCancelled, vrNoShow} {
		used := testTicket(slots[0].ID)
		used.Status = status
		if c := chooseVrSlot(slots, []vrTicket{used}, "u1", slots[1].ID, early); c.Kind != "fixed" {
			t.Errorf("%s: %s", status, c.Kind)
		}
	}
	if c := chooseVrSlot(slots, []vrTicket{testTicket(slots[0].ID)}, "u1", slots[2].ID, mustTime("2026-11-14T17:01:00+01:00")); c.Kind != "fixed" {
		t.Error("a ticket whose slot started cannot move")
	}
	if c := chooseVrSlot(slots, nil, "u1", slots[0].ID, mustTime("2026-11-14T17:00:00+01:00")); c.Kind != "unavailable" {
		t.Error("a slot at its start is past")
	}
	if c := chooseVrSlot(slots, nil, "u1", "nope", early); c.Kind != "unavailable" {
		t.Error("unknown slot")
	}
}

// The slot you picked is full: refused, and the ticket you had stays put.
func TestVrChooseFullSlotKeepsTicket(t *testing.T) {
	slots := testVrSlots()
	early := mustTime("2026-11-14T16:00:00+01:00")
	var tickets []vrTicket
	for i := 1; i <= vrSeats; i++ {
		tickets = append(tickets, vrTicket{UID: fmt.Sprintf("f%d", i), Slot: slots[1].ID, Seat: i, Status: vrBooked, Manual: manualAuto})
	}
	mine := testTicket(slots[0].ID)
	if c := chooseVrSlot(slots, append(tickets, mine), "u1", slots[1].ID, early); c.Kind != "full" {
		t.Errorf("got %s", c.Kind)
	}
	if c := chooseVrSlot(slots, tickets, "new", slots[1].ID, early); c.Kind != "full" {
		t.Errorf("new person: %s", c.Kind)
	}
}

// TestVrConcurrentChoices: 200 people pick an hour at once, most of them the
// same popular slot, and a quarter of those already holding a seat move it at
// the same time. Same in-memory store as TestVrConcurrentRequests: one writer
// at a time, unique (slot, seat) and one ticket per person. A move is one
// write, so it either lands or leaves the ticket where it was.
func TestVrConcurrentChoices(t *testing.T) {
	slots := testVrSlots()
	now := mustTime("2026-11-14T16:00:00+01:00")

	var mu sync.Mutex
	var tickets []vrTicket
	write := func(tk vrTicket) error {
		mu.Lock()
		defer mu.Unlock()
		idx := -1
		for i, existing := range tickets {
			if existing.UID == tk.UID {
				idx = i
				continue
			}
			if existing.Slot == tk.Slot && existing.Seat == tk.Seat && vrHoldsSeat(existing.Status) {
				return fmt.Errorf("idx_vr_tickets_seat")
			}
		}
		if idx >= 0 {
			tickets[idx] = tk
		} else {
			tickets = append(tickets, tk)
		}
		return nil
	}
	snapshot := func() []vrTicket {
		mu.Lock()
		defer mu.Unlock()
		return slices.Clone(tickets)
	}
	choose := func(uid, slot string) {
		for attempt := 0; attempt < 50; attempt++ {
			c := chooseVrSlot(slots, snapshot(), uid, slot, now)
			if c.Kind != "assigned" && c.Kind != "moved" {
				return
			}
			if write(vrTicket{UID: uid, Slot: c.Slot.ID, Seat: c.Seat, Status: vrBooked, Manual: manualAuto}) == nil {
				return
			}
		}
	}

	var wg sync.WaitGroup
	for n := 0; n < 200; n++ {
		uid := fmt.Sprintf("u%d", n)
		// Most want the middle slot; the rest spread out.
		want := slots[1].ID
		if n%3 == 0 {
			want = slots[n%len(slots)].ID
		}
		wg.Add(1)
		go func() {
			defer wg.Done()
			choose(uid, want)
			if n%4 == 0 {
				// Then changes their mind, racing everybody else.
				choose(uid, slots[(n/4)%len(slots)].ID)
			}
		}()
	}
	wg.Wait()

	assertNoOverbooking(t, slots, tickets)
	if len(tickets) > 3*vrSeats {
		t.Errorf("%d tickets for %d seats", len(tickets), 3*vrSeats)
	}
	held := 0
	for _, s := range vrOpenSlots(slots, tickets, now) {
		held += vrSeats - s.Free
	}
	if held != len(tickets) {
		t.Errorf("table says %d seats held, store has %d tickets", held, len(tickets))
	}
}

func TestStaffChangeRefusedWhenChangedMeanwhile(t *testing.T) {
	slots := testVrSlots()
	shown := seen{Slot: slots[0].ID, Status: vrBooked, Manual: manualAuto}
	during := mustTime("2026-11-14T17:02:00+01:00")
	moved, forced, used := testTicket(slots[1].ID), testTicket(slots[0].ID), testTicket(slots[0].ID)
	forced.Manual, used.Status = manualOn, vrCheckedIn
	cases := []struct {
		name string
		got  bool
		want bool
	}{
		{"as shown", vrTicketChanged(shown, testTicket(slots[0].ID), &slots[0], during), false},
		{"moved", vrTicketChanged(shown, moved, &slots[1], during), true},
		{"forced on", vrTicketChanged(shown, forced, &slots[0], during), true},
		{"checked in", vrTicketChanged(shown, used, &slots[0], during), true},
		// The screen shows the effective status: past the grace it read no-show.
		{"late, shown booked", vrTicketChanged(shown, testTicket(slots[0].ID), &slots[0], mustTime("2026-11-14T17:06:00+01:00")), true},
		{"late, shown no-show", vrTicketChanged(seen{Slot: slots[0].ID, Status: vrNoShow, Manual: manualAuto}, testTicket(slots[0].ID), &slots[0], mustTime("2026-11-14T17:06:00+01:00")), false},
		{"slot as shown", vrSlotChanged(seen{Manual: manualAuto}, slots[0]), false},
		{"slot switched", vrSlotChanged(seen{Manual: manualOff}, slots[0]), true},
	}
	pitch := seen{Jury: 1, Status: pitchPending, Manual: manualAuto}
	skipped, held := testPitch("a", 1, 2), testPitch("a", 1, 2)
	skipped.Status, held.Manual = pitchSkipped, manualOff
	cases = append(cases, []struct {
		name string
		got  bool
		want bool
	}{
		{"turn as shown", pitchSlotChanged(pitch, testPitch("a", 1, 2)), false},
		// Moving up the queue because another team went is not a change to this one.
		{"turn moved up", pitchSlotChanged(pitch, testPitch("a", 1, 1)), false},
		{"turn skipped", pitchSlotChanged(pitch, skipped), true},
		{"turn on hold", pitchSlotChanged(pitch, held), true},
		{"turn in another jury", pitchSlotChanged(pitch, testPitch("a", 2, 1)), true},
	}...)
	for _, c := range cases {
		if c.got != c.want {
			t.Errorf("%s: got %v, want %v", c.name, c.got, c.want)
		}
	}
}

func TestPitchWindowOpen(t *testing.T) {
	opens, closes := mustTime("2026-11-15T09:00:00+01:00"), mustTime("2026-11-15T12:00:00+01:00")
	cases := []struct {
		name   string
		manual string
		opens  time.Time
		now    string
		want   bool
	}{
		{"before it opens", manualAuto, opens, "2026-11-15T08:59:00+01:00", false},
		{"when it opens", manualAuto, opens, "2026-11-15T09:00:00+01:00", true},
		{"a minute before closing", manualAuto, opens, "2026-11-15T11:59:00+01:00", true},
		{"when it closes", manualAuto, opens, "2026-11-15T12:00:00+01:00", false},
		{"no opening: open from the start", manualAuto, time.Time{}, "2026-11-01T10:00:00+01:00", true},
		{"staff keep it open", manualOn, opens, "2026-11-15T12:30:00+01:00", true},
		{"staff close it early", manualOff, opens, "2026-11-15T10:00:00+01:00", false},
	}
	for _, c := range cases {
		if got := pitchWindowOpen(c.manual, c.opens, closes, mustTime(c.now)); got != c.want {
			t.Errorf("%s: got %v", c.name, got)
		}
	}
}

func TestPitchRequestSideMustExist(t *testing.T) {
	sides := []sideChallenge{{ID: "tukey", Name: "FME Tukey", Jury: 4}}
	for _, c := range []struct {
		request pitchRequest
		want    string
	}{
		{pitchRequest{}, ""},
		{pitchRequest{Sides: []string{"tukey"}}, ""},
		{pitchRequest{Sides: []string{"nope"}}, "unknown-side"},
		{pitchRequest{Sides: []string{"tukey", "tukey"}}, "unknown-side"},
	} {
		if got := pitchRequestProblem(c.request, sides); got != c.want {
			t.Errorf("%+v: got %q, want %q", c.request, got, c.want)
		}
	}
}

func TestPitchRequestChangedByAnotherMember(t *testing.T) {
	shown := pitchRequest{Sides: []string{"tukey"}}
	same := &pitchRequest{Sides: []string{"tukey"}}
	if pitchRequestChanged(true, shown, same) {
		t.Error("the same answers are no change")
	}
	if !pitchRequestChanged(true, shown, &pitchRequest{}) || !pitchRequestChanged(true, shown, &pitchRequest{Sides: []string{"tukey", "tinybird"}}) {
		t.Error("other answers are a change")
	}
	if !pitchRequestChanged(true, shown, nil) {
		t.Error("withdrawn meanwhile is a change")
	}
	// Two members asking for it at once: the second saw no ticket, and now there is one.
	if pitchRequestChanged(false, pitchRequest{}, nil) || !pitchRequestChanged(false, pitchRequest{}, same) {
		t.Error("asking for a ticket somebody else just asked for is a change")
	}
}

func TestSeededDrawMatchesTheWeb(t *testing.T) {
	draws := func(seed uint32, ns ...int) []int {
		r := seededIntN(seed)
		out := make([]int, len(ns))
		for i, n := range ns {
			out[i] = r(n)
		}
		return out
	}
	if got := draws(42, 1000, 1000, 1000, 1000, 7, 129); !slices.Equal(got, []int{601, 448, 852, 669, 1, 67}) {
		t.Errorf("seed 42: %v", got)
	}
	if got := draws(0, 1000, 1000, 1000); !slices.Equal(got, []int{266, 0, 223}) {
		t.Errorf("seed 0: %v", got)
	}
	if got := draws(4294967295, 1000, 1000, 1000); !slices.Equal(got, []int{896, 189, 715}) {
		t.Errorf("seed max: %v", got)
	}
}

func TestPitchScheduleBlocks(t *testing.T) {
	asked := func(id string, sides ...string) pitchTeam {
		team := testTeam(id, "c1", true)
		team.Request = &pitchRequest{Sides: sides}
		return team
	}
	teams := []pitchTeam{
		asked("a"), asked("b"), asked("c", "tinybird"), asked("d", "tukey"),
		asked("e"), asked("f", "tukey"), asked("g"), asked("h", "tinybird", "tukey"),
	}
	sides := []sideChallenge{{"tukey", "FME Tukey", 4}, {"tinybird", "Tinybird", 5}}
	juries := []pitchJury{{Number: 1, Challenges: []string{"c1"}}}
	order := func(seed uint32) []string {
		slots, _ := generatePitchSchedule(teams, juries, mustTime("2026-11-15T14:00:00+01:00"), 6, seededIntN(seed), sides)
		var out []string
		for _, s := range slots {
			out = append(out, s.Team)
		}
		return out
	}
	got := order(7)
	// Block 0 (tukey) first, block 1 (tinybird) next, "rest" last — a team
	// naming both goes by tukey, the first of the two in the list.
	tukeyAt := slices.Index(got, "d")
	tinybirdAt := slices.Index(got, "c")
	restAt := slices.IndexFunc(got, func(id string) bool { return id == "a" || id == "b" || id == "e" || id == "g" })
	if !(tukeyAt < tinybirdAt && tinybirdAt < restAt) {
		t.Errorf("blocks out of order: %v", got)
	}
	if hAt := slices.Index(got, "h"); hAt > tinybirdAt {
		t.Errorf("team naming both sides should go with tukey (first block): %v", got)
	}
}

func TestAppendPitchSlot(t *testing.T) {
	slots := []pitchSlot{testPitch("a", 1, 1), testPitch("b", 1, 2), testPitch("x", 2, 1)}
	after := appendPitchSlot(slots, "late", 1, 6, mustTime("2026-11-15T14:00:00+01:00"))
	late := after[len(after)-1]
	if late.Position != 3 || late.ScheduledAt.Sub(slots[0].ScheduledAt) != 12*time.Minute || late.Status != pitchPending {
		t.Errorf("late: %+v", late)
	}
	alone := appendPitchSlot(nil, "late", 3, 6, mustTime("2026-11-15T14:00:00+01:00"))[0]
	if alone.Position != 1 || !alone.ScheduledAt.Equal(mustTime("2026-11-15T14:00:00+01:00")) {
		t.Errorf("alone: %+v", alone)
	}
}

func testExtra(team string, jury, position int, kind string) pitchExtraSlot {
	s := testPitch(team, jury, position)
	return pitchExtraSlot{Kind: kind, Team: s.Team, Jury: s.Jury, Position: s.Position, ScheduledAt: s.ScheduledAt, Status: s.Status, Manual: s.Manual}
}

func queueOrder(q []pitchSlot) []string {
	var out []string
	for _, s := range q {
		out = append(out, fmt.Sprintf("%s/%d", s.Team, s.Position))
	}
	return out
}

func TestPitchJuryQueue(t *testing.T) {
	main := []pitchSlot{testPitch("b", 1, 2), testPitch("a", 1, 1), testPitch("x", 2, 1)}
	extra := []pitchExtraSlot{testExtra("p", 1, 1, extraPromoted), testExtra("m", 4, 2, extraSide), testExtra("n", 4, 1, extraSide)}
	if got := queueOrder(pitchJuryQueue(main, extra, 1)); !slices.Equal(got, []string{"a/1", "b/2", "p/3"}) {
		t.Errorf("jury 1: %v", got)
	}
	if got := queueOrder(pitchJuryQueue(main, extra, 4)); !slices.Equal(got, []string{"n/1", "m/2"}) {
		t.Errorf("jury 4: %v", got)
	}
	if got := pitchAhead(pitchJuryQueue(main, extra, 1), "p"); got != 2 {
		t.Errorf("ahead of p: %d", got)
	}
	if got := pitchQueueJuries(main, extra); !slices.Equal(got, []int{1, 2, 4}) {
		t.Errorf("juries %v", got)
	}
}

func TestNextExtraAt(t *testing.T) {
	now := mustTime("2026-11-15T15:00:00+01:00")
	if got := nextExtraAt(nil, now, 6, 6); !got.Equal(mustTime("2026-11-15T15:06:00+01:00")) {
		t.Errorf("empty queue: %v", got)
	}
	queue := []pitchSlot{testPitch("a", 1, 1)}
	queue[0].ScheduledAt = mustTime("2026-11-15T16:00:00+01:00")
	if got := nextExtraAt(queue, now, 8, 6); !got.Equal(mustTime("2026-11-15T16:08:00+01:00")) {
		t.Errorf("after the last: %v", got)
	}
}

func TestPitchTurnsClash(t *testing.T) {
	at := func(v string, pending bool) pitchTurnTime {
		return pitchTurnTime{Jury: 1, At: mustTime(v), Pending: pending}
	}
	if !pitchTurnsClash([]pitchTurnTime{at("2026-11-15T15:00:00+01:00", true), at("2026-11-15T15:10:00+01:00", true)}, 6, 6) {
		t.Error("10 min apart with 6 + 6 is a clash")
	}
	if pitchTurnsClash([]pitchTurnTime{at("2026-11-15T15:00:00+01:00", true), at("2026-11-15T15:12:00+01:00", true)}, 6, 6) {
		t.Error("12 min apart is fine")
	}
	if pitchTurnsClash([]pitchTurnTime{at("2026-11-15T15:00:00+01:00", false), at("2026-11-15T15:05:00+01:00", false)}, 6, 6) {
		t.Error("two turns already over are history")
	}
}

func TestPitchTurnTimes(t *testing.T) {
	done := withStatus(testPitch("a", 1, 1), pitchDone)
	done.StartedAt = mustTime("2026-11-15T09:02:00+01:00")
	main := []pitchSlot{done, testPitch("t", 1, 2)}
	now := mustTime("2026-11-15T09:05:00+01:00")
	times := pitchTurnTimes(main, []pitchExtraSlot{testExtra("t", 4, 1, extraSide)}, "t", now, 8)
	if len(times) != 2 || times[0].Jury != 1 || !times[0].At.Equal(mustTime("2026-11-15T09:10:00+01:00")) ||
		times[1].Jury != 4 || !times[1].At.Equal(mustTime("2026-11-15T09:05:00+01:00")) {
		t.Fatalf("times %+v", times)
	}
	if !pitchTurnsClash(times, 8, 6) {
		t.Error("jury 4 would have them in two rooms at once")
	}
	skipped := testExtra("t", 4, 1, extraSide)
	skipped.Status = pitchSkipped
	if got := pitchTurnTimes(main, []pitchExtraSlot{skipped}, "t", now, 8); len(got) != 1 {
		t.Errorf("a skipped turn still counts: %+v", got)
	}
}

// The draw at the event's size: 129 teams over the
// three challenge rooms, some opting for a side challenge, for many seeds. Each
// team presents once, each room runs 6-minute turns (5 + 1) back to back from
// pitchStart with no two at the same time, side challenge teams go first, and
// a seed always gives the same order.
func TestPitchScheduleAtTheEventSize(t *testing.T) {
	juries := []pitchJury{
		{Number: 1, Challenges: []string{"qualcomm"}},
		{Number: 2, Challenges: []string{"tinybird"}},
		{Number: 3, Challenges: []string{"aed"}},
	}
	challenges := []string{"qualcomm", "tinybird", "aed"}
	sides := []string{"", "", "", "tukey", "tinybird"}
	var teams []pitchTeam
	for i := 0; i < 129; i++ {
		team := testTeam(fmt.Sprintf("t%03d", i), challenges[i*7%3], true)
		side := sides[i%len(sides)]
		request := pitchRequest{}
		if side != "" {
			request.Sides = []string{side}
		}
		team.Request = &request
		teams = append(teams, team)
	}
	key := func(slots []pitchSlot) string {
		var b strings.Builder
		for _, s := range slots {
			fmt.Fprintf(&b, "%s/%d/%d/%s ", s.Team, s.Jury, s.Position, s.ScheduledAt.Format(time.RFC3339))
		}
		return b.String()
	}

	for seed := uint32(1); seed <= 25; seed++ {
		slots, excluded := generatePitchSchedule(teams, juries, pitchStart, pitchMinutesPerTeam, seededIntN(seed), sideChallengeDefaults)
		if len(excluded) != 0 || len(slots) != len(teams) {
			t.Fatalf("seed %d: %d placed, %d left out", seed, len(slots), len(excluded))
		}
		seen := map[string]bool{}
		at := map[string]bool{}
		byJury := map[int][]pitchSlot{}
		for _, s := range slots {
			if seen[s.Team] {
				t.Errorf("seed %d: %s presents twice", seed, s.Team)
			}
			seen[s.Team] = true
			when := fmt.Sprintf("%d@%s", s.Jury, s.ScheduledAt)
			if at[when] {
				t.Errorf("seed %d: two turns in jury %d at %s", seed, s.Jury, s.ScheduledAt)
			}
			at[when] = true
			byJury[s.Jury] = append(byJury[s.Jury], s)
		}
		for jury, queue := range byJury {
			slices.SortFunc(queue, func(a, b pitchSlot) int { return a.Position - b.Position })
			sideDone := false
			for i, s := range queue {
				if s.Position != i+1 {
					t.Errorf("seed %d, jury %d: position %d at index %d", seed, jury, s.Position, i)
				}
				want := pitchStart.Add(time.Duration(i*pitchMinutesPerTeam) * time.Minute)
				if !s.ScheduledAt.Equal(want) {
					t.Errorf("seed %d, jury %d: turn %d at %s, want %s", seed, jury, s.Position, s.ScheduledAt, want)
				}
				var side string
				for _, team := range teams {
					if team.ID == s.Team && len(team.Request.Sides) > 0 {
						side = team.Request.Sides[0]
					}
				}
				if side == "" {
					sideDone = true
				} else if sideDone {
					t.Errorf("seed %d, jury %d: side challenge team %s after one without", seed, jury, s.Team)
				}
			}
		}
		again, _ := generatePitchSchedule(teams, juries, pitchStart, pitchMinutesPerTeam, seededIntN(seed), sideChallengeDefaults)
		if key(again) != key(slots) {
			t.Errorf("seed %d does not replay", seed)
		}
	}
	if pitchMinutesPerTeam != 6 {
		t.Errorf("a turn is 5 minutes plus 1 to change over, got %d", pitchMinutesPerTeam)
	}
}

func TestChallengeFollowJury(t *testing.T) {
	juries := []pitchJury{
		{Number: 1, Challenges: []string{"c1"}},
		{Number: 2, Challenges: []string{"c2", "c3"}},
	}
	at := func(jury int, status string) *pitchSlot {
		return &pitchSlot{Team: "a", Jury: jury, Position: 2, Status: status}
	}
	cases := []struct {
		name      string
		slot      *pitchSlot
		challenge string
		want      int
	}{
		{"pending: moves", at(1, pitchPending), "c2", 2},
		{"same jury: stays", at(2, pitchPending), "c3", 0},
		{"presented: history", at(1, pitchDone), "c2", 0},
		{"no jury hears it", at(1, pitchPending), "c9", 0},
		{"no turn yet", nil, "c2", 0},
	}
	for _, c := range cases {
		if got := challengeFollowJury(c.slot, juries, c.challenge); got != c.want {
			t.Errorf("%s: got %d, want %d", c.name, got, c.want)
		}
	}
}
