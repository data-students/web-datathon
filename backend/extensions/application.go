package extensions

import (
	"fmt"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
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
	{"university", "university"},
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
	{"email_academic", "university email", stillStudying},
	{"university_other", "the name of your university", func(p *core.Record) bool {
		return p.GetString("university") == optionOther
	}},
	{"heard_about_other", "how you heard about the datathon", func(p *core.Record) bool {
		return p.GetString("heard_about") == optionOther
	}},
}

func stillStudying(profile *core.Record) bool {
	level := profile.GetString("study_level")
	return level != "" && level != studyLevelRecentGraduate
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

	if err := sendRegistrationSuccessEmail(re.App, user, profile); err != nil {
		log.Println("Failed to send registration success email:", err)
	}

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
func ageOn(birth, at time.Time) int {
	years := at.Year() - birth.Year()
	if at.YearDay() < birth.YearDay() {
		years--
	}
	return years
}

// --- Staff review ----------------------------------------------------------

// reviewDecisions are the transitions staff may apply to a submitted
// application: approve, turn down, or hand it back for changes.
var reviewDecisions = map[string]bool{
	StatusVerified: true,
	StatusRejected: true,
	StatusDraft:    true,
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
						StatusVerified, StatusRejected, StatusDraft), nil)
			}

			user, err := re.App.FindRecordById("users", re.Request.PathValue("id"))
			if err != nil {
				return re.NotFoundError("No such applicant", err)
			}

			if user.GetString("status") != StatusPending {
				return re.BadRequestError("Only submitted applications can be reviewed", nil)
			}

			user.Set("status", body.Decision)
			if err := re.App.Save(user); err != nil {
				return re.InternalServerError("Could not save the decision", err)
			}

			return re.JSON(http.StatusOK, map[string]string{
				"id":     user.Id,
				"status": body.Decision,
			})
		}).Bind(apis.RequireAuth("admins"))

		return e.Next()
	})
}
