package extensions

import (
	"strings"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

// The participant's QR lives a quarter of an hour, and only with the server's
// signature. Every scanner reads it through qrTokenUser, so this is the rule
// for the door, the missions, the VR and the jury alike.
func TestQrTokenExpiresAndIsSigned(t *testing.T) {
	saved := jwtSecret
	jwtSecret = []byte("prueba")
	defer func() { jwtSecret = saved }()

	fresh, err := qrToken("user123", time.Now())
	if err != nil {
		t.Fatal(err)
	}
	if uid, ok := qrTokenUser(fresh); !ok || uid != "user123" {
		t.Errorf("a fresh code: got %q, %v", uid, ok)
	}

	claims := jwt.MapClaims{}
	if _, _, err := jwt.NewParser().ParseUnverified(fresh, claims); err != nil {
		t.Fatal(err)
	}
	exp, _ := claims.GetExpirationTime()
	if exp == nil || exp.Sub(time.Now()) > qrLifetime || exp.Sub(time.Now()) < qrLifetime-time.Minute {
		t.Errorf("the code must live %s, it expires at %v", qrLifetime, exp)
	}

	stale, _ := qrToken("user123", time.Now().Add(-qrLifetime-time.Minute))
	if _, ok := qrTokenUser(stale); ok {
		t.Error("an expired code was accepted")
	}

	forever, _ := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{"uid": "user123"}).SignedString(jwtSecret)
	if _, ok := qrTokenUser(forever); ok {
		t.Error("a code with no expiry was accepted")
	}

	forged, _ := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"uid": "user123", "exp": time.Now().Add(time.Minute).Unix(),
	}).SignedString([]byte("other"))
	if _, ok := qrTokenUser(forged); ok {
		t.Error("a code signed with another key was accepted")
	}
	if _, ok := qrTokenUser(strings.Replace(fresh, "e", "f", 1)); ok {
		t.Error("a tampered code was accepted")
	}
}
