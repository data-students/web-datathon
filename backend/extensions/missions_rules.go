package extensions

import "time"

// Data Missions: the rules the server enforces, free of the app so the tests
// can reach them without a database.
//
// The catalogue and every rule here mirror frontend/src/lib/missions/missions.ts,
// which the participant screen and the staff mock run on. The two must agree:
// the screen predicts what a scan will do, and this decides it. A change to one
// is a change to both, and missions_rules_test.go repeats the frontend's cases
// to catch them drifting.

// missionSpecial is the whole-route prize. It is only ever claimed, never done.
const missionSpecial = "special"

const (
	scanVisit = "visit"
	scanClaim = "claim"
)

type missionDef struct {
	ID string
	// Name is used in the reminder email, which the server writes in Catalan.
	Name string
	// Any one of these done unlocks the mission; none means open from the start.
	From        []string
	ScheduledAt time.Time
}

// missionState is a mission as staff have left it.
type missionState struct {
	missionDef
	// nil follows the clock; true/false is staff overriding it.
	Override *bool
}

func mustTime(value string) time.Time {
	t, err := time.Parse(time.RFC3339, value)
	if err != nil {
		panic(err)
	}
	return t
}

// TODO: confirm the hours against the final schedule (14-15 Nov 2026).
var missionCatalog = []missionDef{
	{"checkin", "Check-in", nil, mustTime("2026-11-14T09:00:00+01:00")},
	{"github", "GitHub 101", []string{"checkin"}, mustTime("2026-11-14T11:00:00+01:00")},
	{"xerrada1", "Xerrada 1", []string{"checkin", "github"}, mustTime("2026-11-14T12:30:00+01:00")},
	{"xerrada2", "Xerrada 2", []string{"github", "xerrada1"}, mustTime("2026-11-14T15:00:00+01:00")},
	{"vr", "VR Experience", []string{"xerrada1", "xerrada2"}, mustTime("2026-11-14T17:00:00+01:00")},
	{"wikirace", "Wikirace", []string{"vr"}, mustTime("2026-11-14T18:30:00+01:00")},
	{"snack", "Ressopó nocturn", []string{"wikirace"}, mustTime("2026-11-14T22:00:00+01:00")},
	{"karaoke", "Karaoke", []string{"snack"}, mustTime("2026-11-14T23:30:00+01:00")},
	// TODO(dia-D): the start of the presentations, as pitchStart in tickets_rules.go.
	{"presentacions", "Presentació final", []string{"karaoke"}, mustTime("2026-11-15T09:00:00+01:00")},
	// TODO(dia-D): after the last presentation.
	{"ceremonia", "Cerimònia final", []string{"presentacions"}, mustTime("2026-11-15T10:00:00+01:00")},
}

func isMission(id string) bool {
	for _, m := range missionCatalog {
		if m.ID == id {
			return true
		}
	}
	return false
}

// missionSetting is one row of `mission_settings`.
type missionSetting struct {
	// Zero keeps the catalogue's time.
	ScheduledAt time.Time
	// "auto", "active" or "inactive"; empty reads as auto.
	Override string
}

// withMissionSettings applies staff's changes on top of the catalogue.
func withMissionSettings(settings map[string]missionSetting) []missionState {
	states := make([]missionState, 0, len(missionCatalog))
	for _, def := range missionCatalog {
		state := missionState{missionDef: def}
		if s, ok := settings[def.ID]; ok {
			if !s.ScheduledAt.IsZero() {
				state.ScheduledAt = s.ScheduledAt
			}
			switch s.Override {
			case "active":
				on := true
				state.Override = &on
			case "inactive":
				off := false
				state.Override = &off
			}
		}
		states = append(states, state)
	}
	return states
}

// missionStatus is where a mission stands for one participant: done, open,
// scheduled, inactive or locked. Done wins; prerequisites come before any
// override, so staff opening a mission cannot let somebody skip the route.
func missionStatus(m missionState, done map[string]bool, now time.Time) string {
	if done[m.ID] {
		return "done"
	}
	visible := len(m.From) == 0
	for _, f := range m.From {
		if done[f] {
			visible = true
			break
		}
	}
	if !visible {
		return "locked"
	}
	if m.Override != nil {
		if *m.Override {
			return "open"
		}
		return "inactive"
	}
	if now.Before(m.ScheduledAt) {
		return "scheduled"
	}
	return "open"
}

// decideScan is what a staff scan should do. The outcomes are the ones the
// scanner screen knows: recorded, already, locked, scheduled, inactive for a
// visit; claimed, already-claimed, not-earned for a prize.
func decideScan(missions []missionState, done, claimed map[string]bool, target, mode string, now time.Time) string {
	if mode == scanClaim {
		earned := done[target]
		if target == missionSpecial {
			earned = true
			for _, m := range missions {
				if !done[m.ID] {
					earned = false
					break
				}
			}
		}
		if !earned {
			return "not-earned"
		}
		if claimed[target] {
			return "already-claimed"
		}
		return "claimed"
	}

	for _, m := range missions {
		if m.ID != target {
			continue
		}
		if done[m.ID] {
			return "already"
		}
		if s := missionStatus(m, done, now); s != "open" {
			return s
		}
		return "recorded"
	}
	return "locked"
}

// unclaimedPrizes is what somebody has earned and not yet collected, in route
// order, the whole-route prize last. The scanner shows it after a visit, so
// whoever is at the door can send them to the prize table. Mirrors unclaimed()
// in missions.ts.
func unclaimedPrizes(done, claimed map[string]bool) []string {
	owed := []string{}
	all := true
	for _, m := range missionCatalog {
		if !done[m.ID] {
			all = false
			continue
		}
		if !claimed[m.ID] {
			owed = append(owed, m.ID)
		}
	}
	if all && !claimed[missionSpecial] {
		owed = append(owed, missionSpecial)
	}
	return owed
}
