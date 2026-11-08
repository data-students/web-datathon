package extensions

import (
	"fmt"
	"log"
	"strconv"
	"strings"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/core"
)

// Emails about the final presentations: one when the order is published, and
// one when only one team is left ahead (none left is said on the team page
// only — an email for it would arrive after the moment).
//
// Off unless PITCH_NOTIFY_ENABLED says otherwise, and the presentations must be
// on (PITCH_ENABLED) for anything here to run. With PITCH_NOTIFY_DRY_RUN
// the messages are written to the log instead of sent, and nothing is recorded,
// so a rehearsal does not use up the real ones. Only participants with a
// confirmed place in a team that has a turn are ever written to.
//
// Each message is reserved in `ticket_notifications` before it is sent; the
// unique (kind, ref, channel, who) index is what keeps two changes racing from
// sending it twice. A send that fails is retried up to three times, a minute
// apart. The page is the source of truth: the email is a courtesy.

const ticketNotifyMaxAttempts = 3

func ticketNotifyMode() (on, dryRun bool) {
	return EnvBool("PITCH_NOTIFY_ENABLED"), EnvBool("PITCH_NOTIFY_DRY_RUN")
}

// registerTicketNotifyRetry retries failed messages once a minute. Only with
// notifications on for real; otherwise nothing is scheduled at all.
func registerTicketNotifyRetry(app *pocketbase.PocketBase) {
	on, dryRun := ticketNotifyMode()
	if !on {
		log.Print("tickets: notifications off (PITCH_NOTIFY_ENABLED is not set)")
		return
	}
	log.Printf("tickets: notifications on (dry run: %v)", dryRun)
	if dryRun {
		return
	}
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		app.Cron().MustAdd("ticketNotifyRetry", "* * * * *", func() { retryTicketNotifications(app) })
		return e.Next()
	})
}

/* ------------------------------------------------------------------ */
/*  What to say                                                        */
/* ------------------------------------------------------------------ */

const (
	notifyPublished = "published"
	notifyAhead1    = "ahead1"
)

type pitchTurnEmail struct {
	mailShell
	// The reader, by the name they typed; empty when they gave none.
	Name     string
	TeamName string
	// "published" or "ahead1".
	Kind string
	// About a second turn (a side challenge's round, or moved up by the AED).
	Second bool
	Jury   string
	Room   string
	Day    string
	Time   string
}

var catalanWeekdays = map[time.Weekday]string{
	time.Monday: "dilluns", time.Tuesday: "dimarts", time.Wednesday: "dimecres", time.Thursday: "dijous",
	time.Friday: "divendres", time.Saturday: "dissabte", time.Sunday: "diumenge",
}

// extraRef names a second turn in ticket_notifications: the existing kinds
// ("published", "ahead1") with "team@jury" as the ref, so no new kind — a
// schema change — is needed, and one never shadows the other.
func extraRef(team string, jury int) string { return team + "@" + strconv.Itoa(jury) }

// pitchTurnFor is the message one person gets about their team's turn — the
// one from the draw, or the second turn `ref` names — from the schedule as it
// is now, or false when there is nothing to say any more: no turn, already
// presented, or not a confirmed participant.
func pitchTurnFor(app core.App, kind, ref, uid string) (pitchTurnEmail, string, bool) {
	user, err := app.FindRecordById("users", uid)
	if err != nil || user.GetString("status") != StatusVerified {
		return pitchTurnEmail{}, "", false
	}
	team := teamOf(app, uid)
	if team == nil {
		return pitchTurnEmail{}, "", false
	}
	var turn pitchSlot
	second := false
	if at := strings.LastIndex(ref, "@"); at >= 0 {
		jury, _ := strconv.Atoi(ref[at+1:])
		extra := loadPitchExtra(app)
		i := extraIndex(extra, team.Id, jury)
		if ref[:at] != team.Id || i < 0 || extra[i].Status != pitchPending {
			return pitchTurnEmail{}, "", false
		}
		turn, second = extra[i].slot(), true
	} else {
		slot, err := app.FindFirstRecordByData("pitch_slots", "team", team.Id)
		if err != nil || slot == nil || slot.GetString("status") != pitchPending {
			return pitchTurnEmail{}, "", false
		}
		turn = pitchSlotFromRecord(slot)
	}
	jury := pitchJury{Number: turn.Jury, Label: fmt.Sprintf("Jurat %d", turn.Jury)}
	if juries, err := loadJuries(app); err == nil {
		for _, j := range juries {
			if j.Number == turn.Jury && j.Label != "" {
				jury = j
			}
		}
	}
	at := turn.ScheduledAt.In(madrid)
	data := pitchTurnEmail{
		mailShell: shellFor(app),
		Name:      profileName(app, uid),
		TeamName:  team.GetString("name"),
		Kind:      kind,
		Second:    second,
		Jury:      jury.Label,
		Room:      jury.Room,
		Day:       catalanWeekdays[at.Weekday()],
		Time:      at.Format("15:04"),
	}
	return renderPitchTurnSubject(data), user.GetString("email"), true
}

// renderPitchTurnSubject fills in the lines every version shares with the other
// messages: the subject after the event's name, the heading, the inbox preview
// and the button to the team page, where the turn is kept up to date.
func renderPitchTurnSubject(data pitchTurnEmail) pitchTurnEmail {
	switch {
	case data.Kind == notifyAhead1:
		data.Subject = data.Event + ": només queda un grup davant vostre"
		data.Heading = "Us toca d'aquí a poc"
		data.Preview = fmt.Sprintf("Aneu cap a %s.", data.Jury)
	case data.Second:
		data.Subject = data.Event + ": teniu un altre torn de presentació"
		data.Heading = "Un altre torn"
		data.Preview = fmt.Sprintf("%s, %s cap a les %s.", data.Jury, data.Day, data.Time)
	default:
		data.Subject = data.Event + ": el vostre torn de presentació"
		data.Heading = "El vostre torn"
		data.Preview = fmt.Sprintf("%s, %s cap a les %s.", data.Jury, data.Day, data.Time)
	}
	data.ActionLabel = "Veure l'equip"
	data.ActionHref = data.AppURL + "/teams"
	return data
}

/* ------------------------------------------------------------------ */
/*  When                                                               */
/* ------------------------------------------------------------------ */

// notifyPitchPublished writes to every confirmed member of every team with a
// turn. Called after the publish has been saved.
func notifyPitchPublished(app core.App) {
	on, dryRun := ticketNotifyMode()
	if !on {
		return
	}
	_, slots, err := loadPitchSlots(app)
	if err != nil {
		log.Printf("tickets: could not load the schedule to notify: %v", err)
		return
	}
	for _, s := range slots {
		notifyTeam(app, notifyPublished, "schedule", s.Team, dryRun)
	}
}

// notifyPitchQueueChange compares every jury's queue before and after a
// change that has been saved — a scan, a manual fix, a rebalance — and writes
// to the teams that have just come to one team ahead in one of them.
func notifyPitchQueueChange(app core.App, before map[int][]pitchSlot) {
	on, dryRun := ticketNotifyMode()
	if !on {
		return
	}
	_, main, err := loadPitchSlots(app)
	if err != nil {
		log.Printf("tickets: could not load the schedule to notify: %v", err)
		return
	}
	extra := loadPitchExtra(app)
	after := pitchQueues(main, extra)
	for jury, queue := range after {
		for _, team := range pitchAheadOneTeams(before[jury], queue) {
			ref := team
			if extraIndex(extra, team, jury) >= 0 {
				ref = extraRef(team, jury)
			}
			notifyTeam(app, notifyAhead1, ref, team, dryRun)
		}
	}
}

// notifyPitchExtraTurn tells a team about the second turn staff just gave it.
func notifyPitchExtraTurn(app core.App, team string, jury int) {
	on, dryRun := ticketNotifyMode()
	if !on {
		return
	}
	notifyTeam(app, notifyPublished, extraRef(team, jury), team, dryRun)
}

// pitchAheadOneTeams is who just reached one team ahead. Pure, so the tests
// can reach it without a server.
func pitchAheadOneTeams(before, after []pitchSlot) []string {
	var teams []string
	for _, alert := range pitchQueueAlerts(before, after) {
		if alert.Left == 1 {
			teams = append(teams, alert.Team)
		}
	}
	return teams
}

func notifyTeam(app core.App, kind, ref, teamID string, dryRun bool) {
	team, err := app.FindRecordById("teams", teamID)
	if err != nil {
		return
	}
	for _, uid := range teamMembers(team) {
		deliverPitchTurn(app, kind, ref, uid, dryRun)
	}
}

/* ------------------------------------------------------------------ */
/*  Sending, once                                                      */
/* ------------------------------------------------------------------ */

func deliverPitchTurn(app core.App, kind, ref, uid string, dryRun bool) {
	data, to, ok := pitchTurnFor(app, kind, ref, uid)
	if !ok || to == "" {
		return
	}
	if dryRun {
		log.Printf("tickets (dry run): would email %s (%s, %s)", uid, kind, data.Jury)
		return
	}

	// Reserve first: if this row cannot be created, somebody already has it.
	collection, err := app.FindCollectionByNameOrId("ticket_notifications")
	if err != nil {
		log.Printf("tickets: %v", err)
		return
	}
	row := core.NewRecord(collection)
	row.Set("who", uid)
	row.Set("kind", kind)
	row.Set("ref", ref)
	row.Set("channel", "email")
	row.Set("status", "pending")
	row.Set("attempts", 0)
	if err := app.Save(row); err != nil {
		return
	}
	sendPitchTurn(app, row.Id, to, data)
}

// sendPitchTurn posts the message without making the request that caused it
// wait (see sendInBackground), and records how it went on the reserved row.
func sendPitchTurn(app core.App, rowID, to string, data pitchTurnEmail) {
	go func() {
		err := sendEmail(app, to, data.Subject, "pitch_turn", data)
		row, findErr := app.FindRecordById("ticket_notifications", rowID)
		if findErr != nil {
			return
		}
		row.Set("attempts", row.GetInt("attempts")+1)
		if err != nil {
			log.Printf("tickets: %s email failed: %v", data.Kind, err)
			row.Set("status", "failed")
		} else {
			row.Set("status", "sent")
		}
		if err := app.Save(row); err != nil {
			log.Printf("tickets: could not record the %s email: %v", data.Kind, err)
		}
	}()
}

func retryTicketNotifications(app core.App) {
	rows, err := app.FindAllRecords("ticket_notifications",
		dbx.HashExp{"status": "failed"},
		dbx.NewExp("attempts < {:max}", dbx.Params{"max": ticketNotifyMaxAttempts}),
	)
	if err != nil {
		return
	}
	for _, row := range rows {
		data, to, ok := pitchTurnFor(app, row.GetString("kind"), row.GetString("ref"), row.GetString("who"))
		if !ok || to == "" {
			// Nothing to say any more — they presented, or left the team.
			row.Set("attempts", ticketNotifyMaxAttempts)
			_ = app.Save(row)
			continue
		}
		row.Set("status", "pending")
		if err := app.Save(row); err != nil {
			continue
		}
		sendPitchTurn(app, row.Id, to, data)
	}
}
