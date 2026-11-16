package extensions

import (
	"github.com/pocketbase/pocketbase/core"
)

// The thank-you after the event: one message to everybody who checked in at the
// door, with the photos and the feedback form. Somebody who had a place and did
// not come is not thanked for coming, so `attendance` decides who it is for.
//
// Off unless THANKS_ENABLED is set and there is an album to send them to
// (THANKS_PHOTOS_URL). THANKS_FEEDBACK_URL is optional; unset, the message does
// not ask for feedback.

var thanksAnnouncement = announcement{
	Route:    "thanks",
	Pile:     "THANKS",
	Enabled:  func() bool { return EnvBool("THANKS_ENABLED") && env("THANKS_PHOTOS_URL") != "" },
	Status:   StatusVerified,
	Also:     "id IN (SELECT uid FROM attendance)",
	Stamp:    "thanked_at",
	Send:     sendThanks,
	Previews: thanksPreviews,
}

type thanksEmail struct {
	mailShell
	Name string
	// The feedback form. Unset, the message does not ask for feedback.
	FeedbackHref string
}

func renderThanksEmail(data thanksEmail) (subject, html string, err error) {
	data.Subject = data.Event + ": gràcies per venir!"
	data.Heading = "Gràcies per venir! 🤙"
	data.Preview = "Ja tenim les fotos."
	data.FeedbackHref = env("THANKS_FEEDBACK_URL")
	if data.FeedbackHref != "" {
		data.Preview = "Ja tenim les fotos, i et volem demanar dos minuts."
	}
	data.ActionLabel = "Veure les fotos"
	data.ActionHref = env("THANKS_PHOTOS_URL")

	html, err = renderEmail("thanks", data)
	return data.Subject, html, err
}

func sendThanks(app core.App, user *core.Record) error {
	subject, html, err := renderThanksEmail(thanksEmail{
		mailShell: shellFor(app),
		Name:      profileName(app, user.Id),
	})
	if err != nil {
		return err
	}
	return sendHTML(app, user.GetString("email"), subject, html)
}

func thanksPreviews(app core.App) []emailPreview {
	subject, html, err := renderThanksEmail(thanksEmail{mailShell: shellFor(app), Name: "Mar Puig"})
	if err != nil {
		return nil
	}
	return []emailPreview{{Variant: "tothom", Subject: subject, HTML: html}}
}
