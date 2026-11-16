package extensions

import (
	"strings"
	"testing"
)

func TestThanksSaysWhatItMust(t *testing.T) {
	t.Setenv("THANKS_PHOTOS_URL", "https://photos.example/album")
	t.Setenv("THANKS_FEEDBACK_URL", "https://forms.example/feedback")
	subject, html, err := renderThanksEmail(thanksEmail{mailShell: sample().mailShell, Name: "Mar"})
	if err != nil {
		t.Fatal(err)
	}
	if subject != "Datathon FME: gràcies per venir!" {
		t.Errorf("subject %q", subject)
	}
	for _, want := range []string{"Hola Mar!", "https://photos.example/album", "Veure les fotos",
		"https://forms.example/feedback", "anònim", "Esperem veure't"} {
		if !strings.Contains(html, want) {
			t.Errorf("missing %q", want)
		}
	}
}

// With no form configured, the message does not ask for feedback at all.
func TestThanksWithoutAFormNeverAsksForOne(t *testing.T) {
	t.Setenv("THANKS_PHOTOS_URL", "https://photos.example/album")
	t.Setenv("THANKS_FEEDBACK_URL", "")
	_, html, err := renderThanksEmail(thanksEmail{mailShell: sample().mailShell})
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(html, "formulari") || strings.Contains(html, "dos minuts") {
		t.Error("asks for feedback with no form set")
	}
	if !strings.Contains(html, "Hola!") {
		t.Error("a nameless person should be greeted with just Hola!")
	}
}

// No album, no message: the photos are the point of it.
func TestThanksIsOffWithoutAnAlbum(t *testing.T) {
	t.Setenv("THANKS_ENABLED", "true")
	t.Setenv("THANKS_PHOTOS_URL", "")
	if thanksAnnouncement.Enabled() {
		t.Error("enabled with no photos to send")
	}
	t.Setenv("THANKS_PHOTOS_URL", "https://photos.example/album")
	if !thanksAnnouncement.Enabled() {
		t.Error("off with the switch and an album set")
	}
}
