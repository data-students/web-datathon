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
		Name:    "Mar Puig",
		Event:   "Datathon FME",
		AppURL:  "https://datathon.cat",
		Contact: "registrations.datathon@aed.cat",
	}
}

// Every transition staff can make must produce a mail. This is the test that
// fails when someone adds a decision to the endpoint and forgets the applicant.
func TestEveryReviewDecisionHasAnEmail(t *testing.T) {
	for _, decision := range []string{StatusVerified, StatusRejected, StatusDraft} {
		if _, ok := reviewOutcomes[decision]; !ok {
			t.Errorf("decision %q is reviewable but has no email", decision)
		}
	}

	if len(reviewOutcomes) != 3 {
		t.Errorf("reviewOutcomes has %d entries, expected exactly the 3 review decisions", len(reviewOutcomes))
	}

	// PENDING is where an application arrives, not somewhere staff can send it.
	// If it ever enters this table the endpoint accepts a review that changes
	// nothing, and mails the applicant for it.
	if _, ok := reviewOutcomes[StatusPending]; ok {
		t.Error("PENDING is not a review decision and must not be reviewable")
	}
}

// Each decision must say which decision it is. Without this a template swapped
// into the wrong row of reviewOutcomes tells a rejected applicant they are in.
func TestReviewEmailSaysWhatWasDecided(t *testing.T) {
	cases := map[string]string{
		StatusVerified: "You're in",
		StatusRejected: "About your application",
		StatusDraft:    "needs a change",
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
		StatusVerified: {"https://datathon.cat/teams", "https://datathon.cat/challenges", "https://datathon.cat/qr"},
		StatusDraft:    {"https://datathon.cat/profile"},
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
