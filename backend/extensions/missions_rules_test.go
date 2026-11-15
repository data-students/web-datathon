package extensions

import (
	"testing"
	"time"
)

// The same cases as frontend/src/lib/missions/missions.test.ts, so the server
// and the screen cannot quietly disagree.

func set(ids ...string) map[string]bool {
	out := map[string]bool{}
	for _, id := range ids {
		out[id] = true
	}
	return out
}

func stateOf(states []missionState, id string) missionState {
	for _, s := range states {
		if s.ID == id {
			return s
		}
	}
	panic(id)
}

func TestMissionCatalogueMatchesTheEvent(t *testing.T) {
	madrid, err := time.LoadLocation("Europe/Madrid")
	if err != nil {
		t.Skip("no zone database:", err)
	}
	seen := map[string]bool{}
	for _, m := range missionCatalog {
		if seen[m.ID] {
			t.Errorf("duplicate mission %s", m.ID)
		}
		seen[m.ID] = true
		day := m.ScheduledAt.In(madrid).Format("2006-01-02")
		if day != "2026-11-14" && day != "2026-11-15" {
			t.Errorf("%s is on %s, outside the event", m.ID, day)
		}
	}
	if len(missionCatalog) != 11 {
		t.Errorf("expected the 11 missions of missions.ts, got %d", len(missionCatalog))
	}
}

func TestMissionStatusIsTheClockForEverybody(t *testing.T) {
	states := withMissionSettings(nil)
	before := mustTime("2026-11-14T11:45:00+01:00")
	after := mustTime("2026-11-14T12:15:00+01:00")
	checkin, github := stateOf(states, "checkin"), stateOf(states, "github")

	on, off := true, false
	opened, paused := github, github
	opened.Override, paused.Override = &on, &off

	cases := []struct {
		name string
		got  string
		want string
	}{
		{"first mission opens on time", missionStatus(checkin, set(), before), "open"},
		{"before its time", missionStatus(github, set(), before), "scheduled"},
		{"nothing done before it is needed", missionStatus(github, set(), after), "open"},
		{"after its time", missionStatus(github, set("checkin"), after), "open"},
		{"override opens early", missionStatus(opened, set(), before), "open"},
		{"paused", missionStatus(paused, set(), after), "inactive"},
		{"done wins over paused", missionStatus(paused, set("github"), after), "done"},
	}
	for _, c := range cases {
		if c.got != c.want {
			t.Errorf("%s: got %s, want %s", c.name, c.got, c.want)
		}
	}
}

func TestSettingsMoveAndOverride(t *testing.T) {
	moved := mustTime("2026-11-14T10:00:00+01:00")
	states := withMissionSettings(map[string]missionSetting{
		"github":   {ScheduledAt: moved},
		"xerrada1": {Override: "inactive"},
		"vr":       {Override: "auto"},
	})
	if !stateOf(states, "github").ScheduledAt.Equal(moved) {
		t.Error("a saved time must replace the catalogue's")
	}
	if g := stateOf(states, "xerrada1"); g.Override == nil || *g.Override {
		t.Error("inactive must pause the mission")
	}
	if stateOf(states, "vr").Override != nil {
		t.Error("auto must follow the clock")
	}
}

func TestDecideVisit(t *testing.T) {
	states := withMissionSettings(nil)
	early := mustTime("2026-11-14T08:00:00+01:00")
	later := mustTime("2026-11-14T12:15:00+01:00")
	none := set()

	cases := []struct{ got, want string }{
		{decideScan(states, none, "checkin", early), "scheduled"},
		{decideScan(states, none, "checkin", later), "recorded"},
		{decideScan(states, none, "github", later), "recorded"},
		{decideScan(states, none, "karaoke", later), "scheduled"},
		{decideScan(states, none, "nope", later), "inactive"},
		{decideScan(states, set("checkin"), "checkin", later), "already"},
		{
			decideScan(
				withMissionSettings(map[string]missionSetting{"github": {Override: "inactive"}}),
				set("checkin"), "github", later,
			),
			"inactive",
		},
	}
	for i, c := range cases {
		if c.got != c.want {
			t.Errorf("case %d: got %s, want %s", i, c.got, c.want)
		}
	}
}

func TestTiersAreFourSevenTen(t *testing.T) {
	for done, want := range map[int]string{0: "", 3: "", 4: "explorer", 6: "explorer", 7: "runner", 9: "runner", 10: "master", 11: "master", 15: "master"} {
		if got := missionTier(done); got != want {
			t.Errorf("%d done: got %q, want %q", done, got, want)
		}
	}
	// Only the catalogue counts: an old row for a dropped mission does not.
	if n := doneCount(set("checkin", "github", "challenges", missionPrize)); n != 2 {
		t.Errorf("doneCount counted %d", n)
	}
}

func TestPrizeStandOpensAtTheCeremonyUnlessStaffSayOtherwise(t *testing.T) {
	ceremony := mustTime("2026-11-15T10:00:00+01:00")
	before, after := ceremony.Add(-time.Minute), ceremony.Add(time.Minute)
	cases := []struct {
		name    string
		setting missionSetting
		now     time.Time
		want    bool
	}{
		{"no row: shut before the ceremony", missionSetting{}, before, false},
		{"no row: open from the ceremony", missionSetting{}, after, true},
		{"opened by hand", missionSetting{Override: "active"}, before, true},
		{"shut by hand", missionSetting{Override: "inactive"}, after, false},
		{"its own time", missionSetting{ScheduledAt: before.Add(-time.Hour)}, before, true},
	}
	for _, c := range cases {
		if got := prizeStandOpen(c.setting, ceremony, c.now); got != c.want {
			t.Errorf("%s: got %v", c.name, got)
		}
	}
}

func TestDecidePrize(t *testing.T) {
	cases := []struct {
		done                int
		talk, claimed, open bool
		want                string
	}{
		{3, true, false, true, "not-earned"},
		{4, true, false, true, "claimed"},
		{10, true, false, true, "claimed"},
		{10, true, false, false, "closed"},
		// Once only, and said even with the stand shut.
		{10, true, true, false, "already-claimed"},
		{10, true, true, true, "already-claimed"},
		// No talk, no prize at any level; the level is named first.
		{4, false, false, true, "needs-talk"},
		{10, false, false, true, "needs-talk"},
		{3, false, false, true, "not-earned"},
		{10, false, true, true, "already-claimed"},
	}
	for _, c := range cases {
		if got := decidePrize(c.done, c.talk, c.claimed, c.open); got != c.want {
			t.Errorf("%+v: got %s", c, got)
		}
	}
}

func TestPrizeLevelIsTheOneAtHandover(t *testing.T) {
	at := mustTime("2026-11-15T10:30:00+01:00")
	p := progress{Done: map[string]bool{}, DoneAt: map[string]time.Time{}, PrizeAt: at}
	for i, m := range missionCatalog {
		p.Done[m.ID] = true
		// Seven before the prize, three after it.
		p.DoneAt[m.ID] = at.Add(time.Duration(i-6) * time.Minute)
	}
	if got := p.tierAt(p.PrizeAt); got != "runner" {
		t.Errorf("got %q, want runner", got)
	}
}

func TestOnlyMissionsOpeningInFiveMinutesOnTheClockAreDue(t *testing.T) {
	states := withMissionSettings(map[string]missionSetting{"xerrada2": {Override: "active"}})
	ids := func(now string) []string {
		var out []string
		for _, m := range dueMissions(states, mustTime(now)) {
			out = append(out, m.ID)
		}
		return out
	}

	// Check-in gets no reminder (Lucía, 2026-11-13): by then people are
	// already arriving, so five minutes' notice tells nobody anything useful.
	if got := ids("2026-11-14T08:25:00+01:00"); len(got) != 0 {
		t.Errorf("five minutes before check-in: got %v, want none", got)
	}
	if got := ids("2026-11-14T11:55:00+01:00"); len(got) != 1 || got[0] != "github" {
		t.Errorf("five minutes before GitHub 101, the first one that reminds: got %v", got)
	}
	if got := ids("2026-11-14T11:50:00+01:00"); len(got) != 0 {
		t.Errorf("ten minutes before: got %v", got)
	}
	if got := ids("2026-11-14T11:59:00+01:00"); len(got) != 0 {
		t.Errorf("one minute before: got %v", got)
	}
	// Opened by hand, so it opens when staff say and gets no reminder.
	if got := ids("2026-11-14T15:55:00+01:00"); len(got) != 0 {
		t.Errorf("overridden mission: got %v", got)
	}
}

func TestShownTierNeedsATalk(t *testing.T) {
	for _, c := range []struct {
		done int
		talk bool
		want string
	}{
		{10, false, ""},
		{10, true, "master"},
		{4, false, ""},
		{4, true, "explorer"},
		{3, true, ""},
		{0, false, ""},
	} {
		if got := shownTier(c.done, c.talk); got != c.want {
			t.Errorf("done=%d talk=%v: got %q, want %q", c.done, c.talk, got, c.want)
		}
	}
}

func TestAnyOfTheThreeTalksCounts(t *testing.T) {
	if len(missionTalks) != 3 {
		t.Fatalf("want three talks, got %d", len(missionTalks))
	}
	for _, id := range missionTalks {
		if !isMission(id) {
			t.Errorf("%s is not in the catalogue", id)
		}
		if !attendedTalk(map[string]bool{id: true}) {
			t.Errorf("%s should count", id)
		}
	}
	if attendedTalk(map[string]bool{"vr": true, "snack": true, "karaoke": true}) {
		t.Error("only talks count")
	}
}
