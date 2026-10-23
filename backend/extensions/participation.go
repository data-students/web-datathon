package extensions

import (
	"fmt"
	"net/http"

	"github.com/pocketbase/dbx"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// How a participant enters the competition. Exactly one of these is true of a
// person at any moment, which is why it is one field and not two booleans.
//
// TEAM — they lead or belong to a `teams` record.
// SOLO — they enter without one, and the organisers pair them up on the day.
//
//	It used to mean "competing alone, under `participation_name`", and the
//	name was required. Nobody competes alone: somebody without a team is
//	matched with other people looking for one, so the name asked for
//	something that was never used and the column is no longer written.
//
// A third mode, RANDOM, used to mean "queue me for a placement" beside SOLO.
// The organisers do not run an assignment, so the two modes described the same
// person and one of them promised a process that does not exist.
const (
	ParticipationTeam = "TEAM"
	ParticipationSolo = "SOLO"
)

// MaxTeamSize counts the leader. It is `team_members.maxSelect` (3) plus one,
// and the schema is what actually enforces it; this constant exists so the
// invite cap and the error messages cannot drift from that number.
const MaxTeamSize = 4

var participationValues = map[string]bool{
	ParticipationTeam: true,
	ParticipationSolo: true,
}

func registerParticipationHooks(app *pocketbase.PocketBase) {
	// A participant may declare SOLO only while unattached. Without this,
	// someone could sit in a team and also be entered alone, and the organisers
	// would have two contradictory answers about the same person.
	app.OnRecordUpdateRequest("profiles").BindFunc(func(e *core.RecordRequestEvent) error {
		mode := e.Record.GetString("participation")
		if mode == "" {
			return e.Next()
		}
		if !participationValues[mode] {
			return apis.NewBadRequestError("Unknown participation mode", nil)
		}

		owner := e.Record.GetString("uid")

		if mode == ParticipationSolo {
			if err := checkUserNotInTeam(app, owner, ""); err != nil {
				return apis.NewBadRequestError("Leave your team before entering on your own", nil)
			}
		}

		return e.Next()
	})

	// The mirror of the rule above: no joining or founding a team while a solo
	// or random declaration stands.
	app.OnRecordCreateRequest("teams").BindFunc(func(e *core.RecordRequestEvent) error {
		if e.Auth == nil {
			return apis.NewUnauthorizedError("Authentication required", nil)
		}
		if err := checkNotDeclaredAlone(app, e.Auth.Id); err != nil {
			return err
		}
		return e.Next()
	})

	app.OnRecordUpdateRequest("teams").BindFunc(func(e *core.RecordRequestEvent) error {
		original, err := app.FindRecordById("teams", e.Record.Id)
		if err != nil {
			return err
		}
		for _, memberID := range diffSlice(
			original.GetStringSlice("team_members"),
			e.Record.GetStringSlice("team_members"),
		) {
			if err := checkNotDeclaredAlone(app, memberID); err != nil {
				return err
			}
		}
		return e.Next()
	})

	registerInviteHooks(app)
	registerRosterAPI(app)
}

// checkNotDeclaredAlone refuses a team move for somebody who has said they are
// entering alone or waiting on a random placement.
func checkNotDeclaredAlone(app core.App, userID string) error {
	profile, err := findProfile(app, userID)
	if err != nil || profile == nil {
		// No profile means nothing has been declared; the team hooks and the
		// collection rules still apply.
		return nil
	}

	if profile.GetString("participation") == ParticipationSolo {
		return apis.NewBadRequestError("You are entered as a solo participant", nil)
	}
	return nil
}

func findProfile(app core.App, userID string) (*core.Record, error) {
	records, err := app.FindRecordsByFilter("profiles", "uid = {:uid}", "", 1, 0,
		map[string]any{"uid": userID})
	if err != nil {
		return nil, err
	}
	if len(records) == 0 {
		return nil, nil
	}
	return records[0], nil
}

func registerInviteHooks(app *pocketbase.PocketBase) {
	// The collection rule already restricts creation to the team's leader. What
	// it cannot express is the size cap: a team of four must not keep sending
	// invitations that can never be honoured.
	app.OnRecordCreateRequest("team_invites").BindFunc(func(e *core.RecordRequestEvent) error {
		team, err := app.FindRecordById("teams", e.Record.GetString("team"))
		if err != nil {
			return apis.NewBadRequestError("Unknown team", nil)
		}

		taken := len(team.GetStringSlice("team_members")) + 1 // + the leader
		outstanding, err := app.CountRecords("team_invites", dbx.HashExp{"team": team.Id})
		if err != nil {
			return err
		}

		if taken+int(outstanding) >= MaxTeamSize {
			return apis.NewBadRequestError(
				fmt.Sprintf("A team holds %d people including you, invitations included", MaxTeamSize), nil)
		}

		if err := e.Next(); err != nil {
			return err
		}

		teamName, code := team.GetString("name"), team.GetString("code")
		email := e.Record.GetString("email")
		sendInBackground("team invitation", func() error {
			return sendTeamInvite(app, teamName, code, email)
		})
		return nil
	})
}

// inviteEmail hands somebody a team's join code.
type inviteEmail struct {
	mailShell
	TeamName string
	Code     string
}

func sendTeamInvite(app *pocketbase.PocketBase, teamName, code, email string) error {
	data := inviteEmail{
		mailShell: shellFor(app),
		TeamName:  teamName,
		Code:      code,
	}
	data.Subject = data.Event + ": t'han convidat a l'equip " + data.TeamName
	data.Heading = "T'han convidat a un equip! 🤝"
	data.Preview = "Tens un codi per entrar a " + data.TeamName + "."
	data.ActionLabel = "Obre el portal"
	data.ActionHref = data.AppURL + "/teams"

	return sendEmail(app, email, data.Subject, "team_invite", data)
}

// registerRosterAPI shows the people on a team to the people on that team.
//
// `users` and `profiles` are readable by their owner and by staff only, so a
// member cannot load their teammates through the collections. Opening
// profiles.viewRule to fellow members would hand over the whole record —
// motivation, diet, accessibility notes, CV — in order to show a name. A
// collection rule is collection-wide and this is not, so it gets its own narrow
// route, the same way joining does (see registerTeamJoinAPI in hooks.go).
func registerRosterAPI(app *pocketbase.PocketBase) {
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		e.Router.GET("/api/teams/mine/members", teamRoster).Bind(apis.RequireAuth("users"))
		return e.Next()
	})
}

// teamMember is the whole of what one participant learns about another: a name,
// a profile photo and whether they have a place. No email, no participation
// name, and from `users` only the coarse state publicState allows. Widening this
// struct widens what every participant knows about three others, so it is the
// place to stop and think rather than the place to add a field.
type teamMember struct {
	ID        string `json:"id"`
	ProfileID string `json:"profileId"`
	Name      string `json:"name"`
	Photo     string `json:"photo"`
	IsLeader  bool   `json:"isLeader"`
	IsYou     bool   `json:"isYou"`
	// Verified, pending or rejected — never the parked decision behind a
	// pending one (see publicState). Teams form before anybody is verified,
	// so knowing which of your friends has a place is what the roster is for.
	State string `json:"state"`
}

// teamRoster answers with the caller's own team, resolved server-side from their
// authentication. There is no team id in the URL because there is no team to ask
// for but your own.
func teamRoster(re *core.RequestEvent) error {
	team, err := findUserTeam(re.App, re.Auth.Id, "")
	if err != nil {
		return re.InternalServerError("Could not load your team", err)
	}
	if team == nil {
		return re.NotFoundError("You are not in a team", nil)
	}

	leader := team.GetString("leader")
	// The leader first, then the members in the order they were stored: the
	// facepile has to hold still between reloads.
	ids := append([]string{leader}, team.GetStringSlice("team_members")...)

	members := make([]teamMember, 0, len(ids))
	// Ids are unique by construction. checkLeaderNotMember refuses a team that
	// lists its own leader among the members, but the roster is what the
	// frontend keys its facepile by, and a duplicate key there throws mid-render
	// and blanks the card — so this end does not trust the other to have held.
	seen := make(map[string]struct{}, len(ids))
	for _, id := range ids {
		if id == "" {
			continue
		}
		if _, dup := seen[id]; dup {
			continue
		}
		seen[id] = struct{}{}

		entry := teamMember{ID: id, IsLeader: id == leader, IsYou: id == re.Auth.Id, State: StatePending}
		if user, err := re.App.FindRecordById("users", id); err == nil {
			entry.State = publicState(user.GetString("status"))
		}

		// A missing profile leaves an unnamed seat rather than dropping the
		// person: the roster and the seat count must agree.
		if profile, err := findProfile(re.App, id); err == nil && profile != nil {
			entry.ProfileID = profile.Id
			entry.Name = profile.GetString("name")
			entry.Photo = profile.GetString("photo")
		}

		members = append(members, entry)
	}

	return re.JSON(http.StatusOK, map[string]any{"members": members})
}
