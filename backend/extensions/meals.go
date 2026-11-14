package extensions

import (
	"net/http"
	"time"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

// Meals on the server: one QR scan per person per meal, so nobody goes
// through twice. The collection is pb_migrations/1790002200_meal_scans.js.
// Asked by Lucía, live during the event (2026-11-14), built fast on purpose:
// no staff-editable schedule like missions has — the six times mirror the
// published schedule (frontend/src/lib/i18n/ca.ts) exactly, and moving one
// means editing both. A meal "opens" at its time and stays open; there is no
// closing time, same as a Data Mission.
var mealCatalog = []struct {
	ID          string
	Name        string
	ScheduledAt time.Time
}{
	{"breakfast_sat", "Esmorzar", mustTime("2026-11-14T11:00:00+01:00")},
	{"lunch_sat", "Dinar", mustTime("2026-11-14T14:00:00+01:00")},
	{"snack_sat", "Snacks", mustTime("2026-11-14T17:00:00+01:00")},
	{"dinner_sat", "Sopar", mustTime("2026-11-14T21:00:00+01:00")},
	{"breakfast_sun", "Esmorzar", mustTime("2026-11-15T09:00:00+01:00")},
	{"lunch_sun", "Dinar", mustTime("2026-11-15T13:00:00+01:00")},
}

func mealByID(id string) (string, time.Time, bool) {
	for _, m := range mealCatalog {
		if m.ID == id {
			return m.Name, m.ScheduledAt, true
		}
	}
	return "", time.Time{}, false
}

func registerMeals(app *pocketbase.PocketBase) {
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		e.Router.POST("/api/meals/scan/{token}", scanMeal).Bind(apis.RequireAuth("admins", "volunteers"))
		return e.Next()
	})
}

type mealScanReply struct {
	// "recorded", "already" (with `at`), "scheduled" (too early) or "invalid".
	Outcome string `json:"outcome"`
	Who     string `json:"who"`
	At      string `json:"at,omitempty"`
}

func scanMeal(re *core.RequestEvent) error {
	var body struct {
		Meal string `json:"meal"`
	}
	if err := re.BindBody(&body); err != nil {
		return re.BadRequestError("Invalid body", err)
	}
	_, scheduledAt, ok := mealByID(body.Meal)
	if !ok {
		return re.BadRequestError("Unknown meal", nil)
	}

	invalid := func() error { return re.JSON(http.StatusOK, mealScanReply{Outcome: "invalid"}) }

	uid, ok := qrTokenUser(re.Request.PathValue("token"))
	if !ok {
		return invalid()
	}
	user, err := re.App.FindRecordById("users", uid)
	if err != nil || user.GetString("status") != StatusVerified {
		return invalid()
	}

	if time.Now().Before(scheduledAt) {
		return re.JSON(http.StatusOK, mealScanReply{Outcome: "scheduled", Who: attendeeName(re.App, uid)})
	}

	if existing, _ := findMealScan(re.App, uid, body.Meal); existing != nil {
		return re.JSON(http.StatusOK, mealScanReply{
			Outcome: "already",
			Who:     attendeeName(re.App, uid),
			At:      existing.GetDateTime("created").Time().UTC().Format(time.RFC3339),
		})
	}

	collection, err := re.App.FindCollectionByNameOrId("meal_scans")
	if err != nil {
		return re.InternalServerError("Meal scans collection not found", err)
	}
	record := core.NewRecord(collection)
	record.Set("uid", uid)
	record.Set("meal", body.Meal)
	record.Set("recorder", re.Auth.Id)
	if err := re.App.Save(record); err != nil {
		// The unique index refused a second scanner that got here first.
		if existing, _ := findMealScan(re.App, uid, body.Meal); existing != nil {
			return re.JSON(http.StatusOK, mealScanReply{
				Outcome: "already",
				Who:     attendeeName(re.App, uid),
				At:      existing.GetDateTime("created").Time().UTC().Format(time.RFC3339),
			})
		}
		return re.InternalServerError("Could not record the meal", err)
	}

	return re.JSON(http.StatusOK, mealScanReply{Outcome: "recorded", Who: attendeeName(re.App, uid)})
}

func findMealScan(app core.App, uid, meal string) (*core.Record, error) {
	return app.FindFirstRecordByFilter(
		"meal_scans", "uid = {:uid} && meal = {:meal}",
		map[string]any{"uid": uid, "meal": meal},
	)
}
