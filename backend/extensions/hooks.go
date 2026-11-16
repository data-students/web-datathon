package extensions

import (
	"embed"
	"log"
	"net/http"
	"net/mail"
	"slices"
	"strings"
	"time"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// The participant states live in status.go.

// Embedded rather than read from disk so the binary never depends on its
// working directory or on the image copying an extra folder. The messages are
// parsed in mail.go, which also owns the shell they are drawn in.
//
//go:embed templates/*.html
var templatesFS embed.FS

func Register(app *pocketbase.PocketBase) {
	registerBootstrap(app)
	registerUserHooks(app)
	registerApplicationHooks(app)
	registerTeamHooks(app)
	registerParticipationHooks(app)
	registerRealtimeKeepalive(app)
	registerDispatchAPI(app)
	RegisterAPIRoutes(app)
	registerMissions(app)
	registerMeals(app)
	registerTickets(app)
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

	// The create-side twin of the update guard below. A new participant starts
	// at DRAFT whatever the request says, because OAuth2 signup forwards the
	// client's `createData` into this record and the schema cannot restrict a
	// field's value by who is writing it.
	app.OnRecordCreateRequest("users").BindFunc(func(e *core.RecordRequestEvent) error {
		if !isStaff(e) {
			e.Record.Set("status", StatusDraft)
		}
		return e.Next()
	})

	// users.updateRule is "id = @request.auth.id", and `status` is an ordinary
	// field of that collection, so without this guard any participant could
	// PATCH their own record to VERIFIED and walk straight past staff review.
	// PocketBase has no per-field rules, so it has to be enforced here.
	//
	// A participant may not move their own status *at all*: submitting goes
	// through POST /api/applications/submit (see application.go), which checks
	// completeness and saves the record itself. One door, not two.
	//
	// `submitted_at` is guarded for the same reason: the review queue is ordered
	// by it, so a participant who could write it could jump the queue.
	app.OnRecordUpdateRequest("users").BindFunc(func(e *core.RecordRequestEvent) error {
		original, err := app.FindRecordById("users", e.Record.Id)
		if err != nil {
			return err
		}

		if isStaff(e) {
			return e.Next()
		}
		if original.GetString("status") != e.Record.GetString("status") {
			return apis.NewForbiddenError("Only staff can change the verification status", nil)
		}
		if !original.GetDateTime("submitted_at").Equal(e.Record.GetDateTime("submitted_at")) {
			return apis.NewForbiddenError("The submission time is set by the server", nil)
		}
		for _, field := range serverKeptUserFields {
			if !original.GetDateTime(field).Equal(e.Record.GetDateTime(field)) || original.GetString(field) != e.Record.GetString(field) {
				return apis.NewForbiddenError("That field is kept by the server", nil)
			}
		}
		return e.Next()
	})

	app.OnRecordAfterCreateSuccess("users").BindFunc(func(e *core.RecordEvent) error {
		if err := createProfile(app, e.Record); err != nil {
			return err
		}
		email := e.Record.GetString("email")
		sendInBackground("welcome", func() error { return sendWelcomeEmail(app, email) })
		return e.Next()
	})

	// The provider knows the applicant's name and we were throwing it away:
	// `users` has no name field to keep it in, so the portal fell back to the
	// local part of the address and greeted people as "roberto.nsoni.konyk".
	// The name belongs on the profile anyway — that is where the form asks for
	// it — so it goes there, and the greeting and the form both find it.
	app.OnRecordAuthWithOAuth2Request("users").BindFunc(func(e *core.RecordAuthWithOAuth2RequestEvent) error {
		// Before e.Next() a first-time applicant has no record yet, and the
		// profile is created by the hook above once they do.
		if err := e.Next(); err != nil {
			return err
		}
		if e.Record == nil || e.OAuth2User == nil {
			return nil
		}
		if err := offerProfileName(app, e.Record.Id, e.OAuth2User.Name); err != nil {
			// Somebody is signing in. Whatever went wrong with their profile,
			// it is not a reason to refuse them the session.
			log.Println("Could not store the provider's name for", e.Record.Id, err)
		}
		return nil
	})
}

// offerProfileName writes the name the OAuth2 provider gave us onto the
// profile, and only into an empty field.
//
// It runs on every OAuth2 sign-in rather than only on signup, so an account
// that pre-dates this gets its name on the next visit. "Only into an empty
// field" is what makes that safe: the form writes the same column, and what
// somebody typed about their own name always outranks what Google thinks it is.
func offerProfileName(app *pocketbase.PocketBase, userID, name string) error {
	name = strings.TrimSpace(name)
	if name == "" {
		return nil
	}

	profile, err := app.FindFirstRecordByData("profiles", "uid", userID)
	if err != nil {
		return err
	}
	if strings.TrimSpace(profile.GetString("name")) != "" {
		return nil
	}

	profile.Set("name", name)
	return app.Save(profile)
}

// serverKeptUserFields are the columns on `users` that record what the server
// did: who has been mailed and how somebody left. `users.updateRule` is the
// account's owner and rules have no per-field form, so without this anybody could
// rewrite their own history, or take themselves off a mailing.
var serverKeptUserFields = []string{"reminded_at", "draft_nudged_at", "thanked_at", "withdrawn_at", "withdrawn_from", "withdrawn_by"}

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

// sender is who every message the app sends comes from: the configured address,
// under the configured display name, so a participant's inbox shows the event
// rather than a bare address.
func sender(app core.App) mail.Address {
	meta := app.Settings().Meta
	return mail.Address{Address: meta.SenderAddress, Name: meta.SenderName}
}

// welcomeEmail greets a new account and points it at the form.
//
// The distinction it exists to make: signing in created an account, and an
// account is not an application. The message used to say "You're all set",
// which was the opposite of true — the form had not been sent and nobody was
// going to review anything.
type welcomeEmail struct {
	mailShell
	Email string
}

func sendWelcomeEmail(app *pocketbase.PocketBase, email string) error {
	data := welcomeEmail{mailShell: shellFor(app), Email: email}
	data.Subject = data.Event + ": acaba la teva inscripció"
	data.Heading = "Et donem la benvinguda! 👋"
	data.Preview = "El teu compte ja existeix, però encara falta enviar el formulari."
	data.ActionLabel = "Completa la inscripció"
	data.ActionHref = data.AppURL + "/profile"

	return sendEmail(app, email, data.Subject, "welcome", data)
}

// registrationEmail confirms that the form arrived. It carries no action,
// because there is nothing for the applicant to do next and a button would
// invent one.
type registrationEmail struct {
	mailShell
	Name string
}

// sendRegistrationSuccessEmail fires once, when a participant's application
// actually moves from DRAFT to PENDING (see submitApplication in
// application.go) — not on every draft save. The name comes from the profile
// because that is where the form writes it; `users` only holds the login
// identity.
func sendRegistrationSuccessEmail(app core.App, email, name string) error {
	data := registrationEmail{mailShell: shellFor(app), Name: name}
	data.Subject = data.Event + ": hem rebut la teva inscripció"
	data.Heading = "Inscripció rebuda! 📨"
	data.Preview = "Ja està a les nostres mans. T'escriurem amb la resposta."

	return sendEmail(app, email, data.Subject, "registration_success", data)
}

// sendWaitlistEmail is the confirmation for a form that arrived after the
// places ran out. It says the form is safe with us and that a place depends on
// somebody else leaving one, so a reply can be a long time coming or never.
func sendWaitlistEmail(app core.App, email, name string) error {
	data := registrationEmail{mailShell: shellFor(app), Name: name}
	data.Subject = data.Event + ": estàs a la llista d'espera"
	data.Heading = "Ets a la llista d'espera ⏳"
	data.Preview = "Les places s'han esgotat, però la teva sol·licitud ja és a la cua."

	return sendEmail(app, email, data.Subject, "registration_waitlist", data)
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
		if err := checkTeamEdit(e, original); err != nil {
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

	// On the model hooks, not the request hooks: joinTeamByCode saves with the
	// model API, which does not run the request hooks at all, and every rule
	// repeated there is a rule that can be forgotten by the next endpoint. This
	// one holds on every path a team is written by, including paths not yet
	// written.
	teamSaveGuard := func(e *core.RecordEvent) error {
		if err := checkLeaderNotMember(e.Record); err != nil {
			return err
		}
		return e.Next()
	}
	app.OnRecordCreate("teams").BindFunc(teamSaveGuard)
	app.OnRecordUpdate("teams").BindFunc(teamSaveGuard)

	registerTeamJoinAPI(app)
}

// checkTeamEdit decides who may change what on a team. teams.updateRule lets
// the leader and every member through, because a member has to be able to
// leave; a rule cannot say "only by removing yourself", so this does.
//
//   - Nobody changes `leader` or `code`: the first is who answers for the team,
//     the second is what the team has already handed out.
//   - Nobody is added by a PATCH. People join through POST /api/teams/join,
//     which checks them; writing someone in would enrol them without asking.
//   - The leader may rename, pick a challenge and remove members.
//   - A member may do one thing: take themselves off the list.
func checkTeamEdit(e *core.RecordRequestEvent, original *core.Record) error {
	if isStaff(e) {
		return nil
	}

	// With the presentations on, the challenge has a deadline (tickets_challenge.go):
	// the leader may change it as often as they like until then, same as a
	// member picking through pickChallenge, but not after — only staff do, past
	// that point.
	if pitchEnabled() && e.Record.GetString("challenge") != original.GetString("challenge") &&
		!challengePickOpen(e.App, time.Now()) {
		return apis.NewForbiddenError("The challenge can no longer be changed", nil)
	}

	for _, field := range []string{"leader", "code"} {
		if e.Record.GetString(field) != original.GetString(field) {
			return apis.NewForbiddenError("A team's leader and code cannot be changed", nil)
		}
	}

	before := original.GetStringSlice("team_members")
	after := e.Record.GetStringSlice("team_members")

	if len(diffSlice(before, after)) > 0 {
		return apis.NewBadRequestError("Members join a team with its code", nil)
	}

	if e.Auth.Id == original.GetString("leader") {
		return nil
	}

	removed := diffSlice(after, before)
	onlyLeaving := len(removed) == 1 && removed[0] == e.Auth.Id &&
		e.Record.GetString("name") == original.GetString("name") &&
		e.Record.GetString("challenge") == original.GetString("challenge")

	if !onlyLeaving {
		return apis.NewForbiddenError("Only the team leader can change the team; a member can only leave it", nil)
	}
	return nil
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
// applying the same membership, participation and capacity rules a direct edit
// would have. It saves the record with the model API, which does not run the
// update-request hooks above, so every one of those rules is repeated here
// rather than assumed.
func joinTeamByCode(re *core.RequestEvent) error {
	if !canTeamUp(re.Auth.GetString("status")) {
		return re.ForbiddenError("A participant who has been turned down cannot join a team", nil)
	}

	code := re.Request.PathValue("code")

	teams, err := re.App.FindRecordsByFilter("teams", "code = {:code}", "", 1, 0,
		map[string]any{"code": code})
	if err != nil || len(teams) == 0 {
		return re.NotFoundError("No team with that code", err)
	}
	team := teams[0]

	if err := checkUserNotInTeam(re.App, re.Auth.Id, ""); err != nil {
		return err
	}

	// Entering alone or waiting on a random placement closes this door, the
	// same way it closes founding a team.
	if err := checkNotDeclaredAlone(re.App, re.Auth.Id); err != nil {
		return err
	}

	members := team.GetStringSlice("team_members")
	if len(members)+1 >= MaxTeamSize {
		return re.BadRequestError("Team is full", nil)
	}

	team.Set("team_members", append(members, re.Auth.Id))
	if err := re.App.Save(team); err != nil {
		return re.InternalServerError("Could not join team", err)
	}

	return re.JSON(http.StatusOK, team)
}

// findUserTeam returns the team a user leads or belongs to, or nil when they
// have none. `excludeTeamID` skips one record, which is what lets an update to a
// team ask "is this person in some *other* team".
//
// This is the one definition of membership. The roster endpoint reads it and the
// guard below enforces it, so the two cannot drift into disagreeing about who is
// on a team.
func findUserTeam(app core.App, userID, excludeTeamID string) (*core.Record, error) {
	filter := "leader = {:user} || team_members ~ {:user}"
	params := map[string]any{"user": userID}

	if excludeTeamID != "" {
		filter += " && id != {:teamId}"
		params["teamId"] = excludeTeamID
	}

	existing, err := app.FindRecordsByFilter("teams", filter, "-created", 1, 0, params)
	if err != nil {
		return nil, err
	}
	if len(existing) == 0 {
		return nil, nil
	}
	return existing[0], nil
}

// checkLeaderNotMember refuses a team that also lists its own leader in
// `team_members`. Nothing else stops that pairing: teams.updateRule lets the
// leader edit their own record, and checkUserNotInTeam excludes the very team
// being edited, so "add myself as a member" is an otherwise legal save that puts
// one person on the team twice. The roster de-duplicates as well; this is the
// end that keeps the state from being written in the first place.
//
// It is bound to the model save hooks rather than the request hooks, so it holds
// for a model save as much as for a PATCH. Checking the record as it will be
// saved covers both directions — adding the leader to the members and promoting
// a member to leader.
func checkLeaderNotMember(record *core.Record) error {
	leader := record.GetString("leader")
	if leader == "" {
		return nil
	}
	if slices.Contains(record.GetStringSlice("team_members"), leader) {
		return apis.NewBadRequestError("The leader is already on the team", nil)
	}
	return nil
}

func checkUserNotInTeam(app core.App, userID, excludeTeamID string) error {
	existing, err := findUserTeam(app, userID, excludeTeamID)
	if err != nil {
		return err
	}
	if existing != nil {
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
