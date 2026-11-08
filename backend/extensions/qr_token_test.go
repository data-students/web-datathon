package extensions

import (
	"strings"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

// The participant's QR is static: no expiry, the same code every time, and
// still only good with the server's signature.
func TestQrTokenIsStaticAndSigned(t *testing.T) {
	saved := jwtSecret
	jwtSecret = []byte("prueba")
	defer func() { jwtSecret = saved }()

	first, err := qrToken("user123")
	if err != nil {
		t.Fatal(err)
	}
	second, _ := qrToken("user123")
	if first != second {
		t.Error("the same participant must get the same code every time")
	}
	claims := jwt.MapClaims{}
	if _, _, err := jwt.NewParser().ParseUnverified(first, claims); err != nil {
		t.Fatal(err)
	}
	if _, has := claims["exp"]; has {
		t.Error("the code must not expire")
	}
	if uid, ok := qrTokenUser(first); !ok || uid != "user123" {
		t.Errorf("qrTokenUser: got %q, %v", uid, ok)
	}

	// Anything not signed with the server's key is refused.
	forged, _ := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{"uid": "user123"}).SignedString([]byte("other"))
	if _, ok := qrTokenUser(forged); ok {
		t.Error("a code signed with another key was accepted")
	}
	if _, ok := qrTokenUser(strings.Replace(first, "e", "f", 1)); ok {
		t.Error("a tampered code was accepted")
	}
	// A code minted before the change still carries an expiry, and it holds.
	old, _ := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"uid": "user123",
		"exp": time.Now().Add(-time.Minute).Unix(),
	}).SignedString(jwtSecret)
	if _, ok := qrTokenUser(old); ok {
		t.Error("an expired old-style code was accepted")
	}
}
