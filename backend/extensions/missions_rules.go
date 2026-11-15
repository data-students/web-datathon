package extensions

import "time"

// Data Missions: the rules the server enforces, free of the app so the tests
// can reach them without a database.
//
// The catalogue and every rule here mirror frontend/src/lib/missions/missions.ts,
// which the participant screen runs on. The two must agree:
// the screen predicts what a scan will do, and this decides it. A change to one
// is a change to both, and missions_rules_test.go repeats the frontend's cases
// to catch them drifting.

// missionPrize is the one prize somebody collects at the end, recorded as a
// row of its own in mission_scans (so its unique index allows one each), and
// the mission_settings row that opens and closes the prize stand.
const missionPrize = "prize"

// missionPresentations is completed by a jury's scan as well as its own
// scanner (tickets_pitch.go).
const missionPresentations = "presentacions"

const (
	scanVisit = "visit"
	scanPrize = "prize"
)

// missionTiers runs highest first: the first threshold met is the level.
// Mirrors TIERS in missions.ts.
var missionTiers = []struct {
	Min  int
	Tier string
}{
	{10, "master"},
	{7, "runner"},
	{4, "explorer"},
}

// missionTier is the level a number of missions done earns, or "" for none.
func missionTier(done int) string {
	for _, t := range missionTiers {
		if done >= t.Min {
			return t.Tier
		}
	}
	return ""
}

// shownTier is the level a scan shows: missionTier, but withheld (as "", the
// same as not having earned one) without at least one talk. Earning a prize
// has always taken a talk (decidePrize's "needs-talk"); this makes a scan
// itself say so too (Lucía, 2026-11-15), so staff reading the title off a
// scan at the closing ceremony can hand the prize straight away, no separate
// prize-stand scan needed. Participants' own progress screen is untouched:
// this only withholds the title from what staff's scanner shows.
func shownTier(done int, talk bool) string {
	if !talk {
		return ""
	}
	return missionTier(done)
}

// doneCount counts only the missions in the catalogue.
func doneCount(done map[string]bool) int {
	n := 0
	for _, m := range missionCatalog {
		if done[m.ID] {
			n++
		}
	}
	return n
}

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

// The missions at the hours of the published schedule, in its order: the map
// follows the clock, so the VR (16:30) comes before the third talk (19:00).
// Staff can move any of them on the day from the missions panel.
var missionCatalog = []missionDef{
	{"checkin", "Check-in", mustTime("2026-11-14T08:30:00+01:00")},
	{"github", "GitHub 101", mustTime("2026-11-14T12:00:00+01:00")},
	{"xerrada1", "Xerrada 1", mustTime("2026-11-14T15:00:00+01:00")},
	{"xerrada2", "Xerrada 2", mustTime("2026-11-14T16:00:00+01:00")},
	// The same start as vrWindowStart in tickets_rules.go.
	{"vr", "VR Experience", mustTime("2026-11-14T16:30:00+01:00")},
	{"xerrada3", "Xerrada 3", mustTime("2026-11-14T19:00:00+01:00")},
	{"wikirace", "Wikirace", mustTime("2026-11-14T22:00:00+01:00")},
	{"snack", "Midnight snack", mustTime("2026-11-15T00:00:00+01:00")},
	{"karaoke", "Karaoke", mustTime("2026-11-15T00:30:00+01:00")},
	// The same start as pitchStart in tickets_rules.go.
	{"presentacions", "Presentació final", mustTime("2026-11-15T14:00:00+01:00")},
	{"ceremonia", "Cerimònia final", mustTime("2026-11-15T17:30:00+01:00")},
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

// decideScan is what a staff scan should do with a visit: recorded, already,
// scheduled or inactive.
func decideScan(missions []missionState, done map[string]bool, target string, now time.Time) string {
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

// prizeStandOpen: staff's override wins; on auto the stand opens at its saved
// time or, with none, when the closing ceremony starts — the prize is only
// collected at the end. Mirrors standOpen in missions.ts.
func prizeStandOpen(setting missionSetting, ceremony, now time.Time) bool {
	switch setting.Override {
	case "active":
		return true
	case "inactive":
		return false
	}
	at := ceremony
	if !setting.ScheduledAt.IsZero() {
		at = setting.ScheduledAt
	}
	return !now.Before(at)
}

// missionTalks: collecting any prize takes at least one of them, verified by
// its scan. There is no switch to turn the rule off. Mirrors TALKS in missions.ts.
var missionTalks = []string{"xerrada1", "xerrada2", "xerrada3"}

func attendedTalk(done map[string]bool) bool {
	for _, id := range missionTalks {
		if done[id] {
			return true
		}
	}
	return false
}

// decidePrize is what a scan at the prize stand should do: already-claimed,
// closed, not-earned, needs-talk or claimed. Already comes first, so whoever
// is at the stand knows even when it is shut; the talk comes after the level,
// so the stand names the one thing that is missing.
func decidePrize(done int, talk, claimed, open bool) string {
	switch {
	case claimed:
		return "already-claimed"
	case !open:
		return "closed"
	case missionTier(done) == "":
		return "not-earned"
	case !talk:
		return "needs-talk"
	default:
		return "claimed"
	}
}
