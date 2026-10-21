package extensions

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/core"
)

// Reminders five minutes before each mission opens.
//
// Off unless MISSIONS_NOTIFY_ENABLED says otherwise, and then only to people
// who asked: a row in `mission_subscriptions`, which nobody has until they tick
// the box on the missions screen. With MISSIONS_NOTIFY_DRY_RUN the reminders
// are written to the log instead of sent, and nothing is recorded, so a
// rehearsal does not use up the real ones.
//
// A channel is a missionNotifier. Email is one per person; Discord, when
// DISCORD_WEBHOOK_URL is set, is one post to the event's channel with the
// mission's name and nothing about anybody.

const (
	remindAhead     = 5 * time.Minute
	remindTolerance = 30 * time.Second
)

type missionNotifier interface {
	channel() string
	remind(app core.App, mission missionState, dryRun bool)
}

func registerMissionReminders(app *pocketbase.PocketBase) {
	if !EnvBool("MISSIONS_NOTIFY_ENABLED") {
		log.Print("missions: reminders off (MISSIONS_NOTIFY_ENABLED is not set)")
		return
	}
	dryRun := EnvBool("MISSIONS_NOTIFY_DRY_RUN")
	notifiers := []missionNotifier{emailNotifier{}}
	if url := env("DISCORD_WEBHOOK_URL"); url != "" {
		notifiers = append(notifiers, discordNotifier{url: url})
	}

	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		app.Cron().MustAdd("missionReminders", "* * * * *", func() {
			states, err := loadMissionStates(app)
			if err != nil {
				log.Printf("missions: could not load the programme: %v", err)
				return
			}
			for _, mission := range dueMissions(states, time.Now()) {
				for _, n := range notifiers {
					n.remind(app, mission, dryRun)
				}
			}
		})
		log.Printf("missions: reminders on (dry run: %v, channels: %d)", dryRun, len(notifiers))
		return e.Next()
	})
}

// dueMissions are the ones opening in about five minutes on the clock. A
// mission staff have switched on or off by hand opens when they say, so it
// gets no reminder.
func dueMissions(states []missionState, now time.Time) []missionState {
	var due []missionState
	for _, m := range states {
		if m.Override != nil {
			continue
		}
		left := m.ScheduledAt.Sub(now)
		if left >= remindAhead-remindTolerance && left < remindAhead+remindTolerance {
			due = append(due, m)
		}
	}
	return due
}

func alreadyReminded(app core.App, uid, mission, channel string) bool {
	existing, _ := app.FindFirstRecordByFilter(
		"mission_notifications",
		"uid = {:uid} && mission = {:mission} && channel = {:channel}",
		dbx.Params{"uid": uid, "mission": mission, "channel": channel},
	)
	return existing != nil
}

func recordReminder(app core.App, uid, mission, channel string) {
	collection, err := app.FindCollectionByNameOrId("mission_notifications")
	if err != nil {
		log.Printf("missions: %v", err)
		return
	}
	record := core.NewRecord(collection)
	record.Set("uid", uid)
	record.Set("mission", mission)
	record.Set("channel", channel)
	if err := app.Save(record); err != nil {
		log.Printf("missions: could not record the %s reminder for %s: %v", channel, mission, err)
	}
}

/* ---- Email ---- */

type emailNotifier struct{}

func (emailNotifier) channel() string { return "email" }

// remind writes to every subscriber for whom the mission is about to open:
// still a confirmed place, a prerequisite done, the mission itself not done.
func (n emailNotifier) remind(app core.App, mission missionState, dryRun bool) {
	subscriptions, err := app.FindAllRecords("mission_subscriptions")
	if err != nil {
		log.Printf("missions: could not load subscriptions: %v", err)
		return
	}
	sent := 0
	for _, sub := range subscriptions {
		uid := sub.GetString("uid")
		if alreadyReminded(app, uid, mission.ID, n.channel()) {
			continue
		}
		user, err := app.FindRecordById("users", uid)
		if err != nil || user.GetString("status") != StatusVerified {
			continue
		}
		done, _, err := missionProgress(app, uid)
		if err != nil {
			continue
		}
		if s := missionStatus(mission, done, mission.ScheduledAt); s == "locked" || s == "done" {
			continue
		}
		if dryRun {
			log.Printf("missions (dry run): would email %s about %s", uid, mission.ID)
			continue
		}
		if err := sendMissionReminder(app, user.GetString("email"), mission); err != nil {
			log.Printf("missions: reminder to %s failed: %v", uid, err)
			continue
		}
		recordReminder(app, uid, mission.ID, n.channel())
		sent++
	}
	if sent > 0 {
		log.Printf("missions: emailed %d reminder(s) for %s", sent, mission.ID)
	}
}

type missionReminderEmail struct {
	mailShell
	Mission string
	Time    string
}

func missionTimeInMadrid(at time.Time) string {
	if madrid, err := time.LoadLocation("Europe/Madrid"); err == nil {
		at = at.In(madrid)
	}
	return at.Format("15:04")
}

func sendMissionReminder(app core.App, to string, mission missionState) error {
	data := missionReminderEmail{
		mailShell: shellFor(app),
		Mission:   mission.Name,
		Time:      missionTimeInMadrid(mission.ScheduledAt),
	}
	data.Subject = fmt.Sprintf("Data Missions: %s comença en 5 minuts", mission.Name)
	data.Heading = "Data Missions"
	data.Preview = fmt.Sprintf("%s comença a les %s.", mission.Name, data.Time)
	data.ActionLabel = "Obre Data Missions"
	data.ActionHref = data.AppURL + "/data-missions"
	return sendEmail(app, to, data.Subject, "mission_reminder", data)
}

/* ---- Discord ---- */

type discordNotifier struct{ url string }

func (discordNotifier) channel() string { return "discord" }

// remind posts once per mission to the event's channel. The row recording it
// has no participant, which is what keeps it to one post.
func (n discordNotifier) remind(app core.App, mission missionState, dryRun bool) {
	if alreadyReminded(app, "", mission.ID, n.channel()) {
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
	if err := postToDiscord(n.url, text); err != nil {
		log.Printf("missions: Discord post for %s failed: %v", mission.ID, err)
		return
	}
	recordReminder(app, "", mission.ID, n.channel())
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
