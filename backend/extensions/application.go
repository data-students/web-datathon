package extensions

import (
	"fmt"
	"log"
	"net/http"
	"net/mail"
	"slices"
	"strings"
	"time"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/mailer"
	"github.com/pocketbase/pocketbase/tools/types"
)

// The registration form. A participant fills in their profile, submits it, and
// staff approve it — `users.status` is the single place that says where in that
// journey somebody is.
//
// The rules here are the authoritative ones. The frontend mirrors them so the
// form can grey out what does not apply, but nothing is enforced there only.

// minimumAge is a legal condition of entry, not a tunable: under-18s cannot
// take part, so it lives in the code rather than in the environment.
const minimumAge = 18

// studyLevelRecentGraduate is the one level that is not currently enrolled, so
// it is the level that excuses the course-year and academic-email answers.
const studyLevelRecentGraduate = "RECENT_GRADUATE"

// schoolLevels are the levels that are not read at a university. They are asked
// for the name of their school instead of picking from the list of Catalan
// universities, because an institut is not on it — the only answer available to
// them there was "other", followed by typing the name anyway.
//
// Mirrored in $lib/config/registration.ts so the form can hide the question;
// this is the copy that decides.
var schoolLevels = []string{"BATXILLERAT", "FP_CFGS"}

// optionOther is the escape hatch value on the selects that pair with a
// free-text "please specify" field.
const optionOther = "OTHER"

// requiredFields must all be answered before an application can be submitted.
// Their labels are what the applicant is told is missing, so they read as the
// question, not as the column name.
var requiredFields = []struct{ field, label string }{
	{"name", "full name"},
	{"birthdate", "date of birth"},
	{"gender", "gender"},
	{"country", "country"},
	{"city", "city"},
	{"study_level", "current level of study"},
	{"degree_raw", "name of your degree"},
	{"first_hackathon", "whether this is your first hackathon"},
	{"skill_level", "programming / data science level"},
	{"motivation", "why you should have a place"},
	{"shirt_size", "t-shirt size"},
	{"heard_about", "how you heard about the datathon"},
}

// conditionalFields are required only when another answer makes them relevant.
// PocketBase has no "required if" in the schema, which is why this is Go.
var conditionalFields = []struct {
	field        string
	label        string
	requiredWhen func(profile *core.Record) bool
}{
	{"study_year", "current course year", stillStudying},
	// Plenty of schools give no address at all, so demanding one of a
	// sixth-former would be a wall with nothing behind it.
	{"email_academic", "university email", func(p *core.Record) bool {
		return stillStudying(p) && !atSchool(p)
	}},
	{"university", "university", func(p *core.Record) bool { return !atSchool(p) }},
	// The same free-text answer serves both: the name of a place the list does
	// not hold is the same question whether it is a school or a university.
	{"university_other", "the name of your school or university", func(p *core.Record) bool {
		return atSchool(p) || p.GetString("university") == optionOther
	}},
	{"heard_about_other", "how you heard about the datathon", func(p *core.Record) bool {
		return p.GetString("heard_about") == optionOther
	}},
}

func stillStudying(profile *core.Record) bool {
	level := profile.GetString("study_level")
	return level != "" && level != studyLevelRecentGraduate
}

// atSchool reports whether the applicant is studying, but not at a university.
func atSchool(profile *core.Record) bool {
	return slices.Contains(schoolLevels, profile.GetString("study_level"))
}

// hasSensitiveNeeds reports whether the applicant gave any dietary or
// accessibility information, which is what makes the catering consent relevant.
func hasSensitiveNeeds(profile *core.Record) bool {
	return len(profile.GetStringSlice("diet")) > 0 ||
		profile.GetString("dietary_notes") != "" ||
		profile.GetString("accessibility_notes") != ""
}

func registerApplicationHooks(app *pocketbase.PocketBase) {
	// Runs on both create and update so the rules cannot be skipped by choosing
	// the other verb.
	handler := func(e *core.RecordRequestEvent) error {
		if err := validateProfile(e.Record); err != nil {
			return err
		}
		stampConsent(app, e.Record)

		// Derived from degree_raw on every save, so the two can never disagree.
		if field := NormaliseDegree(e.Record.GetString("degree_raw")); field != "" {
			e.Record.Set("degree_field", field)
		}

		return e.Next()
	}

	app.OnRecordCreateRequest("profiles").BindFunc(handler)
	app.OnRecordUpdateRequest("profiles").BindFunc(handler)

	registerReviewAPI(app)
	registerSubmitAPI(app)
}

// registerSubmitAPI lets a participant move their own application from DRAFT
// to PENDING once it satisfies checkApplicationComplete. Self-service and
// scoped to the caller's own status, unlike registerReviewAPI below, which is
// a staff decision made about someone else's.
func registerSubmitAPI(app *pocketbase.PocketBase) {
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		e.Router.POST("/api/applications/submit", submitApplication).Bind(apis.RequireAuth("users"))
		return e.Next()
	})
}

func submitApplication(re *core.RequestEvent) error {
	user, err := re.App.FindRecordById("users", re.Auth.Id)
	if err != nil {
		return re.NotFoundError("Account not found", err)
	}

	if user.GetString("status") != StatusDraft {
		return re.BadRequestError("Only a draft application can be submitted", nil)
	}

	profile, err := checkApplicationComplete(re.App, re.Auth.Id)
	if err != nil {
		return err
	}

	user.Set("status", StatusPending)
	if err := re.App.Save(user); err != nil {
		return re.InternalServerError("Could not submit your registration", err)
	}

	email, name := user.GetString("email"), profile.GetString("name")
	sendInBackground("registration", func() error {
		return sendRegistrationSuccessEmail(re.App, email, name)
	})

	return re.JSON(http.StatusOK, map[string]string{"status": StatusPending})
}

// validateProfile enforces the rules that must hold on every save, as opposed
// to the completeness rules that only apply at submission time. Age is a fact
// about the data; a half-filled draft is not yet wrong.
func validateProfile(profile *core.Record) error {
	birthdate := profile.GetDateTime("birthdate")
	if !birthdate.IsZero() && ageOn(birthdate.Time(), time.Now()) < minimumAge {
		return apis.NewBadRequestError(
			fmt.Sprintf("You must be at least %d years old to take part.", minimumAge), nil)
	}
	return nil
}

// stampConsent records privacy acceptance with the server's clock and the
// policy version the server is serving. Both are taken out of the client's
// hands: otherwise an applicant could claim to have accepted a different
// version, or backdate the acceptance.
func stampConsent(app *pocketbase.PocketBase, profile *core.Record) {
	if profile.GetDateTime("privacy_accepted_at").IsZero() {
		profile.Set("privacy_version", "")
		return
	}

	// Acceptance is recorded once; later edits of the profile must not move it.
	if profile.Id != "" {
		if original, err := app.FindRecordById("profiles", profile.Id); err == nil {
			if accepted := original.GetDateTime("privacy_accepted_at"); !accepted.IsZero() {
				profile.Set("privacy_accepted_at", accepted)
				profile.Set("privacy_version", original.GetString("privacy_version"))
				return
			}
		}
	}

	profile.Set("privacy_accepted_at", types.NowDateTime())
	profile.Set("privacy_version", privacyVersion())
}

// privacyVersion is the version of the policy currently being shown. It comes
// from the environment because the text changes independently of the code.
func privacyVersion() string {
	return envOr("PRIVACY_POLICY_VERSION", "1")
}

// checkApplicationComplete gates the DRAFT → PENDING transition. It reports
// everything that is missing at once, so the applicant is not sent round the
// form one field at a time. On success it returns the profile record, so
// callers that already need it (the confirmation email) don't re-fetch it.
func checkApplicationComplete(app core.App, userID string) (*core.Record, error) {
	profile, err := app.FindFirstRecordByData("profiles", "uid", userID)
	if err != nil {
		return nil, apis.NewBadRequestError("Fill in your registration form before submitting it.", nil)
	}

	var missing []string

	for _, required := range requiredFields {
		if profile.GetString(required.field) == "" {
			missing = append(missing, required.label)
		}
	}

	for _, conditional := range conditionalFields {
		if conditional.requiredWhen(profile) && profile.GetString(conditional.field) == "" {
			missing = append(missing, conditional.label)
		}
	}

	if profile.GetDateTime("privacy_accepted_at").IsZero() {
		missing = append(missing, "acceptance of the privacy policy")
	}

	// Consents are only demanded once the answer they cover actually exists,
	// which is why they are checked here rather than on every save.
	if hasSensitiveNeeds(profile) && !profile.GetBool("consent_catering") {
		missing = append(missing, "consent to share your dietary or accessibility needs with the caterer")
	}

	if profile.GetString("cv") != "" && !profile.GetBool("consent_cv_sponsors") {
		missing = append(missing, "consent to share your CV with the sponsors")
	}

	if len(missing) > 0 {
		return nil, apis.NewBadRequestError(
			"Your registration is incomplete. Still missing: "+strings.Join(missing, ", ")+".", nil)
	}

	return profile, nil
}

// ageOn returns how old somebody born on `birth` is at `at`.
//
// The comparison is by calendar date, not by day of the year: those two only
// agree when both years are leap or both are not. Somebody born on 22-09-2008 —
// a leap year, so day 266 — was reported as 17 on 22-09-2026, day 265: refused
// entry for being under age on the very day they turned 18.
func ageOn(birth, at time.Time) int {
	years := at.Year() - birth.Year()
	if at.Month() < birth.Month() || (at.Month() == birth.Month() && at.Day() < birth.Day()) {
		years--
	}
	return years
}

// --- Staff review ----------------------------------------------------------

// reviewDecisions are what staff may park against a submitted application.
//
// Two outcomes, and neither is sent here: a decision goes to the pool and the
// applicant hears nothing until the batch is dispatched. PENDING is in the list
// because taking a decision back is itself a decision — it returns somebody to
// the queue — and it is the move that makes the pool safe to work in.
//
// "Hand it back for changes" used to be a third outcome. It asked staff to pick
// between four buttons where the job has two answers, and it mailed somebody to
// say their form needed something without anywhere to say what.
var reviewDecisions = map[string]bool{
	StatusAccepted: true,
	StatusDeclined: true,
	StatusPending:  true,
}

// registerReviewAPI exposes the review decision as its own endpoint rather than
// opening users.updateRule to staff.
//
// A collection-level rule is the only kind PocketBase has, so allowing staff to
// PATCH a participant would also let them change that participant's email or
// password. Reviewing an application needs exactly one field, so it gets
// exactly one route.
func registerReviewAPI(app *pocketbase.PocketBase) {
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		e.Router.POST("/api/applications/{id}/review", func(re *core.RequestEvent) error {
			var body struct {
				Decision string `json:"decision"`
			}
			if err := re.BindBody(&body); err != nil {
				return re.BadRequestError("Could not read the decision", err)
			}

			if !reviewDecisions[body.Decision] {
				return re.BadRequestError(
					fmt.Sprintf("Decision must be one of %s, %s or %s",
						StatusAccepted, StatusDeclined, StatusPending), nil)
			}

			user, err := re.App.FindRecordById("users", re.Request.PathValue("id"))
			if err != nil {
				return re.NotFoundError("No such applicant", err)
			}

			// A sent decision is final. Everything short of sent can be moved
			// between the queue and either pool as often as staff like.
			if !underReview(user.GetString("status")) {
				return re.BadRequestError("Only an unsent application can be reviewed", nil)
			}

			user.Set("status", body.Decision)
			if err := re.App.Save(user); err != nil {
				return re.InternalServerError("Could not save the decision", err)
			}

			// No mail here, by design. The applicant hears once, when the batch
			// is dispatched, and until then this is staff changing their own
			// mind in private.
			return re.JSON(http.StatusOK, map[string]string{
				"id":     user.Id,
				"status": body.Decision,
			})
		}).Bind(apis.RequireAuth("admins"))

		// Sends every parked decision, and is the only thing on this server that
		// mails an applicant about one.
		//
		// It is deliberately all-or-nothing over the pool rather than a list of
		// ids: the pool *is* the batch, staff curate it until it reads right,
		// and a second selection step at the moment of sending would be a second
		// chance to send half of it by accident.
		e.Router.POST("/api/applications/dispatch", func(re *core.RequestEvent) error {
			sent := map[string]int{StatusVerified: 0, StatusRejected: 0}
			failed := 0

			for parked, outcome := range decisionOutcome {
				users, err := re.App.FindRecordsByFilter("users", "status = {:status}", "created", 0, 0,
					map[string]any{"status": parked})
				if err != nil {
					return re.InternalServerError("Could not read the decision pool", err)
				}

				for _, user := range users {
					user.Set("status", outcome)
					if err := re.App.Save(user); err != nil {
						// One bad record must not strand the rest of the batch;
						// it stays parked and the count says so.
						log.Println("Could not dispatch decision for", user.Id, err)
						failed++
						continue
					}
					sent[outcome]++

					// The decision stands even if the mail does not: it is
					// recorded, and the applicant sees it on their next visit.
					if err := sendReviewEmail(re.App, user, outcome); err != nil {
						log.Println("Failed to send review email:", err)
					}
				}
			}

			return re.JSON(http.StatusOK, map[string]int{
				"verified": sent[StatusVerified],
				"rejected": sent[StatusRejected],
				"failed":   failed,
			})
		}).Bind(apis.RequireAuth("admins"))

		return e.Next()
	})
}

// --- Review email ----------------------------------------------------------

// reviewOutcome is what an applicant is told about one staff decision: the
// words around the message, and which of the two bodies to draw.
type reviewOutcome struct {
	subject  string
	heading  string
	preview  string
	template string
	// The pill, when the decision leaves something to do. `path` is appended to
	// the site address, so it starts with a slash and never repeats the host.
	actionLabel string
	actionPath  string
}

// reviewOutcomes has one row per *sent* status, which is the set of things an
// applicant is ever told. A parked decision has no mail because it makes no
// claim yet. review_email_test.go fails when this table and decisionOutcome
// stop matching.
var reviewOutcomes = map[string]reviewOutcome{
	StatusVerified: {
		subject:     "tens plaça!",
		heading:     "Tens plaça! 🎉",
		preview:     "La teva sol·licitud ha estat acceptada.",
		template:    "review_verified",
		actionLabel: "Munta el teu equip",
		actionPath:  "/teams",
	},
	StatusRejected: {
		subject:  "sobre la teva inscripció",
		heading:  "Sobre la teva inscripció",
		preview:  "Aquesta vegada no t'hem pogut oferir plaça.",
		template: "review_rejected",
		// No pill: the one thing left to do is write back, and the footer's
		// address already says so. A button here would have to lead somewhere,
		// and there is nowhere that is not a consolation prize.
	},
}

// reviewEmailData is everything the review templates interpolate.
type reviewEmailData struct {
	mailShell
	Name string
}

// renderReviewEmail is kept free of the app so the tests can reach it without
// a server or an SMTP host.
func renderReviewEmail(decision string, data reviewEmailData) (subject, html string, err error) {
	outcome, ok := reviewOutcomes[decision]
	if !ok {
		return "", "", fmt.Errorf("no review email for decision %q", decision)
	}

	data.Subject = data.Event + ": " + outcome.subject
	data.Heading = outcome.heading
	data.Preview = outcome.preview
	if outcome.actionPath != "" {
		data.ActionLabel = outcome.actionLabel
		data.ActionHref = data.AppURL + outcome.actionPath
	}

	html, err = renderEmail(outcome.template, data)
	if err != nil {
		return "", "", err
	}

	return data.Subject, html, nil
}

// sendReviewEmail tells an applicant what staff decided. The name comes from
// the profile, which is where the form writes it; an applicant without one is
// greeted by their address rather than by nothing.
func sendReviewEmail(app core.App, user *core.Record, decision string) error {
	name := user.GetString("email")
	if profile, err := app.FindFirstRecordByData("profiles", "uid", user.Id); err == nil {
		if profileName := strings.TrimSpace(profile.GetString("name")); profileName != "" {
			name = profileName
		}
	}

	subject, html, err := renderReviewEmail(decision, reviewEmailData{
		mailShell: shellFor(app),
		Name:      name,
	})
	if err != nil {
		return err
	}

	return app.NewMailClient().Send(&mailer.Message{
		From:    sender(app),
		To:      []mail.Address{{Address: user.GetString("email")}},
		Subject: subject,
		HTML:    html,
	})
}
