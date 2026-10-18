package extensions

import (
	"log"
	"net/http"
	"strings"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/types"
)

// The pre-event reminder: one message to everybody with a confirmed place,
// a few days out, saying the weekend is close, what to bring, where the
// schedule is — and that a place they cannot use is somebody else's, given
// up from the portal in one press (withdraw.go).
//
// It goes out through the same background send as the decisions (dispatch.go)
// and follows the same rule: `reminded_at` is written per person as their
// mail goes, so pressing send again finishes the list instead of repeating
// it, and a restart mid-send loses nothing but the progress bar.

// reminderEnabled is the switch that lets staff send the reminder at all.
// Off — unset — the routes are not registered, so there is nothing to press
// and nothing to call: the copy has to be signed off, and the schedule it
// links to published, before anybody can mail every participant.
func reminderEnabled() bool {
	return EnvBool("REMINDER_ENABLED")
}

// reminderPile is how the send reads on the staff screens' progress corner.
const reminderPile = "REMINDER"

// reminderState is what the staff dashboard needs to offer the send.
type reminderState struct {
	// Confirmed places that have not had the reminder yet.
	Pending int `json:"pending"`
	// Confirmed places that already have.
	Sent int `json:"sent"`
}

func registerReminderAPI(app *pocketbase.PocketBase) {
	if !reminderEnabled() {
		return
	}
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		e.Router.GET("/api/announcements/reminder", func(re *core.RequestEvent) error {
			pending, sent, err := reminderCounts(re.App)
			if err != nil {
				return re.InternalServerError("Could not count the reminders", err)
			}
			return re.JSON(http.StatusOK, reminderState{Pending: pending, Sent: sent})
		}).Bind(apis.RequireAuth("admins"))

		// Starts the send and answers at once with the job, already sized.
		// 409 while another send is running.
		e.Router.POST("/api/announcements/reminder", func(re *core.RequestEvent) error {
			users, err := re.App.FindRecordsByFilter("users",
				"status = {:status} && reminded_at = ''", "created", 0, 0,
				map[string]any{"status": StatusVerified})
			if err != nil {
				return re.InternalServerError("Could not read who has a place", err)
			}
			if !startJob(reminderPile, len(users)) {
				return re.Error(http.StatusConflict, "Another send is still running", nil)
			}

			ids := make([]string, len(users))
			for i, user := range users {
				ids[i] = user.Id
			}
			go runJob(re.App, ids, sendReminder)

			return re.JSON(http.StatusAccepted, dispatchSnapshot())
		}).Bind(apis.RequireAuth("admins"))

		return e.Next()
	})
}

func reminderCounts(app core.App) (pending, sent int, err error) {
	p, err := app.CountRecords("users", dbx.NewExp("status = {:status} AND reminded_at = ''", dbx.Params{"status": StatusVerified}))
	if err != nil {
		return 0, 0, err
	}
	s, err := app.CountRecords("users", dbx.NewExp("status = {:status} AND reminded_at != ''", dbx.Params{"status": StatusVerified}))
	if err != nil {
		return 0, 0, err
	}
	return int(p), int(s), nil
}

// sendReminder mails one person, if they still have a place and have not
// been reminded, and stamps them. The stamp comes first: a mail that fails
// after it is logged, not resent, because a second copy is worse than none.
func sendReminder(app core.App, id string) bool {
	user, err := app.FindRecordById("users", id)
	if err != nil {
		log.Println("Could not read", id, "for the reminder:", err)
		return false
	}
	// Withdrew, or was reminded by an earlier send, since this one started.
	if user.GetString("status") != StatusVerified || !user.GetDateTime("reminded_at").IsZero() {
		return false
	}

	user.Set("reminded_at", types.NowDateTime())
	if err := app.Save(user); err != nil {
		log.Println("Could not stamp the reminder for", id, err)
		return false
	}

	data := reminderEmail{mailShell: shellFor(app), Name: user.GetString("email")}
	if profile, err := app.FindFirstRecordByData("profiles", "uid", id); err == nil {
		if name := strings.TrimSpace(profile.GetString("name")); name != "" {
			data.Name = name
		}
	}
	if err := sendReminderEmail(app, user.GetString("email"), data); err != nil {
		log.Println("Failed to send the reminder to", id, err)
	}
	return true
}

type reminderEmail struct {
	mailShell
	Name string
	// The landing's schedule section, where the programme is published.
	ScheduleHref string
	// The portal's front page, where the withdraw button is.
	PortalHref string
}

func renderReminderEmail(data reminderEmail) (subject, html string, err error) {
	data.Subject = data.Event + ": ens veiem aviat!"
	data.Heading = "La Datathon ja és aquí! 🚀"
	data.Preview = "Què portar, l'horari, i què fer si al final no pots venir."
	data.ScheduleHref = data.AppURL + "/#horari"
	data.PortalHref = data.AppURL + "/dashboard"
	data.ActionLabel = "Anar al portal"
	data.ActionHref = data.PortalHref

	html, err = renderEmail("reminder", data)
	return data.Subject, html, err
}

func sendReminderEmail(app core.App, to string, data reminderEmail) error {
	subject, html, err := renderReminderEmail(data)
	if err != nil {
		return err
	}
	return sendHTML(app, to, subject, html)
}
