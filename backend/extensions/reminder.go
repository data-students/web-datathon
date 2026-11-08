package extensions

import (
	"github.com/pocketbase/pocketbase/core"
)

// The pre-event reminder: one message to everybody with a confirmed place, a
// week or so out, saying where and when to arrive, how their team stands, and
// that a place they cannot use is somebody else's, given up from the portal in
// one press (withdraw.go).
//
// The middle of it is written per person, so somebody with no team is told what
// to do about it and somebody with a full one is left alone.

var reminderAnnouncement = announcement{
	Route:    "reminder",
	Pile:     "REMINDER",
	Enabled:  func() bool { return EnvBool("REMINDER_ENABLED") },
	Status:   StatusVerified,
	Stamp:    "reminded_at",
	Send:     sendReminder,
	Previews: reminderPreviews,
}

// How somebody with a place stands with a team, which picks the reminder's words.
const (
	situationComplete = "COMPLETE"
	situationPartial  = "PARTIAL"
	situationAlone    = "ALONE"
	situationSolo     = "SOLO"
	situationNone     = "NONE"
)

// teamStanding is how one person's team looks from where they are. Only people
// with a place count as being on it: a team whose other three seats are held by
// people who are not coming is not a team of four.
type teamStanding struct {
	Situation string
	TeamName  string
	Code      string
	// On the team with a confirmed place, including the reader.
	Placed int
	// Seats nobody holds, which is what somebody could join.
	Free int
	// Seats held by somebody without a confirmed place.
	Unplaced int
}

// standingOf reads a team's seats: `seats` is the status of everybody on it,
// leader included, and is empty when they have no team. `participation` is their
// own answer on the form.
func standingOf(participation string, seats []string) teamStanding {
	if len(seats) == 0 {
		if participation == ParticipationSolo {
			return teamStanding{Situation: situationSolo}
		}
		return teamStanding{Situation: situationNone}
	}

	standing := teamStanding{Free: MaxTeamSize - len(seats)}
	for _, status := range seats {
		if status == StatusVerified {
			standing.Placed++
		} else {
			standing.Unplaced++
		}
	}
	switch {
	case standing.Placed >= MaxTeamSize:
		standing.Situation = situationComplete
	case standing.Placed >= 2:
		standing.Situation = situationPartial
	default:
		standing.Situation = situationAlone
	}
	return standing
}

func readStanding(app core.App, user *core.Record) (teamStanding, error) {
	team, err := findUserTeam(app, user.Id, "")
	if err != nil {
		return teamStanding{}, err
	}
	participation := ""
	if profile, err := app.FindFirstRecordByData("profiles", "uid", user.Id); err == nil {
		participation = profile.GetString("participation")
	}
	if team == nil {
		return standingOf(participation, nil), nil
	}

	var seats []string
	for _, id := range append([]string{team.GetString("leader")}, team.GetStringSlice("team_members")...) {
		member, err := app.FindRecordById("users", id)
		if err != nil {
			return teamStanding{}, err
		}
		seats = append(seats, member.GetString("status"))
	}
	standing := standingOf(participation, seats)
	standing.TeamName = team.GetString("name")
	standing.Code = team.GetString("code")
	return standing, nil
}

type reminderEmail struct {
	mailShell
	teamStanding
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
	data.Preview = "On i quan arribar, com està el teu equip i què portar."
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
	standing, err := readStanding(app, user)
	if err != nil {
		return err
	}
	subject, html, err := renderReminderEmail(reminderEmail{
		mailShell:    shellFor(app),
		teamStanding: standing,
		Name:         profileName(app, user.Id),
	})
	if err != nil {
		return err
	}
	return sendHTML(app, user.GetString("email"), subject, html)
}

// reminderVariants is every version the message can take, for staff to read
// before anybody gets one and for the tests to draw.
func reminderVariants() map[string]teamStanding {
	named := func(s teamStanding) teamStanding {
		s.TeamName = "Els Bayesians"
		s.Code = "AB12CD"
		return s
	}
	return map[string]teamStanding{
		"equip complet":              named(standingOf(ParticipationTeam, []string{StatusVerified, StatusVerified, StatusVerified, StatusVerified})),
		"equip de 3":                 named(standingOf(ParticipationTeam, []string{StatusVerified, StatusVerified, StatusVerified})),
		"equip amb algú sense plaça": named(standingOf(ParticipationTeam, []string{StatusVerified, StatusVerified, StatusRejected})),
		"sol en un equip":            named(standingOf(ParticipationTeam, []string{StatusVerified})),
		"inscrit sol":                standingOf(ParticipationSolo, nil),
		"sense equip":                standingOf("", nil),
	}
}

func reminderPreviews(app core.App) []emailPreview {
	var previews []emailPreview
	for variant, standing := range reminderVariants() {
		subject, html, err := renderReminderEmail(reminderEmail{
			mailShell: shellFor(app), teamStanding: standing, Name: "Mar Puig",
		})
		if err != nil {
			continue
		}
		previews = append(previews, emailPreview{Variant: variant, Subject: subject, HTML: html})
	}
	return previews
}
