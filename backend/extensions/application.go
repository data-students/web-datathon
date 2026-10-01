package extensions

import (
	"database/sql"
	"errors"
	"fmt"
	"log"
	"net/http"
	"net/mail"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/pocketbase/dbx"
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

// minimumAge is a legal condition of entry, not a tunable: under-16s cannot
// take part, so it lives in the code rather than in the environment. The
// privacy policy and the terms state the same number (section 9 of the
// policy, "Participant" in the terms); changing one means changing all three.
const minimumAge = 16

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
	user.Set("submitted_at", types.NowDateTime())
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
// entry for being under age on the very day they came of age.
func ageOn(birth, at time.Time) int {
	years := at.Year() - birth.Year()
	if at.Month() < birth.Month() || (at.Month() == birth.Month() && at.Day() < birth.Day()) {
		years--
	}
	return years
}

// --- Staff review ----------------------------------------------------------

// reviewVotes are what a member of staff may cast on a submitted application.
// The empty vote takes theirs back.
//
// There is no decision field any more. Every reviewer votes on every
// application, a vote is theirs alone to change, and the pool an application
// sits in is derived from all of them by poolFor. That is what lets a second
// reviewer weigh in on somebody the first has already accepted without
// overwriting them, and what keeps "who thought what" on record.
var reviewVotes = map[string]bool{
	VoteFor:     true,
	VoteAgainst: true,
	"":          true,
}

// voteResult is what the panel needs back after a vote to redraw one row
// without reloading everybody.
type voteResult struct {
	ID      string `json:"id"`
	Status  string `json:"status"`
	For     int    `json:"for"`
	Against int    `json:"against"`
	Vote    string `json:"vote"`
	Note    string `json:"note"`
}

// maxVoteNote mirrors `review_votes.note.max`; checked here too so a long note
// is refused with a sentence rather than a field error.
const maxVoteNote = 500

// registerReviewAPI exposes voting as its own endpoint rather than opening
// users.updateRule or review_votes to staff.
//
// A collection-level rule is the only kind PocketBase has, so allowing staff to
// PATCH a participant would also let them change that participant's email or
// password. And a vote written straight into review_votes would not move the
// applicant's pool: the two must change together, in one transaction, here.
func registerReviewAPI(app *pocketbase.PocketBase) {
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		e.Router.POST("/api/applications/{id}/vote", func(re *core.RequestEvent) error {
			// A missing note leaves the one already on the vote; an empty one
			// clears it. That lets a reviewer change their vote with a keystroke
			// without losing what they wrote about it.
			var body struct {
				Vote string  `json:"vote"`
				Note *string `json:"note"`
			}
			if err := re.BindBody(&body); err != nil {
				return re.BadRequestError("Could not read the vote", err)
			}
			if !reviewVotes[body.Vote] {
				return re.BadRequestError(
					fmt.Sprintf("Vote must be %s, %s or empty", VoteFor, VoteAgainst), nil)
			}

			if body.Note != nil {
				trimmed := strings.TrimSpace(*body.Note)
				if utf8.RuneCountInString(trimmed) > maxVoteNote {
					return re.BadRequestError(
						fmt.Sprintf("A note can be at most %d characters", maxVoteNote), nil)
				}
				body.Note = &trimmed
			}

			result := voteResult{ID: re.Request.PathValue("id"), Vote: body.Vote}
			err := re.App.RunInTransaction(func(tx core.App) error {
				user, err := tx.FindRecordById("users", result.ID)
				if err != nil {
					return apis.NewNotFoundError("No such applicant", err)
				}

				// A sent decision is final. Everything short of sent can be
				// voted on, and re-voted, as often as staff like.
				if !underReview(user.GetString("status")) {
					return apis.NewBadRequestError("Only an unsent application can be voted on", nil)
				}

				note, err := castVote(tx, result.ID, re.Auth.Id, body.Vote, body.Note)
				if err != nil {
					return err
				}
				result.Note = note

				votesFor, err := countVotes(tx, result.ID, VoteFor)
				if err != nil {
					return err
				}
				votesAgainst, err := countVotes(tx, result.ID, VoteAgainst)
				if err != nil {
					return err
				}

				result.For, result.Against = votesFor, votesAgainst
				result.Status = poolFor(votesFor, votesAgainst)
				if user.GetString("status") == result.Status {
					return nil
				}
				user.Set("status", result.Status)
				return tx.Save(user)
			})
			if err != nil {
				return err
			}

			// No mail here, by design. The applicant hears once, when the batch
			// is dispatched, and until then this is staff making up their minds
			// in private.
			return re.JSON(http.StatusOK, result)
		}).Bind(apis.RequireAuth("admins"))

		// Sends one pile of parked decisions, and is the only thing on this
		// server that mails an applicant about one.
		//
		// The piles go out separately: staff may be ready to welcome everybody
		// they agree on well before they are ready to turn anyone down. Each
		// call still takes the whole pile rather than a list of ids: the pile
		// *is* the batch, staff curate it until it reads right, and a second
		// selection step at the moment of sending would be a second chance to
		// send half of it by accident. A split vote sits in neither pile
		// (poolFor keeps it PENDING), so no call can send it.
		e.Router.POST("/api/applications/dispatch", func(re *core.RequestEvent) error {
			var body struct {
				Pile string `json:"pile"`
			}
			if err := re.BindBody(&body); err != nil {
				return re.BadRequestError("Could not read which pile to send", err)
			}
			outcome, ok := decisionOutcome[body.Pile]
			if !ok {
				return re.BadRequestError(
					fmt.Sprintf("Pile must be %s or %s", StatusAccepted, StatusDeclined), nil)
			}

			users, err := re.App.FindRecordsByFilter("users", "status = {:status}", "created", 0, 0,
				map[string]any{"status": body.Pile})
			if err != nil {
				return re.InternalServerError("Could not read the decision pool", err)
			}

			sent, failed := 0, 0
			for _, user := range users {
				user.Set("status", outcome)
				if err := re.App.Save(user); err != nil {
					// One bad record must not strand the rest of the pile; it
					// stays parked and the count says so.
					log.Println("Could not dispatch decision for", user.Id, err)
					failed++
					continue
				}
				sent++

				// The decision stands even if the mail does not: it is
				// recorded, and the applicant sees it on their next visit.
				if err := sendReviewEmail(re.App, user, outcome); err != nil {
					log.Println("Failed to send review email:", err)
				}
			}

			return re.JSON(http.StatusOK, map[string]int{"sent": sent, "failed": failed})
		}).Bind(apis.RequireAuth("admins"))

		return e.Next()
	})
}

// castVote records one reviewer's vote on one applicant, replacing any vote
// they cast before, and returns the note that now stands on it. An empty vote
// removes theirs, note and all. A nil note keeps whatever note was there.
func castVote(tx core.App, applicant, reviewer, vote string, note *string) (string, error) {
	existing, err := tx.FindFirstRecordByFilter("review_votes",
		"applicant = {:applicant} && reviewer = {:reviewer}",
		dbx.Params{"applicant": applicant, "reviewer": reviewer})
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return "", err
	}

	if vote == "" {
		if existing == nil {
			return "", nil
		}
		return "", tx.Delete(existing)
	}

	if existing == nil {
		collection, err := tx.FindCollectionByNameOrId("review_votes")
		if err != nil {
			return "", err
		}
		existing = core.NewRecord(collection)
		existing.Set("applicant", applicant)
		existing.Set("reviewer", reviewer)
	}
	existing.Set("vote", vote)
	if note != nil {
		existing.Set("note", *note)
	}
	return existing.GetString("note"), tx.Save(existing)
}

// forgetVotes removes every vote cast on one applicant. Only the development
// bootstrap uses it, when it puts a seeded account back to its starting state.
func forgetVotes(app core.App, applicant string) error {
	votes, err := app.FindAllRecords("review_votes", dbx.HashExp{"applicant": applicant})
	if err != nil {
		return err
	}
	for _, vote := range votes {
		if err := app.Delete(vote); err != nil {
			return err
		}
	}
	return nil
}

func countVotes(tx core.App, applicant, vote string) (int, error) {
	n, err := tx.CountRecords("review_votes", dbx.HashExp{"applicant": applicant, "vote": vote})
	return int(n), err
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
//
// Team and Solo are where the applicant already stands. Teams form alongside
// the application, so an acceptance usually reaches somebody who has one, and
// telling them "the next step is your team" would send them to do what they
// have done. Somebody who applied before the form had a team step has neither,
// and is told to form one.
type reviewEmailData struct {
	mailShell
	Name string
	// The name of the team they lead or belong to, if any.
	Team string
	// They said they are entering without a team.
	Solo bool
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
		label, path := outcome.actionLabel, outcome.actionPath
		if decision == StatusVerified {
			label, path = acceptedNextStep(data)
		}
		data.ActionLabel = label
		data.ActionHref = data.AppURL + path
	}

	html, err = renderEmail(outcome.template, data)
	if err != nil {
		return "", "", err
	}

	return data.Subject, html, nil
}

// acceptedNextStep is the pill an acceptance ends with, which depends on where
// the applicant already stands: a team to look at, a portal to go back to, or
// a team still to form.
func acceptedNextStep(data reviewEmailData) (label, path string) {
	switch {
	case data.Team != "":
		return "Veure el meu equip", "/teams"
	case data.Solo:
		return "Anar al portal", "/dashboard"
	default:
		return reviewOutcomes[StatusVerified].actionLabel, reviewOutcomes[StatusVerified].actionPath
	}
}

// sendReviewEmail tells an applicant what staff decided. The name comes from
// the profile, which is where the form writes it; an applicant without one is
// greeted by their address rather than by nothing.
func sendReviewEmail(app core.App, user *core.Record, decision string) error {
	data := reviewEmailData{mailShell: shellFor(app), Name: user.GetString("email")}
	if profile, err := app.FindFirstRecordByData("profiles", "uid", user.Id); err == nil {
		if profileName := strings.TrimSpace(profile.GetString("name")); profileName != "" {
			data.Name = profileName
		}
		data.Solo = profile.GetString("participation") == ParticipationSolo
	}
	if team, err := findUserTeam(app, user.Id, ""); err == nil && team != nil {
		data.Team = team.GetString("name")
	}

	subject, html, err := renderReviewEmail(decision, data)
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
