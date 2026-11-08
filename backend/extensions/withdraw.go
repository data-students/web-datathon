package extensions

import (
	"log"
	"net/http"
	"slices"
	"strings"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/types"
)

// Giving up a place.
//
// Places are capped, and the waitlist (waitlist.go) only moves when somebody
// leaves. POST /api/applications/withdraw is the participant's own door, the
// second transition they own after submitting; staff record the same thing for
// somebody who writes in instead.
//
// It is final. A WITHDRAWN application is out of the review, out of every
// pile and out of its team, and the QR route already refuses anybody who is
// not VERIFIED. Coming back is a conversation with staff, not a button.

// canWithdraw is every status that holds, or is waiting for, a place. A draft
// has nothing to give up yet, and a refusal has nothing left to give.
func canWithdraw(status string) bool {
	switch status {
	case StatusWaitlist, StatusPending, StatusAccepted, StatusDeclined, StatusVerified:
		return true
	default:
		return false
	}
}

func registerWithdrawAPI(app *pocketbase.PocketBase) {
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		e.Router.POST("/api/applications/withdraw", func(re *core.RequestEvent) error {
			return answerWithdrawal(re, re.Auth.Id, "")
		}).Bind(apis.RequireAuth("users"))

		// Somebody who writes in to say they cannot come. Editing their status by
		// hand would leave them holding a seat on their team, so staff go through
		// the same steps the participant's button does.
		e.Router.POST("/api/applications/{id}/withdraw", func(re *core.RequestEvent) error {
			return answerWithdrawal(re, re.Request.PathValue("id"), re.Auth.GetString("email"))
		}).Bind(apis.RequireAuth("admins"))
		return e.Next()
	})
}

// answerWithdrawal records one withdrawal and sends what it owes people. `by` is
// the member of staff recording it, empty when it is the person themselves.
func answerWithdrawal(re *core.RequestEvent, userID, by string) error {
	var held, email string
	var departure *teamDeparture
	err := re.App.RunInTransaction(func(tx core.App) error {
		user, err := tx.FindRecordById("users", userID)
		if err != nil {
			return apis.NewNotFoundError("Account not found", err)
		}
		held = user.GetString("status")
		email = user.GetString("email")
		if !canWithdraw(held) {
			return apis.NewBadRequestError("There is no place to give up on this application", nil)
		}

		if departure, err = leaveTeam(tx, user.Id); err != nil {
			return err
		}
		if err := releaseVrTurn(tx, user.Id); err != nil {
			return err
		}

		user.Set("status", StatusWithdrawn)
		user.Set("withdrawn_at", types.NowDateTime())
		user.Set("withdrawn_from", held)
		user.Set("withdrawn_by", by)
		return tx.Save(user)
	})
	if err != nil {
		return err
	}

	name := profileName(re.App, userID)
	listed := name
	if listed == "" {
		listed = email
	}
	sendInBackground("withdrawal", func() error { return sendWithdrawalEmail(re.App, email, listed) })
	sendInBackground("withdrawal notice", func() error {
		return sendWithdrawalNotice(re.App, email, listed, held, by)
	})
	if departure != nil {
		for _, notice := range teamNotices(re.App, departure, name) {
			sendInBackground("team change", func() error { return sendTeamChangeEmail(re.App, notice) })
		}
	}

	return re.JSON(http.StatusOK, map[string]string{"status": StatusWithdrawn})
}

// profileName is what somebody typed as their name, "" when they have not. A
// message greets them without one rather than by their email address.
func profileName(app core.App, userID string) string {
	profile, err := app.FindFirstRecordByData("profiles", "uid", userID)
	if err != nil {
		return ""
	}
	return strings.TrimSpace(profile.GetString("name"))
}

// teamDeparture is what somebody leaving did to a team that still exists.
type teamDeparture struct {
	TeamName string
	Code     string
	// Everybody still on it, the leader first.
	Remaining []string
	// The new leader, when the one who left was leading.
	Heir string
}

// leaveTeam takes somebody off whatever team they are on, so the seat they held
// is free for the people still coming. A leader on their own takes the team with
// them, since there is nobody left for it to belong to. Nil when no team is left
// to tell.
func leaveTeam(tx core.App, userID string) (*teamDeparture, error) {
	team, err := findUserTeam(tx, userID, "")
	if err != nil || team == nil {
		return nil, err
	}

	members := team.GetStringSlice("team_members")
	leader := team.GetString("leader")
	heir := ""
	if leader != userID {
		members = slices.DeleteFunc(members, func(id string) bool { return id == userID })
	} else {
		if len(members) == 0 {
			return nil, tx.Delete(team)
		}
		heir = pickHeir(members, func(id string) string {
			member, err := tx.FindRecordById("users", id)
			if err != nil {
				return ""
			}
			return member.GetString("status")
		})
		leader = heir
		members = slices.DeleteFunc(members, func(id string) bool { return id == heir })
		team.Set("leader", leader)
	}
	team.Set("team_members", members)
	if err := tx.Save(team); err != nil {
		return nil, err
	}

	return &teamDeparture{
		TeamName:  team.GetString("name"),
		Code:      team.GetString("code"),
		Remaining: append([]string{leader}, members...),
		Heir:      heir,
	}, nil
}

// pickHeir chooses who leads once the leader has gone: the longest-standing
// member with a place, then the longest-standing who has not been turned away,
// then whoever has been there longest. A team should not end up led by somebody
// who is not coming. `members` is in joining order.
func pickHeir(members []string, statusOf func(string) string) string {
	rank := func(id string) int {
		switch statusOf(id) {
		case StatusVerified:
			return 0
		case StatusRejected, StatusWithdrawn:
			return 2
		default:
			return 1
		}
	}
	heir := members[0]
	for _, id := range members[1:] {
		if rank(id) < rank(heir) {
			heir = id
		}
	}
	return heir
}

// teamChangeEmail tells one teammate what changed. One message per person, so
// nobody's address reaches anybody else.
type teamChangeEmail struct {
	mailShell
	To   string
	Name string
	// Who left, by name; empty when they never gave one.
	Left     string
	TeamName string
	Code     string
	Free     int
	YouLead  bool
	// The new leader's name, for everybody else; empty when it did not change
	// or they never gave one.
	NewLeader string
}

// teamNotices is one message per teammate who is still in the running. Built
// before the request ends, so the goroutines that send them read no records.
func teamNotices(app core.App, departure *teamDeparture, left string) []teamChangeEmail {
	shell := shellFor(app)
	free := MaxTeamSize - len(departure.Remaining)
	newLeader := ""
	if departure.Heir != "" {
		newLeader = profileName(app, departure.Heir)
	}

	var notices []teamChangeEmail
	for _, id := range departure.Remaining {
		member, err := app.FindRecordById("users", id)
		if err != nil {
			log.Println("Could not read", id, "to tell them about their team:", err)
			continue
		}
		if status := member.GetString("status"); status == StatusRejected || status == StatusWithdrawn {
			continue
		}
		notice := teamChangeEmail{
			mailShell: shell,
			To:        member.GetString("email"),
			Name:      profileName(app, id),
			Left:      left,
			TeamName:  departure.TeamName,
			Code:      departure.Code,
			Free:      free,
			YouLead:   id == departure.Heir,
		}
		if !notice.YouLead {
			notice.NewLeader = newLeader
		}
		notices = append(notices, notice)
	}
	return notices
}

func renderTeamChangeEmail(data teamChangeEmail) (subject, html string, err error) {
	data.Subject = data.Event + ": canvis a l'equip " + data.TeamName
	data.Heading = "Hi ha canvis al teu equip"
	data.Preview = "Algú ha deixat " + data.TeamName + "."
	data.ActionLabel = "Veure l'equip"
	data.ActionHref = data.AppURL + "/teams"
	html, err = renderEmail("team_member_left", data)
	return data.Subject, html, err
}

func sendTeamChangeEmail(app core.App, data teamChangeEmail) error {
	subject, html, err := renderTeamChangeEmail(data)
	if err != nil {
		return err
	}
	return sendHTML(app, data.To, subject, html)
}

// withdrawalEmail confirms the place was given up, to the person who gave it.
type withdrawalEmail struct {
	mailShell
	Name string
}

func sendWithdrawalEmail(app core.App, email, name string) error {
	data := withdrawalEmail{mailShell: shellFor(app), Name: name}
	data.Subject = data.Event + ": has renunciat a la plaça"
	data.Heading = "Gràcies per avisar-nos"
	data.Preview = "Hem alliberat la teva plaça perquè la pugui fer servir algú altre."

	return sendEmail(app, email, data.Subject, "withdrawal", data)
}

// withdrawalNotice tells the organisers that a place has come free, so the
// next person on the waitlist can be admitted. It goes to the address
// applicants write to (CONTACT_EMAIL), which is the registrations inbox.
type withdrawalNotice struct {
	mailShell
	Name  string
	Email string
	// What they had when they left, in words staff use.
	Held string
	// The member of staff who recorded it; empty when they did it themselves.
	By string
}

// heldLabel is how a status reads in the notice. A parked decision is named
// as such: an ACCEPTED that leaves frees a place nobody has been told about.
var heldLabel = map[string]string{
	StatusWaitlist: "a la llista d'espera",
	StatusPending:  "pendent de revisió",
	StatusAccepted: "acceptada, encara sense notificar",
	StatusDeclined: "rebutjada, encara sense notificar",
	StatusVerified: "amb plaça confirmada",
}

func sendWithdrawalNotice(app core.App, email, name, held, by string) error {
	// Not the shell's Contact, which falls back to the sender address: a
	// notice mailed to no-reply@ is a notice nobody reads.
	to := env("CONTACT_EMAIL")
	if to == "" {
		log.Println("No CONTACT_EMAIL set: nobody was told that", email, "gave up their place")
		return nil
	}
	data := withdrawalNotice{mailShell: shellFor(app), Name: name, Email: email, Held: heldLabel[held], By: by}
	data.Subject = data.Event + ": " + name + " ha renunciat a la plaça"
	data.Heading = "Una baixa"
	data.Preview = name + " ha renunciat a la plaça."
	data.ActionLabel = "Obrir les sol·licituds"
	data.ActionHref = data.AppURL + "/admin/review"

	return sendEmail(app, to, data.Subject, "withdrawal_notice", data)
}
