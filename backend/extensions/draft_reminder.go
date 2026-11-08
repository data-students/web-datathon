package extensions

import (
	"github.com/pocketbase/pocketbase/core"
)

// One note to somebody who started the form and never sent it: an account is not
// an application, and a person can easily believe otherwise. It goes out once per
// person and the message says so, because it is the one mail here nobody is
// owed, and it must never turn into a campaign.

var draftAnnouncement = announcement{
	Route:    "draft",
	Pile:     "DRAFT",
	Enabled:  func() bool { return EnvBool("DRAFT_REMINDER_ENABLED") },
	Status:   StatusDraft,
	Stamp:    "draft_nudged_at",
	Send:     sendDraftReminder,
	Previews: draftPreviews,
}

type draftReminderEmail struct {
	mailShell
	Name string
	// The team they are already on, if any: somebody is waiting on this form.
	TeamName string
	// Places have run out, so sending it now joins the waitlist.
	Waitlist bool
}

func renderDraftReminderEmail(data draftReminderEmail) (subject, html string, err error) {
	data.Subject = data.Event + ": la teva inscripció encara no està enviada"
	data.Heading = "Et falta un últim pas"
	data.Preview = "Vas començar la inscripció, però encara no tens plaça."
	data.ActionLabel = "Acabar la inscripció"
	data.ActionHref = data.AppURL + "/profile"

	html, err = renderEmail("draft_reminder", data)
	return data.Subject, html, err
}

func sendDraftReminder(app core.App, user *core.Record) error {
	data := draftReminderEmail{
		mailShell: shellFor(app),
		Name:      profileName(app, user.Id),
		Waitlist:  waitlistOn(),
	}
	if team, err := findUserTeam(app, user.Id, ""); err != nil {
		return err
	} else if team != nil {
		data.TeamName = team.GetString("name")
	}
	subject, html, err := renderDraftReminderEmail(data)
	if err != nil {
		return err
	}
	return sendHTML(app, user.GetString("email"), subject, html)
}

func draftPreviews(app core.App) []emailPreview {
	variants := map[string]draftReminderEmail{
		"sense equip": {Name: "Mar Puig"},
		"amb equip":   {Name: "Mar Puig", TeamName: "Els Bayesians"},
		"sense nom":   {},
	}
	var previews []emailPreview
	for variant, data := range variants {
		data.mailShell = shellFor(app)
		data.Waitlist = waitlistOn()
		subject, html, err := renderDraftReminderEmail(data)
		if err != nil {
			continue
		}
		previews = append(previews, emailPreview{Variant: variant, Subject: subject, HTML: html})
	}
	return previews
}
