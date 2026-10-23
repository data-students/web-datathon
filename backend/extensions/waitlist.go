package extensions

import (
	"net/http"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// The waitlist: what registration turns into once the places are gone.
//
// `REGISTRATION_WAITLIST=true` is the switch. Nobody is turned away at the
// door — an account can still be made and the form still filled in, so staff
// have the whole application in hand the day a place frees up — but a form
// submitted while it is on lands in WAITLIST instead of PENDING. Applications
// already submitted are not touched: the switch decides where the next one
// goes, never where an existing one is.
//
// A waitlisted application is out of the review queue. When somebody who
// holds a place drops out, staff move the next one in with
// POST /api/applications/{id}/admit, and from there it is reviewed, voted on
// and sent like every other. The order is the submission time, which the
// staff register sorts by; the server does not pick for them, because a place
// freed by one member of a team may be best given to their teammate.
//
// The switch is read on every request rather than once at boot, so flipping
// it takes a restart of the container and nothing else — no rebuild of the
// frontend, which asks GET /api/registration.

// waitlistOn reports whether new applications go to the waitlist.
func waitlistOn() bool {
	return EnvBool("REGISTRATION_WAITLIST")
}

// submittedStatus is where a freshly submitted application lands.
func submittedStatus() string {
	if waitlistOn() {
		return StatusWaitlist
	}
	return StatusPending
}

// registrationState is what anybody may know about registration: whether a
// submission now joins the waitlist. Never a count — that is staff's to read.
type registrationState struct {
	Waitlist bool `json:"waitlist"`
}

func registerWaitlistAPI(app *pocketbase.PocketBase) {
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		// Public: the landing page reads it before anybody has an account.
		e.Router.GET("/api/registration", func(re *core.RequestEvent) error {
			return re.JSON(http.StatusOK, registrationState{Waitlist: waitlistOn()})
		})

		// A place has freed up: one waitlisted application joins the review
		// queue. It works whether or not the switch is still on, so the list
		// can be drained after registration has closed for good.
		e.Router.POST("/api/applications/{id}/admit", func(re *core.RequestEvent) error {
			user, err := re.App.FindRecordById("users", re.Request.PathValue("id"))
			if err != nil {
				return re.NotFoundError("No such applicant", err)
			}
			if user.GetString("status") != StatusWaitlist {
				return re.BadRequestError("Only an application on the waitlist can be admitted", nil)
			}

			user.Set("status", StatusPending)
			if err := re.App.Save(user); err != nil {
				return re.InternalServerError("Could not admit the application", err)
			}

			// No mail: being in the queue is not a place yet. The applicant
			// hears when the decision is sent, like everybody else.
			return re.JSON(http.StatusOK, map[string]string{"id": user.Id, "status": StatusPending})
		}).Bind(apis.RequireAuth("admins"))

		return e.Next()
	})
}
