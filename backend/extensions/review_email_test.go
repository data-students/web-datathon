package extensions

import (
	"strings"
	"testing"
)

// The review mail is the one thing that tells an applicant what staff decided,
// and it is sent from a route that a test cannot reach without a server and an
// SMTP host. renderReviewEmail is therefore pure, and this is what covers the
// part that actually goes wrong: a decision with no mail, a mail with the wrong
// links, or a language quietly dropped.

func sample() reviewEmailData {
	return reviewEmailData{
		mailShell: mailShell{
			Event:   "Datathon FME",
			AppURL:  "https://datathon.cat",
			Contact: "registrations.datathon@aed.cat",
		},
		Name: "Mar Puig",
	}
}

// Every decision the batch can send must produce a mail. This is the test that
// fails when someone adds an outcome and forgets the applicant.
func TestEveryDispatchedDecisionHasAnEmail(t *testing.T) {
	for parked, sent := range decisionOutcome {
		if _, ok := reviewOutcomes[sent]; !ok {
			t.Errorf("%q dispatches to %q, which has no email", parked, sent)
		}
	}

	if len(reviewOutcomes) != len(decisionOutcome) {
		t.Errorf("reviewOutcomes has %d entries, expected one per dispatched decision (%d)",
			len(reviewOutcomes), len(decisionOutcome))
	}

	// A parked decision makes no claim to the applicant yet, so it must have no
	// mail: a template here would be one the dispatch never reaches and the
	// review endpoint might.
	for _, parked := range []string{StatusAccepted, StatusDeclined} {
		if _, ok := reviewOutcomes[parked]; ok {
			t.Errorf("%q is a parked decision and must not have an email", parked)
		}
	}

	// PENDING is where an application waits, not somewhere staff can send it.
	if _, ok := reviewOutcomes[StatusPending]; ok {
		t.Error("PENDING is not a sent decision and must not have an email")
	}
}

// Each decision must say which decision it is. Without this a template swapped
// into the wrong row of reviewOutcomes tells a rejected applicant they are in.
func TestReviewEmailSaysWhatWasDecided(t *testing.T) {
	cases := map[string]string{
		StatusVerified: "Tens pla\u00e7a",
		StatusRejected: "Sobre la teva inscripci\u00f3",
	}

	for decision, want := range cases {
		subject, html, err := renderReviewEmail(decision, sample())
		if err != nil {
			t.Fatalf("%s: %v", decision, err)
		}

		if !strings.Contains(html, want) {
			t.Errorf("%s: body is missing %q", decision, want)
		}
		if subject == "" {
			t.Errorf("%s: has no subject line", decision)
		}
		if !strings.Contains(html, "Mar Puig") {
			t.Errorf("%s: body does not greet the applicant by name", decision)
		}
		if !strings.Contains(html, "Datathon FME") {
			t.Errorf("%s: body does not name the event", decision)
		}
	}
}

// Each decision leaves the applicant with something to do, and the link is that
// something. A mail that says "you're in" without a way to form a team has not
// done its job.
func TestReviewEmailLinksToTheNextStep(t *testing.T) {
	cases := map[string][]string{
		// Not /challenges: the screen behind it is still the prototype and it is
		// no longer in the participant's nav, so the mail does not send anybody
		// to a page the product itself has stopped offering.
		StatusVerified: {"https://datathon.cat/teams", "https://datathon.cat/qr"},
		StatusRejected: {"mailto:registrations.datathon@aed.cat"},
	}

	for decision, wants := range cases {
		_, html, err := renderReviewEmail(decision, sample())
		if err != nil {
			t.Fatalf("%s: %v", decision, err)
		}
		for _, want := range wants {
			if !strings.Contains(html, want) {
				t.Errorf("%s: body is missing %q", decision, want)
			}
		}
	}
}

// sendReviewEmail trims a trailing slash off PUBLIC_APP_URL before it gets here,
// but the templates must not add one of their own either, or every link in the
// mail is a double slash.
func TestReviewEmailLinksHaveNoDoubleSlash(t *testing.T) {
	for decision := range reviewOutcomes {
		_, html, err := renderReviewEmail(decision, sample())
		if err != nil {
			t.Fatalf("%s: %v", decision, err)
		}
		if strings.Contains(html, "datathon.cat//") {
			t.Errorf("%s: body contains a doubled slash in a link", decision)
		}
	}
}

// A decision the table does not know must fail loudly rather than mail an empty
// body. The endpoint checks the same table before saving, so this is the
// second line rather than the first.
func TestUnknownDecisionHasNoEmail(t *testing.T) {
	if _, _, err := renderReviewEmail("NONSENSE", sample()); err == nil {
		t.Error("expected an error for a decision with no email")
	}
}

// The name is applicant-supplied and goes into HTML.
func TestApplicantNameIsEscaped(t *testing.T) {
	data := sample()
	data.Name = `<script>alert(1)</script>`

	_, html, err := renderReviewEmail(StatusVerified, data)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(html, "<script>") {
		t.Error("the applicant's name was interpolated into the mail unescaped")
	}
}

// An acceptance meets the applicant where they already are. Teams form while
// applying, so most accepted people have one, and "the next step is your team"
// would send them to do what they have done; somebody who applied before the
// form had a team step, or skipped it, is still told to form one.
func TestAcceptanceMeetsTheApplicantWhereTheyAre(t *testing.T) {
	cases := []struct {
		name        string
		team        string
		solo        bool
		wantBody    string
		notBody     string
		wantLabel   string
		wantLinkEnd string
	}{
		{"no team yet", "", false, "El seg\u00fcent pas \u00e9s l'equip", "", "Munta el teu equip", "/teams"},
		{"already in a team", "Els Frikis", false, "Els Frikis", "El seg\u00fcent pas", "Veure el meu equip", "/teams"},
		{"entering alone", "", true, "sense equip", "El seg\u00fcent pas", "Anar al portal", "/dashboard"},
	}

	for _, tc := range cases {
		data := sample()
		data.Team, data.Solo = tc.team, tc.solo
		_, html, err := renderReviewEmail(StatusVerified, data)
		if err != nil {
			t.Fatalf("%s: %v", tc.name, err)
		}
		if !strings.Contains(html, tc.wantBody) {
			t.Errorf("%s: body is missing %q", tc.name, tc.wantBody)
		}
		if tc.notBody != "" && strings.Contains(html, tc.notBody) {
			t.Errorf("%s: body still says %q", tc.name, tc.notBody)
		}
		if !strings.Contains(html, tc.wantLabel) || !strings.Contains(html, `href="https://datathon.cat`+tc.wantLinkEnd+`"`) {
			t.Errorf("%s: expected the pill %q to %s", tc.name, tc.wantLabel, tc.wantLinkEnd)
		}
	}
}
