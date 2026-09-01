package extensions

import (
	"bytes"
	"embed"
	"html/template"
	"log"
	"net/mail"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/mailer"
)

// Participant states. Kept here because the values are a business rule the
// hooks enforce, not just a schema detail.
//
// DRAFT exists to separate "has an account, has not sent the form" from "sent
// it, waiting on staff" — without it there is no way to tell the two apart, and
// the review queue would be full of empty applications.
const (
	StatusDraft    = "DRAFT"
	StatusPending  = "PENDING"
	StatusVerified = "VERIFIED"
	StatusRejected = "REJECTED"
)

//go:embed templates/*.html
var templatesFS embed.FS

// Embedded rather than read from disk so the binary never depends on its
// working directory or on the image copying an extra folder.
var (
	welcomeTemplate             = template.Must(template.ParseFS(templatesFS, "templates/welcome.html"))
	registrationSuccessTemplate = template.Must(template.ParseFS(templatesFS, "templates/registration_success.html"))
	teamInviteTemplate          = template.Must(template.ParseFS(templatesFS, "templates/team_invite.html"))
)

func Register(app *pocketbase.PocketBase) {
	registerBootstrap(app)
	registerUserHooks(app)
	registerApplicationHooks(app)
	registerTeamHooks(app)
	registerParticipationHooks(app)
	RegisterAPIRoutes(app)
}

func registerUserHooks(app *pocketbase.PocketBase) {
	app.OnRecordCreate("users").BindFunc(func(e *core.RecordEvent) error {
		if e.Record.GetString("status") == "" {
			e.Record.Set("status", StatusDraft)
		}

		// Staff need to see who is applying in order to review them, and
		// PocketBase hides emails unless the record says otherwise. This
		// exposes nothing wider: users.listRule and viewRule already restrict
		// reads to the account's owner and to staff.
		e.Record.Set("emailVisibility", true)

		return e.Next()
	})

	// users.updateRule is "id = @request.auth.id", and `status` is an ordinary
	// field of that collection, so without this guard any participant could
	// PATCH their own record to VERIFIED and walk straight past staff review.
	// PocketBase has no per-field rules, so it has to be enforced here.
	app.OnRecordUpdateRequest("users").BindFunc(func(e *core.RecordRequestEvent) error {
		original, err := app.FindRecordById("users", e.Record.Id)
		if err != nil {
			return err
		}

		before, after := original.GetString("status"), e.Record.GetString("status")
		if before == after || isStaff(e) {
			return e.Next()
		}

		// The one transition a participant owns is submitting their own
		// completed application. Everything else — approving, rejecting,
		// reopening — stays with staff.
		if before != StatusDraft || after != StatusPending {
			return apis.NewForbiddenError("Only staff can change the verification status", nil)
		}

		if e.Auth == nil || e.Auth.Id != e.Record.Id {
			return apis.NewForbiddenError("You can only submit your own application", nil)
		}

		if err := checkApplicationComplete(app, e.Record.Id); err != nil {
			return err
		}

		if err := e.Next(); err != nil {
			return err
		}

		// Sent here rather than on profile creation: the profile is created
		// empty at signup, and the template tells the applicant their form is
		// "pending review", which is only true once they have actually sent it.
		if err := sendRegistrationSuccessEmail(app, e.Record); err != nil {
			log.Println("Failed to send registration success email:", err)
		}
		return nil
	})

	app.OnRecordAfterCreateSuccess("users").BindFunc(func(e *core.RecordEvent) error {
		if err := createProfile(app, e.Record); err != nil {
			return err
		}
		if err := sendWelcomeEmail(app, e.Record.GetString("email")); err != nil {
			log.Println("Failed to send welcome email:", err)
		}
		return e.Next()
	})
}

// isStaff reports whether the request was made by an admin or a superuser.
func isStaff(e *core.RecordRequestEvent) bool {
	if e.HasSuperuserAuth() {
		return true
	}
	return e.Auth != nil && e.Auth.Collection().Name == "admins"
}

func createProfile(app *pocketbase.PocketBase, user *core.Record) error {
	collection, err := app.FindCollectionByNameOrId("profiles")
	if err != nil {
		return err
	}
	profile := core.NewRecord(collection)
	profile.Set("uid", user.Id)
	return app.Save(profile)
}

func sendWelcomeEmail(app *pocketbase.PocketBase, email string) error {
	var body bytes.Buffer
	if err := welcomeTemplate.Execute(&body, map[string]any{"Email": email}); err != nil {
		return err
	}
	return app.NewMailClient().Send(&mailer.Message{
		From:    mail.Address{Address: app.Settings().Meta.SenderAddress},
		To:      []mail.Address{{Address: email}},
		Subject: "Welcome!",
		HTML:    body.String(),
	})
}

// sendRegistrationSuccessEmail confirms a submitted application. The name comes
// from the profile because that is where the form writes it; `users` only holds
// the login identity.
func sendRegistrationSuccessEmail(app *pocketbase.PocketBase, user *core.Record) error {
	profiles, err := app.FindRecordsByFilter("profiles", "uid = {:uid}", "", 1, 0,
		map[string]any{"uid": user.Id})
	if err != nil {
		return err
	}

	name := ""
	if len(profiles) > 0 {
		name = profiles[0].GetString("name")
	}

	var body bytes.Buffer
	if err := registrationSuccessTemplate.Execute(&body, map[string]any{
		"Name":  name,
		"Email": user.GetString("email"),
	}); err != nil {
		return err
	}

	return app.NewMailClient().Send(&mailer.Message{
		From:    mail.Address{Address: app.Settings().Meta.SenderAddress},
		To:      []mail.Address{{Address: user.GetString("email")}},
		Subject: "Registration Successful",
		HTML:    body.String(),
	})
}

func registerTeamHooks(app *pocketbase.PocketBase) {
	app.OnRecordCreateRequest("teams").BindFunc(func(e *core.RecordRequestEvent) error {
		if e.Auth == nil {
			return apis.NewUnauthorizedError("Authentication required", nil)
		}
		if err := checkUserNotInTeam(app, e.Auth.Id, ""); err != nil {
			return err
		}
		return e.Next() // ← required to actually save the record
	})

	app.OnRecordUpdateRequest("teams").BindFunc(func(e *core.RecordRequestEvent) error {
		original, err := app.FindRecordById("teams", e.Record.Id)
		if err != nil {
			return err
		}
		added := diffSlice(
			original.GetStringSlice("team_members"),
			e.Record.GetStringSlice("team_members"),
		)
		for _, memberID := range added {
			if err := checkUserNotInTeam(app, memberID, e.Record.Id); err != nil {
				return err
			}
		}
		return e.Next()
	})
}

func checkUserNotInTeam(app *pocketbase.PocketBase, userID, excludeTeamID string) error {
	filter := "leader = {:user} || team_members ~ {:user}"
	params := map[string]any{"user": userID}

	if excludeTeamID != "" {
		filter += " && id != {:teamId}"
		params["teamId"] = excludeTeamID
	}

	existing, err := app.FindRecordsByFilter("teams", filter, "-created", 1, 0, params)
	if err != nil {
		return err
	}
	if len(existing) > 0 {
		// apis.NewBadRequestError replaces core.NewBadRequestError in v0.23+
		return apis.NewBadRequestError("User is already in a team", nil)
	}
	return nil
}

// diffSlice returns elements in next that are not in prev.
func diffSlice(prev, next []string) []string {
	seen := make(map[string]struct{}, len(prev))
	for _, v := range prev {
		seen[v] = struct{}{}
	}
	var added []string
	for _, v := range next {
		if _, ok := seen[v]; !ok {
			added = append(added, v)
		}
	}
	return added
}
