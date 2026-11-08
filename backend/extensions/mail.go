package extensions

import (
	"bytes"
	"fmt"
	"html/template"
	"log"
	"net/mail"
	"strings"
	"time"

	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/mailer"
)

// Every message the app sends, and the one shell they are drawn in.
//
// `templates/layout.html` holds the logo, the type, the call to action and the
// footer; each message file supplies only its own words, as `{{define
// "content"}}`. Five copies of a header is five chances for four of them to go
// stale, and the design of a message is not the message.
//
// The copy is Catalan. This is a Catalan event and last year's messages were
// Catalan; the portal itself is bilingual, but a mail is composed by the server,
// which has no idea what the reader chose in their browser.

// mailShell is what the layout draws. Every message embeds it, so the fields
// below are reachable from `layout.html` whatever the message's own payload is.
type mailShell struct {
	// Subject is the subject line. It is not rendered in the body; the layout
	// puts it in <title>, where a webmail client reads it.
	Subject string
	// Preview is the line the inbox shows beside the subject. Unset, clients
	// fall back to the first text in the body, which is the logo's alt text.
	Preview string
	Heading string
	// The pill at the foot of the message. Both empty means no pill: a message
	// with nothing to do must not grow a button that only says "hello again".
	ActionLabel string
	ActionHref  string

	Event   string
	AppURL  string
	Contact string
}

// emailTemplates is one parsed template per message, each the layout plus that
// message's content. Parsed once at start-up so a broken template fails the
// boot rather than the first participant who earns that message.
var emailTemplates = map[string]*template.Template{
	"welcome":               parseEmail("welcome.html"),
	"registration_success":  parseEmail("registration_success.html"),
	"registration_waitlist": parseEmail("registration_waitlist.html"),
	"review_verified":       parseEmail("review_verified.html"),
	"review_rejected":       parseEmail("review_rejected.html"),
	"team_invite":           parseEmail("team_invite.html"),
	"withdrawal":            parseEmail("withdrawal.html"),
	"withdrawal_notice":     parseEmail("withdrawal_notice.html"),
	"reminder":              parseEmail("reminder.html"),
	"draft_reminder":        parseEmail("draft_reminder.html"),
	"team_member_left":      parseEmail("team_member_left.html"),
}

func parseEmail(file string) *template.Template {
	return template.Must(template.ParseFS(templatesFS, "templates/layout.html", "templates/"+file))
}

// renderEmail draws one message. It is free of the app so the tests can reach
// it without a server or an SMTP host.
func renderEmail(name string, data any) (string, error) {
	tmpl, ok := emailTemplates[name]
	if !ok {
		return "", fmt.Errorf("no email template named %q", name)
	}

	var body bytes.Buffer
	if err := tmpl.ExecuteTemplate(&body, "layout", data); err != nil {
		return "", err
	}
	return body.String(), nil
}

// shellFor fills in what every message says about the event rather than about
// its reader: the name, the address of the site and where to write back.
//
// AppURL is trimmed of a trailing slash here and nowhere else, because every
// template builds links by appending to it.
func shellFor(app core.App) mailShell {
	meta := app.Settings().Meta
	return mailShell{
		Event:   meta.AppName,
		AppURL:  strings.TrimRight(meta.AppURL, "/"),
		Contact: envOr("CONTACT_EMAIL", meta.SenderAddress),
	}
}

// sendEmail renders a message and hands it to PocketBase's mail client.
func sendEmail(app core.App, to string, subject string, name string, data any) error {
	html, err := renderEmail(name, data)
	if err != nil {
		return err
	}
	return sendHTML(app, to, subject, html)
}

// sendHTML posts a message that is already drawn, for the senders that need
// the rendered subject or body before it goes.
func sendHTML(app core.App, to, subject, html string) error {
	return postWithin(sendTimeout(), func() error {
		return app.NewMailClient().Send(&mailer.Message{
			From:    sender(app),
			To:      []mail.Address{{Address: to}},
			Subject: subject,
			HTML:    html,
		})
	})
}

const defaultSendTimeoutSeconds = 30

func sendTimeout() time.Duration {
	return time.Duration(envInt("SMTP_SEND_TIMEOUT_SECONDS", defaultSendTimeoutSeconds)) * time.Second
}

// postWithin gives up waiting on a mail host that has stopped answering.
//
// PocketBase's SMTP client dials with no deadline of its own (see below), and a
// list is sent one message at a time, so a single silent host would otherwise
// hold the one send slot until a restart. The attempt itself cannot be cancelled:
// it is left to end when the operating system gives up on it, and is reported as
// failed, so the person can be sent to again.
func postWithin(timeout time.Duration, post func() error) error {
	done := make(chan error, 1)
	go func() { done <- post() }()

	select {
	case err := <-done:
		return err
	case <-time.After(timeout):
		return fmt.Errorf("the mail host did not answer within %s", timeout)
	}
}

// sendInBackground posts a message without making somebody wait for it.
//
// PocketBase's SMTP client is mailyak, which dials with no deadline of its own
// (tools/mailer/smtp.go), so a mail host that accepts the connection and then
// says nothing blocks the caller for as long as the operating system allows.
// Every message below is sent from inside a request — signing in, submitting
// the form, inviting somebody — so that block was the participant's, and the
// browser gave up on the request long before the mail server did.
//
// Nothing here is worth failing the request for either way: the account exists,
// the application is submitted, the invitation is recorded. The message is a
// courtesy, and a courtesy that cannot be delivered is logged, not escalated.
//
// The callers pass plain strings rather than records, so nothing shared with the
// request is read from this goroutine after the request has gone.
func sendInBackground(what string, send func() error) {
	go func() {
		if err := send(); err != nil {
			log.Printf("Failed to send the %s email: %v", what, err)
		}
	}()
}
