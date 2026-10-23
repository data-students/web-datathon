package extensions

import (
	"os"
	"regexp"
	"strconv"
	"strings"
	"testing"
	"time"
)

// The day's hours live twice, in the web (TS) and here, because frontend and
// backend build from separate folders. The rule tests run the same cases on
// both, but only this one notices when somebody types the real hours into one
// copy and forgets the other (docs/DATOS_DIA_D.md).

func readWeb(t *testing.T, path string) string {
	t.Helper()
	src, err := os.ReadFile("../../frontend/src/lib/" + path)
	if err != nil {
		t.Fatalf("cannot read the web's copy: %v", err)
	}
	return string(src)
}

// webConst returns the literal assigned to `export const name`, without quotes.
func webConst(t *testing.T, src, file, name string) string {
	t.Helper()
	m := regexp.MustCompile(`export const ` + name + ` = '?([^';\n]+)'?;`).FindStringSubmatch(src)
	if m == nil {
		t.Fatalf("%s: no `export const %s`", file, name)
	}
	return m[1]
}

func sameInstant(t *testing.T, what, web string, server time.Time) {
	t.Helper()
	got, err := time.Parse(time.RFC3339, web)
	if err != nil {
		t.Errorf("%s: web value %q is not a time: %v", what, web, err)
		return
	}
	if !got.Equal(server) {
		t.Errorf("%s: web says %s, server says %s", what, got.Format(time.RFC3339), server.Format(time.RFC3339))
	}
}

func sameNumber(t *testing.T, what, web string, server int) {
	t.Helper()
	if n, err := strconv.Atoi(web); err != nil || n != server {
		t.Errorf("%s: web says %s, server says %d", what, web, server)
	}
}

func TestMissionHoursMatchTheWeb(t *testing.T) {
	src := readWeb(t, "missions/missions.ts")
	start := strings.Index(src, "export const MISSIONS")
	end := strings.Index(src[max(start, 0):], "\n];")
	if start < 0 || end < 0 {
		t.Fatal("missions.ts: MISSIONS array not found")
	}
	entries := regexp.MustCompile(`id: '(\w+)'[\s\S]*?scheduledAt: '([^']+)'`).
		FindAllStringSubmatch(src[start:start+end], -1)

	if len(entries) != len(missionCatalog) {
		t.Fatalf("web has %d missions, server has %d", len(entries), len(missionCatalog))
	}
	for i, e := range entries {
		def := missionCatalog[i]
		if e[1] != def.ID {
			t.Errorf("mission %d: web has %q, server has %q", i+1, e[1], def.ID)
			continue
		}
		sameInstant(t, "mission "+def.ID, e[2], def.ScheduledAt)
	}
}

func TestTicketHoursMatchTheWeb(t *testing.T) {
	vr := readWeb(t, "tickets/vr.ts")
	window := regexp.MustCompile(`VR_WINDOW = \{\s*start: '([^']+)',\s*end: '([^']+)'`).FindStringSubmatch(vr)
	if window == nil {
		t.Fatal("vr.ts: VR_WINDOW not found")
	}
	sameInstant(t, "VR start", window[1], vrWindowStart)
	sameInstant(t, "VR end", window[2], vrWindowEnd)
	sameNumber(t, "VR seats", webConst(t, vr, "vr.ts", "VR_SEATS"), vrSeats)
	sameNumber(t, "VR slot minutes", webConst(t, vr, "vr.ts", "VR_SLOT_MINUTES"), vrSlotMinutes)
	sameNumber(t, "VR grace minutes", webConst(t, vr, "vr.ts", "VR_GRACE_MINUTES"), vrGraceMinutes)
	sameNumber(t, "VR early minutes", webConst(t, vr, "vr.ts", "VR_EARLY_MINUTES"), vrEarlyMinutes)

	pitch := readWeb(t, "tickets/pitch.ts")
	sameInstant(t, "pitch start", webConst(t, pitch, "pitch.ts", "PITCH_START"), pitchStart)
	sameNumber(t, "pitch minutes per team", webConst(t, pitch, "pitch.ts", "PITCH_MINUTES_PER_TEAM"), pitchMinutesPerTeam)
	sameNumber(t, "pitch on-time tolerance", webConst(t, pitch, "pitch.ts", "PITCH_ON_TIME_TOLERANCE_MINUTES"), int(pitchOnTimeTolerance/time.Minute))
	sameNumber(t, "pitch alert minutes", webConst(t, pitch, "pitch.ts", "PITCH_ALERT_MINUTES"), int(pitchAlertAfter/time.Minute))
	sameNumber(t, "pitch auto minutes", webConst(t, pitch, "pitch.ts", "PITCH_AUTO_MINUTES"), int(pitchAutoAfter/time.Minute))
	sameInstant(t, "challenge close", webConst(t, pitch, "pitch.ts", "CHALLENGE_CLOSE"), challengeCloseAt)
	sameInstant(t, "registration open", webConst(t, pitch, "pitch.ts", "REGISTRATION_OPEN"), registrationOpensAt)
	sameInstant(t, "registration close", webConst(t, pitch, "pitch.ts", "REGISTRATION_CLOSE"), registrationClosesAt)
	sameNumber(t, "pitch travel minutes", webConst(t, pitch, "pitch.ts", "PITCH_TRAVEL_MINUTES"), pitchTravelMinutes)
	sameNumber(t, "side top per room", webConst(t, pitch, "pitch.ts", "SIDE_TOP_PER_ROOM"), sideTopPerRoom)

	// The side challenges' defaults: same ids, names and juries, in the same order.
	start := strings.Index(pitch, "export const SIDE_CHALLENGES")
	end := strings.Index(pitch[max(start, 0):], "\n];")
	if start < 0 || end < 0 {
		t.Fatal("pitch.ts: SIDE_CHALLENGES not found")
	}
	sides := regexp.MustCompile(`\{ id: '([^']+)', name: '([^']+)', jury: (\d+) \}`).
		FindAllStringSubmatch(pitch[start:start+end], -1)
	if len(sides) != len(sideChallengeDefaults) {
		t.Fatalf("web has %d side challenges, server has %d", len(sides), len(sideChallengeDefaults))
	}
	for i, s := range sides {
		def := sideChallengeDefaults[i]
		if s[1] != def.ID || s[2] != def.Name {
			t.Errorf("side challenge %d: web has %s/%s, server has %s/%s", i+1, s[1], s[2], def.ID, def.Name)
		}
		sameNumber(t, "side challenge "+def.ID+" jury", s[3], def.Jury)
	}
}
