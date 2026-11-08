package extensions

import (
	"os"
	"strings"
	"testing"
)

// The talk notice has no flag, so nothing may quietly drop it: not the email
// that reminds people about missions, and not the web, which keeps its own copy
// because frontend and backend build from separate folders.
const talkNoticeText = "Per recollir els premis has d'anar com a mínim a una de les tres xerrades."

func TestMissionReminderCarriesTheTalkNotice(t *testing.T) {
	html, err := renderEmail("mission_reminder", missionReminderEmail{Mission: "Karaoke", Time: "23:30"})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(html, talkNoticeText) {
		t.Errorf("reminder email lost the talk notice %q", talkNoticeText)
	}
}

func TestWebShowsTheSameTalkNotice(t *testing.T) {
	ca, err := os.ReadFile("../../frontend/src/lib/i18n/ca.ts")
	if err != nil {
		t.Fatalf("cannot read the web's copy: %v", err)
	}
	if !strings.Contains(string(ca), talkNoticeText) {
		t.Errorf("frontend/src/lib/i18n/ca.ts no longer says %q", talkNoticeText)
	}
}
