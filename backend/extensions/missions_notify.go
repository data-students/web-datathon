package extensions

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"time"

	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/core"
)

// A post on the event's Discord channel five minutes before each mission opens.
//
// Off unless MISSIONS_NOTIFY_ENABLED says otherwise and DISCORD_WEBHOOK_URL says
// where. One post per mission, with its name and time and nothing about anybody:
// a channel reaches everyone at once, which a list of emails cannot do in five
// minutes without the mail host throttling it. With MISSIONS_NOTIFY_DRY_RUN the
// posts are written to the log instead, and nothing is recorded, so a rehearsal
// does not use up the real ones.

const (
	remindAhead     = 5 * time.Minute
	remindTolerance = 30 * time.Second
)

func registerMissionReminders(app *pocketbase.PocketBase) {
	if !EnvBool("MISSIONS_NOTIFY_ENABLED") {
		log.Print("missions: reminders off (MISSIONS_NOTIFY_ENABLED is not set)")
		return
	}
	url := env("DISCORD_WEBHOOK_URL")
	if url == "" {
		log.Print("missions: reminders off (DISCORD_WEBHOOK_URL is not set)")
		return
	}
	dryRun := EnvBool("MISSIONS_NOTIFY_DRY_RUN")

	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		app.Cron().MustAdd("missionReminders", "* * * * *", func() {
			states, _, err := loadMissionStates(app)
			if err != nil {
				log.Printf("missions: could not load the programme: %v", err)
				return
			}
			for _, mission := range dueMissions(states, time.Now()) {
				announceMission(app, url, mission, dryRun)
			}
		})
		log.Printf("missions: reminders on Discord (dry run: %v)", dryRun)
		return e.Next()
	})
}

// dueMissions are the ones opening in about five minutes on the clock. A
// mission staff have switched on or off by hand opens when they say, so it
// gets no reminder. Check-in gets none either (Lucía, 2026-11-13): people are
// already arriving and queueing at the door by then, so a five-minute notice
// ahead of it says nothing anyone can act on. Every mission from GitHub 101
// on keeps its reminder.
func dueMissions(states []missionState, now time.Time) []missionState {
	var due []missionState
	for _, m := range states {
		if m.Override != nil || m.ID == "checkin" {
			continue
		}
		left := m.ScheduledAt.Sub(now)
		if left >= remindAhead-remindTolerance && left < remindAhead+remindTolerance {
			due = append(due, m)
		}
	}
	return due
}

// announceMission posts once per mission; the unique row is what keeps it to one.
func announceMission(app core.App, url string, mission missionState, dryRun bool) {
	if existing, _ := app.FindFirstRecordByData("mission_notifications", "mission", mission.ID); existing != nil {
		return
	}
	text := fmt.Sprintf(
		"**Data Missions** · %s comença a les %s (en 5 minuts).",
		mission.Name, missionTimeInMadrid(mission.ScheduledAt),
	)
	if dryRun {
		log.Printf("missions (dry run): would post to Discord: %s", text)
		return
	}
	if err := postToDiscord(url, text); err != nil {
		log.Printf("missions: Discord post for %s failed: %v", mission.ID, err)
		return
	}
	collection, err := app.FindCollectionByNameOrId("mission_notifications")
	if err != nil {
		log.Printf("missions: %v", err)
		return
	}
	record := core.NewRecord(collection)
	record.Set("mission", mission.ID)
	if err := app.Save(record); err != nil {
		log.Printf("missions: could not record the post for %s: %v", mission.ID, err)
	}
}

// missionTimeInMadrid uses the package's `madrid` clock (tickets_vr.go), which
// falls back to CET when there is no zone database. The production image is
// alpine without tzdata, so loading the zone here and keeping UTC on failure
// announced every mission an hour early.
func missionTimeInMadrid(at time.Time) string {
	return clock(at)
}

func postToDiscord(url, text string) error {
	body, err := json.Marshal(map[string]any{
		"content": text,
		// Never ping anyone, whatever the text happens to contain.
		"allowed_mentions": map[string]any{"parse": []string{}},
	})
	if err != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode >= 300 {
		return fmt.Errorf("discord answered %s", res.Status)
	}
	return nil
}
