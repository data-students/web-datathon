package extensions

import (
	"bytes"
	"html/template"
	"log"
	"net/http"
	"net/mail"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/mailer"
)

var welcomeTemplate = template.Must(template.ParseFiles("templates/welcome.html"))
var registrationSuccessTemplate = template.Must(template.ParseFiles("templates/registration_success.html"))

func Register(app *pocketbase.PocketBase) {
	registerUserHooks(app)
	registerTeamHooks(app)
	registerApplicationHooks(app)
	RegisterAPIRoutes(app)
}

func registerUserHooks(app *pocketbase.PocketBase) {
	app.OnRecordAfterCreateSuccess("users").BindFunc(func(e *core.RecordEvent) error {
		if e.Record.GetString("status") == "" {
			e.Record.Set("status", StatusDraft)
			if err := app.Save(e.Record); err != nil {
				return err
			}
		}
		if err := sendWelcomeEmail(app, e.Record.GetString("email")); err != nil {
			log.Println("Failed to send welcome email:", err)
		}
		return nil
	})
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

// sendRegistrationSuccessEmail fires once, when a participant's application
// actually moves from DRAFT to PENDING (see submitApplication in
// application.go) — not on every draft save.
func sendRegistrationSuccessEmail(app core.App, user *core.Record, profile *core.Record) error {
	var body bytes.Buffer
	if err := registrationSuccessTemplate.Execute(&body, map[string]any{
		"Name":  profile.GetString("name"),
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

	registerTeamJoinAPI(app)
}

// registerTeamJoinAPI exposes joining a team as its own endpoint rather than
// opening teams.updateRule to non-members. updateRule is scoped to the leader
// and existing members (see 1786722302_fix_teams.js), which is correct for
// editing a team but leaves no path for a newcomer to add themselves — a
// collection rule can't tell "joining with a valid code" apart from "editing
// someone else's team", so joining gets its own narrow route instead.
func registerTeamJoinAPI(app *pocketbase.PocketBase) {
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		e.Router.POST("/api/teams/join/{code}", joinTeamByCode).Bind(apis.RequireAuth("users"))
		return e.Next()
	})
}

// joinTeamByCode adds the authenticated user to the team with the given code,
// applying the same membership and capacity rules a direct edit would have.
func joinTeamByCode(re *core.RequestEvent) error {
	code := re.Request.PathValue("code")

	teams, err := re.App.FindRecordsByFilter("teams", "code = {:code}", "", 1, 0, map[string]any{"code": code})
	if err != nil || len(teams) == 0 {
		return re.NotFoundError("No team with that code", err)
	}
	team := teams[0]

	if err := checkUserNotInTeam(re.App, re.Auth.Id, ""); err != nil {
		return err
	}

	members := team.GetStringSlice("team_members")
	if len(members) >= 3 {
		return re.BadRequestError("Team is full", nil)
	}

	team.Set("team_members", append(members, re.Auth.Id))
	if err := re.App.Save(team); err != nil {
		return re.InternalServerError("Could not join team", err)
	}

	return re.JSON(http.StatusOK, team)
}

func checkUserNotInTeam(app core.App, userID, excludeTeamID string) error {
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