package extensions

import (
	"testing"
	"time"
)

// The Discord post names the hour people read on the venue's clocks. The
// production image (alpine) ships no zone database, so this must hold even
// when Europe/Madrid cannot be loaded; see `madrid` in tickets_vr.go.
func TestMissionTimeInMadrid(t *testing.T) {
	cases := []struct {
		utc  string
		want string
	}{
		{"2026-11-14T13:00:00Z", "14:00"},
		{"2026-11-14T08:30:00Z", "09:30"},
		{"2026-11-15T23:15:00Z", "00:15"},
	}
	for _, c := range cases {
		at, err := time.Parse(time.RFC3339, c.utc)
		if err != nil {
			t.Fatal(err)
		}
		if got := missionTimeInMadrid(at); got != c.want {
			t.Errorf("missionTimeInMadrid(%s) = %s, want %s", c.utc, got, c.want)
		}
	}
}
