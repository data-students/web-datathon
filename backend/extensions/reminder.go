package extensions

import (
	"github.com/pocketbase/pocketbase/core"
)

// The pre-event reminder: one message to everybody with a confirmed place, a
// week or so out, saying where and when to arrive, what to bring, and that a
// place they cannot use is somebody else's, given up from the portal in one
// press (withdraw.go). Everybody gets the same words; only the greeting is theirs.

var reminderAnnouncement = announcement{
	Route:    "reminder",
	Pile:     "REMINDER",
	Enabled:  func() bool { return EnvBool("REMINDER_ENABLED") },
	Status:   StatusVerified,
	Stamp:    "reminded_at",
	Send:     sendReminder,
	Previews: reminderPreviews,
}

type reminderEmail struct {
	mailShell
	Name string
	// The printed programme.
	ScheduleHref string
	// Where to arrive. Unset, the message names the building without a link.
	MapHref string
	// The community server. Unset, nothing in the message mentions it.
	DiscordHref string
	// The portal's front page, where the QR and the withdraw button are.
	PortalHref string
}

func renderReminderEmail(data reminderEmail) (subject, html string, err error) {
	data.Subject = data.Event + ": ens veiem aviat!"
	data.Heading = "La Datathon ja és aquí! 🚀"
	data.Preview = "Canvi d'horari del dissabte i què portar."
	data.ScheduleHref = data.AppURL + "/horari-datathon-fme.pdf"
	data.PortalHref = data.AppURL + "/dashboard"
	data.MapHref = env("CHECKIN_MAP_URL")
	data.DiscordHref = env("DISCORD_INVITE_URL")
	data.ActionLabel = "Anar al portal"
	data.ActionHref = data.PortalHref

	html, err = renderEmail("reminder", data)
	return data.Subject, html, err
}

func sendReminder(app core.App, user *core.Record) error {
	subject, html, err := renderReminderEmail(reminderEmail{
		mailShell: shellFor(app),
		Name:      profileName(app, user.Id),
	})
	if err != nil {
		return err
	}
	return sendHTML(app, user.GetString("email"), subject, html)
}

func reminderPreviews(app core.App) []emailPreview {
	subject, html, err := renderReminderEmail(reminderEmail{mailShell: shellFor(app), Name: "Mar Puig"})
	if err != nil {
		return nil
	}
	return []emailPreview{{Variant: "tothom", Subject: subject, HTML: html}}
}
