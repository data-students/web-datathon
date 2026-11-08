package extensions

import (
	"strings"
	"testing"
)

// The switch decides where the next submission lands, and only an explicit
// affirmative turns it on.
func TestSubmittedStatus(t *testing.T) {
	cases := []struct {
		value string
		want  string
	}{
		{"", StatusPending},
		{"false", StatusPending},
		{"nope", StatusPending},
		{"true", StatusWaitlist},
		{"TRUE", StatusWaitlist},
		{"1", StatusWaitlist},
	}

	for _, tc := range cases {
		t.Setenv("REGISTRATION_WAITLIST", tc.value)
		if got := submittedStatus(); got != tc.want {
			t.Errorf("REGISTRATION_WAITLIST=%q: submittedStatus() = %s, want %s", tc.value, got, tc.want)
		}
	}
}

// A waitlisted application is out of the review: nobody votes on it and no
// pile can send it until staff admit it.
func TestWaitlistIsNotUnderReview(t *testing.T) {
	if underReview(StatusWaitlist) {
		t.Error("a waitlisted application must not be under review")
	}
	if !canTeamUp(StatusWaitlist) {
		t.Error("somebody on the waitlist may still team up")
	}
	if publicState(StatusWaitlist) != StatePending {
		t.Error("teammates should read a waitlisted applicant as pending")
	}
}

func TestWaitlistEmailRenders(t *testing.T) {
	html, err := renderEmail("registration_waitlist", registrationEmail{
		mailShell: mailShell{Event: "Datathon FME", AppURL: "https://datathon.cat"},
		Name:      "Aina",
	})
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{"Aina", "llista d'espera", "Datathon FME"} {
		if !strings.Contains(html, want) && !strings.Contains(html, strings.ReplaceAll(want, "'", "&#39;")) {
			t.Errorf("waitlist email is missing %q", want)
		}
	}
}

// Only somebody holding or waiting for a place can give it up.
func TestCanWithdraw(t *testing.T) {
	cases := map[string]bool{
		StatusDraft:     false,
		StatusWaitlist:  true,
		StatusPending:   true,
		StatusAccepted:  true,
		StatusDeclined:  true,
		StatusVerified:  true,
		StatusRejected:  false,
		StatusWithdrawn: false,
	}
	for status, want := range cases {
		if got := canWithdraw(status); got != want {
			t.Errorf("canWithdraw(%s) = %v, want %v", status, got, want)
		}
	}
}

// The reminder points at the schedule and at the withdraw button.
func TestReminderEmailRenders(t *testing.T) {
	_, html, err := renderReminderEmail(reminderEmail{
		mailShell: mailShell{Event: "Datathon FME", AppURL: "https://datathon.cat", Contact: "registrations.datathon@aed.cat"},
		Name:      "Aina",
	})
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{"Aina", "https://datathon.cat/horari-datathon-fme.pdf", "https://datathon.cat/dashboard", "registrations.datathon@aed.cat"} {
		if !strings.Contains(html, want) {
			t.Errorf("reminder email is missing %q", want)
		}
	}
}

func TestWithdrawalEmailsRender(t *testing.T) {
	shell := mailShell{Event: "Datathon FME", AppURL: "https://datathon.cat", Contact: "registrations.datathon@aed.cat"}
	if _, err := renderEmail("withdrawal", withdrawalEmail{mailShell: shell, Name: "Aina"}); err != nil {
		t.Fatal(err)
	}
	html, err := renderEmail("withdrawal_notice", withdrawalNotice{mailShell: shell, Name: "Aina", Email: "aina@example.com", Held: heldLabel[StatusVerified]})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(html, "aina@example.com") || !strings.Contains(html, "amb plaça confirmada") {
		t.Error("the notice must say who left and what they held")
	}
}
