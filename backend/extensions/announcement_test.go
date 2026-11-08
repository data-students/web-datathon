package extensions

import (
	"errors"
	"fmt"
	"net/textproto"
	"reflect"
	"strings"
	"testing"
	"time"

	"github.com/pocketbase/pocketbase/core"
)

// A mail host going down mid-list must leave those people to be sent to again,
// and one that asks to be left alone must stop the list.
func TestSendStamped(t *testing.T) {
	throttled := errors.New(`454 "4.7.0 Too many login attempts, please try again later."`)
	cases := map[string]struct {
		stampErr, sendErr  error
		wantSent, wantStop bool
		wantCalls          []string
	}{
		"delivered": {wantSent: true, wantCalls: []string{"stamp", "send"}},
		"send fails, the stamp comes back": {sendErr: errors.New("550 no such user"),
			wantCalls: []string{"stamp", "send", "unstamp"}},
		"host asks to wait, the stamp comes back and the list stops": {sendErr: throttled, wantStop: true,
			wantCalls: []string{"stamp", "send", "unstamp"}},
		"could not stamp, nothing goes out": {stampErr: errors.New("db"), wantCalls: []string{"stamp"}},
	}
	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			var calls []string
			record := func(call string, err error) func() error {
				return func() error { calls = append(calls, call); return err }
			}
			sent, err := sendStamped("id", record("stamp", c.stampErr), record("unstamp", nil), record("send", c.sendErr))
			if sent != c.wantSent {
				t.Errorf("sent = %v, want %v", sent, c.wantSent)
			}
			if (err != nil) != c.wantStop {
				t.Errorf("stop = %v, want %v", err != nil, c.wantStop)
			}
			if !reflect.DeepEqual(calls, c.wantCalls) {
				t.Errorf("calls = %v, want %v", calls, c.wantCalls)
			}
		})
	}
}

func TestHoldOff(t *testing.T) {
	cases := map[string]struct {
		err  error
		want bool
	}{
		"gmail login burst":  {errors.New(`454 "4.7.0 Too many login attempts, please try again later."`), true},
		"smtp reply 421":     {&textproto.Error{Code: 421, Msg: "try again later"}, true},
		"wrapped reply":      {fmt.Errorf("send: %w", &textproto.Error{Code: 451, Msg: "busy"}), true},
		"no answer":          {fmt.Errorf("%w within 30s", errNoAnswer), true},
		"bad address":        {&textproto.Error{Code: 550, Msg: "no such user"}, false},
		"permanent as text":  {errors.New("550 5.1.1 no such user"), false},
		"nothing went wrong": {nil, false},
	}
	for name, c := range cases {
		if got := holdOff(c.err); got != c.want {
			t.Errorf("%s: holdOff = %v, want %v", name, got, c.want)
		}
	}
}

// Once the host asks to wait, nobody else on the list is tried, and all of them
// count as not sent.
func TestRunJobStopsWhenTheHostAsksToWait(t *testing.T) {
	if !startJob("TEST", 5) {
		t.Fatal("the send slot is taken")
	}
	var tried []string
	runJob(nil, []string{"a", "b", "c", "d", "e"}, 0, func(_ core.App, id string) (bool, error) {
		tried = append(tried, id)
		if id == "b" {
			return false, errors.New("454 4.7.0 Too many login attempts")
		}
		return true, nil
	})
	job := dispatchSnapshot()
	if !reflect.DeepEqual(tried, []string{"a", "b"}) {
		t.Errorf("tried %v, want only a and b", tried)
	}
	if job.Sent != 1 || job.Failed != 4 || !job.Held || job.Running {
		t.Errorf("job = %+v, want 1 sent, 4 not sent, held, finished", job)
	}
}

func TestPostWithinGivesUpOnASilentHost(t *testing.T) {
	release := make(chan struct{})
	defer close(release)
	err := postWithin(10*time.Millisecond, func() error { <-release; return nil })
	if err == nil {
		t.Fatal("a host that never answers must count as failed")
	}
	if err := postWithin(time.Second, func() error { return nil }); err != nil {
		t.Errorf("a host that answers must not fail: %v", err)
	}
}

func TestStandingOf(t *testing.T) {
	v, p, r := StatusVerified, StatusPending, StatusRejected
	cases := map[string]struct {
		participation string
		seats         []string
		want          teamStanding
	}{
		"four with a place":    {ParticipationTeam, []string{v, v, v, v}, teamStanding{Situation: situationComplete, Placed: 4}},
		"three":                {ParticipationTeam, []string{v, v, v}, teamStanding{Situation: situationPartial, Placed: 3, Free: 1}},
		"two and a rejection":  {ParticipationTeam, []string{v, v, r}, teamStanding{Situation: situationPartial, Placed: 2, Free: 1, Unplaced: 1}},
		"full, but one coming": {ParticipationTeam, []string{v, r, r, p}, teamStanding{Situation: situationAlone, Placed: 1, Unplaced: 3}},
		"on their own":         {ParticipationTeam, []string{v}, teamStanding{Situation: situationAlone, Placed: 1, Free: 3}},
		"entered alone":        {ParticipationSolo, nil, teamStanding{Situation: situationSolo}},
		"undecided":            {"", nil, teamStanding{Situation: situationNone}},
		"said team, has none":  {ParticipationTeam, nil, teamStanding{Situation: situationNone}},
	}
	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			if got := standingOf(c.participation, c.seats); got != c.want {
				t.Errorf("got %+v, want %+v", got, c.want)
			}
		})
	}
}

func TestReminderSaysWhatEachSituationNeeds(t *testing.T) {
	t.Setenv("DISCORD_INVITE_URL", "https://discord.gg/example")
	cases := map[string]struct {
		want, wantNot []string
	}{
		"equip complet":              {[]string{"ja és complet", "sou 4"}, []string{"AB12CD"}},
		"equip de 3":                 {[]string{"sou 3 amb plaça", "hi cap 1 persona més", "AB12CD", "discord.gg"}, nil},
		"equip amb algú sense plaça": {[]string{"sou 2 amb plaça", "1 persona de l'equip encara no té"}, nil},
		"sol en un equip":            {[]string{"només hi ets tu", "AB12CD", "discord.gg"}, nil},
		"inscrit sol":                {[]string{"et vas apuntar sense equip", "discord.gg"}, []string{"AB12CD"}},
		"sense equip":                {[]string{"encara no en tens", "discord.gg"}, []string{"AB12CD"}},
	}
	variants := reminderVariants()
	if len(variants) != len(cases) {
		t.Fatalf("%d variants, %d cases: a version of the message is not covered", len(variants), len(cases))
	}
	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			_, html, err := renderReminderEmail(reminderEmail{mailShell: sample().mailShell, teamStanding: variants[name], Name: "Mar"})
			if err != nil {
				t.Fatal(err)
			}
			for _, want := range append(c.want, "8:30", "Vèrtex", "horari-datathon-fme.pdf", "Renuncia a la plaça", "discord.gg", "Uneix-te al nostre") {
				if !strings.Contains(html, want) {
					t.Errorf("missing %q", want)
				}
			}
			for _, not := range c.wantNot {
				if strings.Contains(html, not) {
					t.Errorf("should not say %q", not)
				}
			}
		})
	}
}

// With no invite configured, no version may mention Discord at all.
func TestReminderWithoutDiscordNeverMentionsIt(t *testing.T) {
	t.Setenv("DISCORD_INVITE_URL", "")
	for name, standing := range reminderVariants() {
		_, html, err := renderReminderEmail(reminderEmail{mailShell: sample().mailShell, teamStanding: standing})
		if err != nil {
			t.Fatal(err)
		}
		if strings.Contains(html, "Discord") {
			t.Errorf("%s mentions Discord with no invite set", name)
		}
	}
}

// Nobody is ever greeted by their email address.
func TestGreetingsWithoutAName(t *testing.T) {
	_, draft, err := renderDraftReminderEmail(draftReminderEmail{mailShell: sample().mailShell})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(draft, "Hola!") {
		t.Error("the draft reminder should greet a nameless person with just Hola!")
	}
}

func TestDraftReminderBranches(t *testing.T) {
	shell := sample().mailShell
	_, plain, _ := renderDraftReminderEmail(draftReminderEmail{mailShell: shell, Name: "Mar"})
	_, full, _ := renderDraftReminderEmail(draftReminderEmail{mailShell: shell, Name: "Mar", TeamName: "Els Bayesians", Waitlist: true})
	if strings.Contains(plain, "Els Bayesians") || strings.Contains(plain, "llista d'espera") {
		t.Error("a plain reminder should mention neither a team nor the waitlist")
	}
	for _, want := range []string{"Els Bayesians", "llista d'espera", "no t'enviarem més recordatoris", "/profile"} {
		if !strings.Contains(full, want) {
			t.Errorf("missing %q", want)
		}
	}
}

func TestPickHeirPrefersSomebodyWhoIsComing(t *testing.T) {
	statuses := map[string]string{"r": StatusRejected, "d": StatusDraft, "v": StatusVerified, "v2": StatusVerified, "w": StatusWithdrawn}
	of := func(id string) string { return statuses[id] }
	cases := []struct {
		members []string
		want    string
	}{
		{[]string{"r", "d", "v", "v2"}, "v"},
		{[]string{"r", "d"}, "d"},
		{[]string{"r", "w"}, "r"},
		{[]string{"v2", "v"}, "v2"},
	}
	for _, c := range cases {
		if got := pickHeir(c.members, of); got != c.want {
			t.Errorf("pickHeir(%v) = %q, want %q", c.members, got, c.want)
		}
	}
}

func TestTeamChangeEmail(t *testing.T) {
	shell := sample().mailShell
	subject, lead, err := renderTeamChangeEmail(teamChangeEmail{mailShell: shell, Name: "Mar", Left: "Pau", TeamName: "Els Bayesians", Code: "AB12CD", Free: 1, YouLead: true})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(subject, "Els Bayesians") {
		t.Errorf("subject %q does not name the team", subject)
	}
	for _, want := range []string{"Pau", "Ara el lideres tu", "1 plaça lliure", "AB12CD"} {
		if !strings.Contains(lead, want) {
			t.Errorf("missing %q", want)
		}
	}
	_, other, _ := renderTeamChangeEmail(teamChangeEmail{mailShell: shell, TeamName: "Els Bayesians", NewLeader: "Mar", Free: 2})
	for _, want := range []string{"Una persona del teu equip", "Ara lidera", "2 places lliures"} {
		if !strings.Contains(other, want) {
			t.Errorf("missing %q", want)
		}
	}
}
