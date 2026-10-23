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
	Name        string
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
	{"checkin", "Check-in", mustTime("2026-11-14T09:00:00+01:00")},
	{"github", "GitHub 101", mustTime("2026-11-14T11:00:00+01:00")},
	{"xerrada1", "Xerrada 1", mustTime("2026-11-14T12:30:00+01:00")},
	{"xerrada2", "Xerrada 2", mustTime("2026-11-14T15:00:00+01:00")},
	{"vr", "VR Experience", mustTime("2026-11-14T17:00:00+01:00")},
	{"wikirace", "Wikirace", mustTime("2026-11-14T18:30:00+01:00")},
	{"snack", "Ressopó nocturn", mustTime("2026-11-14T22:00:00+01:00")},
	{"karaoke", "Karaoke", mustTime("2026-11-14T23:30:00+01:00")},
	// TODO(dia-D): the start of the presentations, as pitchStart in tickets_rules.go.
	{"presentacions", "Presentació final", mustTime("2026-11-15T09:00:00+01:00")},
	// TODO(dia-D): after the last presentation.
	{"ceremonia", "Cerimònia final", mustTime("2026-11-15T10:00:00+01:00")},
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
// scheduled or inactive. Done wins, then staff's override, then the clock.
// Only "done" depends on the participant: availability is the same for all.
func missionStatus(m missionState, done map[string]bool, now time.Time) string {
	if done[m.ID] {
		return "done"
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
// scanner screen knows: recorded, already, scheduled, inactive for a visit;
// claimed, already-claimed, not-earned for a prize.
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
		switch s := missionStatus(m, done, now); s {
		case "open":
			return "recorded"
		case "done":
			return "already"
		default:
			return s
		}
	}
	// Not in the programme: nothing to record it against.
	return "inactive"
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
