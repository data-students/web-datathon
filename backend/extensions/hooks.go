package extensions

import (
	"bytes"
	"html/template"
	"log"
	"net/mail"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/mailer"
)

var welcomeTemplate = template.Must(template.ParseFiles("templates/welcome.html"))

func Register(app *pocketbase.PocketBase) {
	registerUserHooks(app)
	registerTeamHooks(app)
	RegisterAPIRoutes(app)
}

func registerUserHooks(app *pocketbase.PocketBase) {
	app.OnRecordAfterCreateSuccess("users").BindFunc(func(e *core.RecordEvent) error {
		if err := createProfile(app, e.Record); err != nil {
			return err
		}
		if err := sendWelcomeEmail(app, e.Record.GetString("email")); err != nil {
			log.Println("Failed to send welcome email:", err)
		}
		return nil
	})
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