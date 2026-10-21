package extensions

import (
	"bytes"
	"fmt"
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
		for _, f := range m.From {
			if !isMission(f) || f == m.ID {
				t.Errorf("%s has a bad prerequisite %s", m.ID, f)
			}
		}
		day := m.ScheduledAt.In(madrid).Format("2006-01-02")
		if day != "2026-11-14" && day != "2026-11-15" {
			t.Errorf("%s is on %s, outside the event", m.ID, day)
		}
	}
	if len(missionCatalog) != 10 {
		t.Errorf("expected the 10 missions of missions.ts, got %d", len(missionCatalog))
	}
}

func TestMissionStatusOrder(t *testing.T) {
	states := withMissionSettings(nil)
	before := mustTime("2026-11-14T09:15:00+01:00")
	after := mustTime("2026-11-14T09:45:00+01:00")
	checkin, challenge, talk := stateOf(states, "checkin"), stateOf(states, "challenges"), stateOf(states, "xerrada1")

	on, off := true, false
	opened, paused := challenge, challenge
	opened.Override, paused.Override = &on, &off

	cases := []struct {
		name string
		got  string
		want string
	}{
		{"first mission opens on time", missionStatus(checkin, set(), before), "open"},
		{"prerequisite missing", missionStatus(challenge, set(), after), "locked"},
		{"before its time", missionStatus(challenge, set("checkin"), before), "scheduled"},
		{"after its time", missionStatus(challenge, set("checkin"), after), "open"},
		{"any prerequisite unlocks", missionStatus(talk, set("github"), before), "scheduled"},
		{"override cannot skip the route", missionStatus(opened, set(), after), "locked"},
		{"override opens early", missionStatus(opened, set("checkin"), before), "open"},
		{"paused", missionStatus(paused, set("checkin"), after), "inactive"},
		{"done wins over paused", missionStatus(paused, set("checkin", "challenges"), after), "done"},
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
		"challenges": {ScheduledAt: moved},
		"github":     {Override: "inactive"},
		"vr":         {Override: "auto"},
	})
	if !stateOf(states, "challenges").ScheduledAt.Equal(moved) {
		t.Error("a saved time must replace the catalogue's")
	}
	if g := stateOf(states, "github"); g.Override == nil || *g.Override {
		t.Error("inactive must pause the mission")
	}
	if stateOf(states, "vr").Override != nil {
		t.Error("auto must follow the clock")
	}
}

func TestDecideVisit(t *testing.T) {
	states := withMissionSettings(nil)
	early := mustTime("2026-11-14T08:00:00+01:00")
	later := mustTime("2026-11-14T09:45:00+01:00")
	none := set()

	cases := []struct{ got, want string }{
		{decideScan(states, none, none, "checkin", scanVisit, early), "scheduled"},
		{decideScan(states, none, none, "checkin", scanVisit, later), "recorded"},
		{decideScan(states, none, none, "challenges", scanVisit, later), "locked"},
		{decideScan(states, set("checkin"), none, "checkin", scanVisit, later), "already"},
		{
			decideScan(
				withMissionSettings(map[string]missionSetting{"challenges": {Override: "inactive"}}),
				set("checkin"), none, "challenges", scanVisit, later,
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

func TestDecideClaim(t *testing.T) {
	states := withMissionSettings(nil)
	now := mustTime("2026-11-14T12:00:00+01:00")
	all := make([]string, 0, len(missionCatalog))
	for _, m := range missionCatalog {
		all = append(all, m.ID)
	}

	cases := []struct{ got, want string }{
		{decideScan(states, set(), set(), "checkin", scanClaim, now), "not-earned"},
		// The activities app answered this first claim with "already handed over".
		{decideScan(states, set("checkin"), set(), "checkin", scanClaim, now), "claimed"},
		{decideScan(states, set("checkin"), set("checkin"), "checkin", scanClaim, now), "already-claimed"},
		{decideScan(states, set(all[:len(all)-1]...), set(), missionSpecial, scanClaim, now), "not-earned"},
		{decideScan(states, set(all...), set(), missionSpecial, scanClaim, now), "claimed"},
		{decideScan(states, set(all...), set(missionSpecial), missionSpecial, scanClaim, now), "already-claimed"},
	}
	for i, c := range cases {
		if c.got != c.want {
			t.Errorf("case %d: got %s, want %s", i, c.got, c.want)
		}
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

	if got := ids("2026-11-14T08:55:00+01:00"); len(got) != 1 || got[0] != "checkin" {
		t.Errorf("five minutes before check-in: got %v", got)
	}
	if got := ids("2026-11-14T08:50:00+01:00"); len(got) != 0 {
		t.Errorf("ten minutes before: got %v", got)
	}
	if got := ids("2026-11-14T08:59:00+01:00"); len(got) != 0 {
		t.Errorf("one minute before: got %v", got)
	}
	// Opened by hand, so it opens when staff say and gets no reminder.
	if got := ids("2026-11-14T14:55:00+01:00"); len(got) != 0 {
		t.Errorf("overridden mission: got %v", got)
	}
}

func TestMissionReminderEmailNamesTheMissionAndTime(t *testing.T) {
	data := missionReminderEmail{Mission: "Karaoke <3", Time: "23:30"}
	data.AppURL = "https://datathon.example"
	data.ActionHref = data.AppURL + "/data-missions"
	data.ActionLabel = "Obre Data Missions"
	html, err := renderEmail("mission_reminder", data)
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{"Karaoke &lt;3", "23:30", "/data-missions", "desactivar"} {
		if !bytes.Contains([]byte(html), []byte(want)) {
			t.Errorf("reminder email is missing %q", want)
		}
	}
}

func TestUnclaimedPrizes(t *testing.T) {
	all := map[string]bool{}
	for _, m := range missionCatalog {
		all[m.ID] = true
	}
	withSpecial := map[string]bool{missionSpecial: true}
	for id := range all {
		withSpecial[id] = true
	}
	cases := []struct {
		name          string
		done, claimed map[string]bool
		want          []string
	}{
		{"nothing", set(), set(), []string{}},
		{"route order", set("github", "checkin"), set("checkin"), []string{"github"}},
		{"whole route", all, all, []string{missionSpecial}},
		{"all collected", all, withSpecial, []string{}},
	}
	for _, c := range cases {
		got := unclaimedPrizes(c.done, c.claimed)
		if fmt.Sprint(got) != fmt.Sprint(c.want) {
			t.Errorf("%s: got %v, want %v", c.name, got, c.want)
		}
	}
}
