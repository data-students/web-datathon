package extensions

import (
	"fmt"
	"log"
	"net/http"
	"sync"
	"time"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// Sending a pile of decisions, in the background.
//
// Each decision is one status change and one mail, and a mail is a fresh SMTP
// conversation that takes a second or two. The send used to run inside the
// request, so a pile of ninety took longer than the proxy in front of the
// server waits for an answer: Cloudflare gives up on a request after 100
// seconds and answers 524, while the server, unaware, carried on through the
// list. Staff saw an error, then watched the pile drain anyway.
//
// So the request only starts the work. The send runs on its own goroutine and
// reports how far it has got; the staff screens ask every second or so and
// draw that, on any page, without anybody having to wait on a spinner.
//
// One send runs at a time. The state lives in memory: this server is a single
// process, and if it restarts mid-send nothing is lost but the progress bar,
// because every decision is written before its mail and only what is still
// parked is ever sent. Pressing send again finishes the pile.

// dispatchJob is one pile being sent, as the staff screens see it.
type dispatchJob struct {
	Pile    string `json:"pile"`
	Total   int    `json:"total"`
	Sent    int    `json:"sent"`
	Failed  int    `json:"failed"`
	Running bool   `json:"running"`
	// The mail host asked to be left alone, so the send stopped; whoever it had
	// not reached is counted in Failed and goes on the next press.
	Held     bool      `json:"held"`
	Started  time.Time `json:"started"`
	Finished time.Time `json:"finished,omitzero"`
}

var dispatch struct {
	sync.Mutex
	job *dispatchJob
}

// snapshot is the current or last send, copied so the caller can read it
// without the lock. Nil when nothing has been sent since the server started.
func dispatchSnapshot() *dispatchJob {
	dispatch.Lock()
	defer dispatch.Unlock()
	if dispatch.job == nil {
		return nil
	}
	job := *dispatch.job
	return &job
}

func registerDispatchAPI(app *pocketbase.PocketBase) {
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		// Starts sending one pile and answers at once with the job, already
		// sized. 409 while another send is still running.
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

			// The pile is fixed when the send starts: somebody whose vote moves
			// them into it afterwards waits for the next send, rather than the
			// total changing under the progress bar.
			users, err := re.App.FindRecordsByFilter("users", "status = {:status}", "created", 0, 0,
				map[string]any{"status": body.Pile})
			if err != nil {
				return re.InternalServerError("Could not read the decision pool", err)
			}

			if !startJob(body.Pile, len(users)) {
				return re.Error(http.StatusConflict, "Another pile is still being sent", nil)
			}

			ids := make([]string, len(users))
			for i, user := range users {
				ids[i] = user.Id
			}
			// The app, not the request: the request is over long before the
			// pile is.
			go runJob(re.App, ids, sendInterval(), func(app core.App, id string) (bool, error) {
				return sendOne(app, id, body.Pile, outcome)
			})

			return re.JSON(http.StatusAccepted, dispatchSnapshot())
		}).Bind(apis.RequireAuth("admins"))

		// Sends one person's parked decision on its own, without the rest of
		// their pile. One mail is quick, so this one answers when it is done.
		// It waits while a pile is going out: that send may be about to mail
		// the same person.
		e.Router.POST("/api/applications/{id}/dispatch", func(re *core.RequestEvent) error {
			if job := dispatchSnapshot(); job != nil && job.Running {
				return re.Error(http.StatusConflict, "A pile is being sent; try again when it is done", nil)
			}

			id := re.Request.PathValue("id")
			user, err := re.App.FindRecordById("users", id)
			if err != nil {
				return re.NotFoundError("No such applicant", err)
			}
			pile := user.GetString("status")
			outcome, ok := decisionOutcome[pile]
			if !ok {
				return re.BadRequestError("Only an accepted or declined application can be sent", nil)
			}
			sent, err := sendOne(re.App, id, pile, outcome)
			if holdOff(err) {
				return re.Error(http.StatusServiceUnavailable, "The mail host asked us to wait; try again later", nil)
			}
			if !sent {
				return re.InternalServerError("Could not send the decision", nil)
			}
			return re.JSON(http.StatusOK, map[string]string{"id": id, "status": outcome})
		}).Bind(apis.RequireAuth("admins"))

		// How the current or last send is going. `null` before any.
		e.Router.GET("/api/applications/dispatch", func(re *core.RequestEvent) error {
			return re.JSON(http.StatusOK, dispatchSnapshot())
		}).Bind(apis.RequireAuth("admins"))

		return e.Next()
	})
}

// startJob claims the one send slot for `pile`, sized `total`. False when a
// send is already running: decisions and announcements share the slot, so the
// mail host is never asked for two lists at once.
func startJob(pile string, total int) bool {
	dispatch.Lock()
	defer dispatch.Unlock()
	if dispatch.job != nil && dispatch.job.Running {
		return false
	}
	dispatch.job = &dispatchJob{Pile: pile, Total: total, Running: true, Started: time.Now()}
	return true
}

// runJob sends to each person in turn, `interval` apart, counting what went and
// what did not. For a decision, every person is read again before sending
// (sendOne): votes stay open while the pile goes out, and somebody whose vote
// moved them out of it in the meantime is left where they now are rather than
// sent the wrong decision.
//
// A send that returns an error is the mail host asking to be left alone, and
// the job stops there: the rest are counted as not sent, and are still unsent,
// so pressing send again later picks them up.
func runJob(app core.App, ids []string, interval time.Duration, send func(app core.App, id string) (bool, error)) {
	defer func() {
		// A panic in one mail must not leave the job "running" for ever,
		// which would refuse every later send.
		if r := recover(); r != nil {
			log.Println("Dispatch stopped:", r)
		}
		dispatch.Lock()
		dispatch.job.Running = false
		dispatch.job.Finished = time.Now()
		dispatch.Unlock()
	}()

	for i, id := range ids {
		if i > 0 {
			time.Sleep(interval)
		}
		sent, err := send(app, id)
		dispatch.Lock()
		if sent {
			dispatch.job.Sent++
		} else {
			dispatch.job.Failed++
		}
		if err != nil {
			dispatch.job.Failed += len(ids) - i - 1
			dispatch.job.Held = true
			dispatch.Unlock()
			log.Println("Send stopped, the mail host asked to wait:", err)
			return
		}
		dispatch.Unlock()
	}
}

// sendOne moves one person from the pile to its outcome and mails them. False
// when they could not be moved or mailed.
//
// A mail the host refused for now puts the decision back in the pile, so the
// next press sends it again; the error says to stop. A mail that fails for any
// other reason leaves the decision standing, as before: they see it on their
// next visit, and resending would only fail the same way.
func sendOne(app core.App, id, pile, outcome string) (bool, error) {
	user, err := app.FindRecordById("users", id)
	if err != nil {
		log.Println("Could not read", id, "for dispatch:", err)
		return false, nil
	}
	if user.GetString("status") != pile {
		// Voted out of the pile since the send started. Not a failure of the
		// send, and not sent: they stay where the votes put them.
		return false, nil
	}

	user.Set("status", outcome)
	if err := app.Save(user); err != nil {
		log.Println("Could not dispatch decision for", id, err)
		return false, nil
	}
	if err := sendReviewEmail(app, user, outcome); err != nil {
		log.Println("Failed to send review email:", err)
		if !holdOff(err) {
			return true, nil
		}
		user.Set("status", pile)
		if err := app.Save(user); err != nil {
			log.Println("Could not put", id, "back in the pile after a refused mail:", err)
		}
		return false, err
	}
	return true, nil
}
