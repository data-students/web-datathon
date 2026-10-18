package extensions

import (
	"log"
	"net/http"
	"slices"
	"strings"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// Giving up a place.
//
// Places are capped, and the waitlist (waitlist.go) only moves when somebody
// leaves. Until now leaving meant writing an email and staff editing the
// record by hand; POST /api/applications/withdraw is the participant's own
// door, the second transition they own after submitting.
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
		e.Router.POST("/api/applications/withdraw", withdrawApplication).Bind(apis.RequireAuth("users"))
		return e.Next()
	})
}

func withdrawApplication(re *core.RequestEvent) error {
	var held string
	err := re.App.RunInTransaction(func(tx core.App) error {
		user, err := tx.FindRecordById("users", re.Auth.Id)
		if err != nil {
			return apis.NewNotFoundError("Account not found", err)
		}
		held = user.GetString("status")
		if !canWithdraw(held) {
			return apis.NewBadRequestError("There is no place to give up on this application", nil)
		}

		if err := leaveTeam(tx, user.Id); err != nil {
			return err
		}

		user.Set("status", StatusWithdrawn)
		return tx.Save(user)
	})
	if err != nil {
		return err
	}

	email := re.Auth.GetString("email")
	name := email
	if profile, err := re.App.FindFirstRecordByData("profiles", "uid", re.Auth.Id); err == nil {
		if n := strings.TrimSpace(profile.GetString("name")); n != "" {
			name = n
		}
	}

	sendInBackground("withdrawal", func() error { return sendWithdrawalEmail(re.App, email, name) })
	sendInBackground("withdrawal notice", func() error {
		return sendWithdrawalNotice(re.App, email, name, held)
	})

	return re.JSON(http.StatusOK, map[string]string{"status": StatusWithdrawn})
}

// leaveTeam takes somebody off whatever team they are on, so the seat they
// held is free for the people still coming. A leader hands the team to the
// member who has been on it longest; a leader on their own takes the team
// with them, since there is nobody left for it to belong to.
func leaveTeam(tx core.App, userID string) error {
	team, err := findUserTeam(tx, userID, "")
	if err != nil || team == nil {
		return err
	}

	members := team.GetStringSlice("team_members")
	if team.GetString("leader") != userID {
		team.Set("team_members", slices.DeleteFunc(members, func(id string) bool { return id == userID }))
		return tx.Save(team)
	}

	if len(members) == 0 {
		return tx.Delete(team)
	}
	team.Set("leader", members[0])
	team.Set("team_members", members[1:])
	return tx.Save(team)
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

func sendWithdrawalNotice(app core.App, email, name, held string) error {
	// Not the shell's Contact, which falls back to the sender address: a
	// notice mailed to no-reply@ is a notice nobody reads.
	to := env("CONTACT_EMAIL")
	if to == "" {
		log.Println("No CONTACT_EMAIL set: nobody was told that", email, "gave up their place")
		return nil
	}
	data := withdrawalNotice{mailShell: shellFor(app), Name: name, Email: email, Held: heldLabel[held]}
	data.Subject = data.Event + ": " + name + " ha renunciat a la plaça"
	data.Heading = "Una baixa"
	data.Preview = name + " ha renunciat a la plaça des del portal."
	data.ActionLabel = "Obrir les sol·licituds"
	data.ActionHref = data.AppURL + "/admin/review"

	return sendEmail(app, to, data.Subject, "withdrawal_notice", data)
}
