package extensions

import (
	"net/http"
	"sort"
	"time"

	"github.com/pocketbase/dbx"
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
	{"dinner_sat", "Sopar", mustTime("2026-11-14T20:40:00+01:00")},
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
		// Admins only: names and dietary needs, not for volunteers to see.
		e.Router.GET("/api/meals/overview", mealOverview).Bind(apis.RequireAuth("admins"))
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

type mealGuest struct {
	Name  string   `json:"name"`
	Email string   `json:"email"`
	At    string   `json:"at,omitempty"`
	Diet  []string `json:"diet,omitempty"`
	Notes string   `json:"notes,omitempty"`
}

type mealOverviewReply struct {
	// Everyone who scanned this meal.
	Scanned []mealGuest `json:"scanned"`
	// Every verified participant with a dietary restriction who consented to
	// share it with catering (application.go's hasSensitiveNeeds/consent_catering
	// — the form will not submit one without the other, but this checks the
	// consent again rather than trusting that always held). `at` is set once
	// they have been served this meal, same shape as `scanned`.
	Restrictions []mealGuest `json:"restrictions"`
}

// mealOverview is names and dietary needs, so admins only (missionOverview is
// the same call for Data Missions, numbers only — this one is not).
func mealOverview(re *core.RequestEvent) error {
	meal := re.Request.URL.Query().Get("meal")
	if _, _, ok := mealByID(meal); !ok {
		return re.BadRequestError("Unknown meal", nil)
	}

	scans, err := re.App.FindAllRecords("meal_scans", dbx.HashExp{"meal": meal})
	if err != nil {
		return re.InternalServerError("Could not load the scans", err)
	}
	scannedAt := make(map[string]string, len(scans))
	for _, s := range scans {
		scannedAt[s.GetString("uid")] = s.GetDateTime("created").Time().UTC().Format(time.RFC3339)
	}

	users, err := re.App.FindAllRecords("users", dbx.HashExp{"status": StatusVerified})
	if err != nil {
		return re.InternalServerError("Could not load participants", err)
	}
	emailByUID := make(map[string]string, len(users))
	for _, u := range users {
		emailByUID[u.Id] = u.GetString("email")
	}

	profiles, err := re.App.FindAllRecords("profiles")
	if err != nil {
		return re.InternalServerError("Could not load profiles", err)
	}
	nameByUID := make(map[string]string, len(profiles))
	for _, p := range profiles {
		if name := p.GetString("name"); name != "" {
			nameByUID[p.GetString("uid")] = name
		}
	}
	name := func(uid, email string) string {
		if n, ok := nameByUID[uid]; ok {
			return n
		}
		return email
	}

	scanned := make([]mealGuest, 0, len(scans))
	for uid, at := range scannedAt {
		email, ok := emailByUID[uid]
		if !ok {
			continue // not a verified participant (should not happen, but not fatal)
		}
		scanned = append(scanned, mealGuest{Name: name(uid, email), Email: email, At: at})
	}

	restrictions := make([]mealGuest, 0)
	for _, p := range profiles {
		uid := p.GetString("uid")
		email, ok := emailByUID[uid]
		if !ok {
			continue
		}
		diet := p.GetStringSlice("diet")
		notes := p.GetString("dietary_notes")
		if (len(diet) == 0 && notes == "") || !p.GetBool("consent_catering") {
			continue
		}
		restrictions = append(restrictions, mealGuest{
			Name:  name(uid, email),
			Email: email,
			Diet:  diet,
			Notes: notes,
			At:    scannedAt[uid],
		})
	}

	sortGuests := func(g []mealGuest) {
		sort.Slice(g, func(i, j int) bool { return g[i].Name < g[j].Name })
	}
	sortGuests(scanned)
	sortGuests(restrictions)

	return re.JSON(http.StatusOK, mealOverviewReply{Scanned: scanned, Restrictions: restrictions})
}
