package extensions

import (
	"fmt"
	"log"
	"net/http"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/types"
)

// A message to everybody in one status, sent once per person.
//
// Each goes out through the same background send as the decisions (dispatch.go),
// and each person is stamped as their mail goes, so pressing send again finishes
// the list rather than repeating it. A failed mail clears the stamp, so a mail
// host going down mid-list leaves those people to be sent to again instead of
// marked as told. Each has its own switch, and off means its routes do not exist.

// announcement is one such message.
type announcement struct {
	// The path under /api/announcements/.
	Route string
	// How the send reads on the staff screens' progress corner.
	Pile string
	// Whether staff may send it: the copy has to be signed off first.
	Enabled func() bool
	// Who it is for, and the field that says it reached them.
	Status string
	Stamp  string
	// Narrows Status further, as an SQL condition on `users`; empty for nobody
	// else. It is part of who the message is for everywhere that is decided:
	// the counts, the list a send starts with, and the check before each mail.
	Also string
	// Sends one person their copy.
	Send func(app core.App, user *core.Record) error
	// A copy of every version of the message, to read before anybody gets it.
	Previews func(app core.App) []emailPreview
}

// emailPreview is one version of a message, already drawn.
type emailPreview struct {
	Variant string
	Subject string
	HTML    string
}

// announcementState is what the staff dashboard needs to offer the send.
type announcementState struct {
	// People in the status who have not had it yet.
	Pending int `json:"pending"`
	// People in the status who already have.
	Sent int `json:"sent"`
}

func registerAnnouncementAPI(app *pocketbase.PocketBase, a announcement) {
	if !a.Enabled() {
		return
	}
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		route := "/api/announcements/" + a.Route

		e.Router.GET(route, func(re *core.RequestEvent) error {
			pending, sent, err := a.counts(re.App)
			if err != nil {
				return re.InternalServerError("Could not count who has had it", err)
			}
			return re.JSON(http.StatusOK, announcementState{Pending: pending, Sent: sent})
		}).Bind(apis.RequireAuth("admins"))

		// Starts the send and answers at once with the job, already sized.
		// 409 while another send is running.
		e.Router.POST(route, func(re *core.RequestEvent) error {
			var users []*core.Record
			err := re.App.RecordQuery("users").AndWhere(a.audience("=")).OrderBy("created").All(&users)
			if err != nil {
				return re.InternalServerError("Could not read who it is for", err)
			}
			if !startJob(a.Pile, len(users)) {
				return re.Error(http.StatusConflict, "Another send is still running", nil)
			}

			ids := make([]string, len(users))
			for i, user := range users {
				ids[i] = user.Id
			}
			go runJob(re.App, ids, a.deliver)

			return re.JSON(http.StatusAccepted, dispatchSnapshot())
		}).Bind(apis.RequireAuth("admins"))

		// Every version, to the member of staff who asked and to nobody else.
		e.Router.POST(route+"/preview", func(re *core.RequestEvent) error {
			to := re.Auth.GetString("email")
			previews := a.Previews(re.App)
			for _, preview := range previews {
				subject := "[Prova: " + preview.Variant + "] " + preview.Subject
				if err := sendHTML(re.App, to, subject, preview.HTML); err != nil {
					if holdOff(err) {
						return re.Error(http.StatusServiceUnavailable, "The mail host asked us to wait; try again later", nil)
					}
					return re.InternalServerError("Could not send the preview", err)
				}
			}
			return re.JSON(http.StatusOK, map[string]any{"sent": len(previews), "to": to})
		}).Bind(apis.RequireAuth("admins"))

		return e.Next()
	})
}

// audience is who the message is for: in Status, past Also, and with the stamp
// empty (stamped "=") or set ("!=").
func (a announcement) audience(stamped string) dbx.Expression {
	cond := fmt.Sprintf("status = {:status} AND %s %s ''", a.Stamp, stamped)
	if a.Also != "" {
		cond += " AND (" + a.Also + ")"
	}
	return dbx.NewExp(cond, dbx.Params{"status": a.Status})
}

func (a announcement) counts(app core.App) (pending, sent int, err error) {
	count := func(stamped string) (int, error) {
		n, err := app.CountRecords("users", a.audience(stamped))
		return int(n), err
	}
	if pending, err = count("="); err != nil {
		return 0, 0, err
	}
	if sent, err = count("!="); err != nil {
		return 0, 0, err
	}
	return pending, sent, nil
}

// deliver mails one person, if they are still who it is for and have not had
// it. The error is the mail host asking to be left alone.
func (a announcement) deliver(app core.App, id string) (bool, error) {
	user, err := app.FindRecordById("users", id)
	if err != nil {
		log.Println("Could not read", id, "for", a.Route+":", err)
		return false, nil
	}
	// Moved on, or was reached by an earlier send, since this one started.
	if still, err := app.CountRecords("users", a.audience("="), dbx.HashExp{"id": id}); err != nil || still == 0 {
		return false, nil
	}
	return sendStamped(id,
		func() error {
			user.Set(a.Stamp, types.NowDateTime())
			return app.Save(user)
		},
		func() error {
			user.Set(a.Stamp, "")
			return app.Save(user)
		},
		func() error { return a.Send(app, user) })
}

// sendStamped sends one message, stamped first so that a crash mid-send cannot
// mail somebody twice. A send that fails takes the stamp back and counts as not
// sent, so pressing send again reaches them. The error is returned only when the
// mail host asked to be left alone, which stops the list.
func sendStamped(id string, stamp, unstamp, send func() error) (bool, error) {
	if err := stamp(); err != nil {
		log.Println("Could not stamp", id, err)
		return false, nil
	}
	if err := send(); err != nil {
		log.Println("Failed to send to", id, err)
		if err := unstamp(); err != nil {
			log.Println("Could not take the stamp back from", id, err)
		}
		if holdOff(err) {
			return false, err
		}
		return false, nil
	}
	return true, nil
}
