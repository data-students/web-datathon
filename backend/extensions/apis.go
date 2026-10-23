package extensions

import (
	"errors"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

var jwtSecret = []byte(os.Getenv("JWT_SECRET"))

func RegisterAPIRoutes(app core.App) {
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		// An empty key signs and verifies just as happily as a real one, which
		// would let anyone mint a valid check-in QR. Refuse to serve instead.
		if len(jwtSecret) == 0 {
			return errors.New("JWT_SECRET is not set: attendance QR tokens cannot be signed safely")
		}

		e.Router.GET("/api/attendance/qr-token", generateQRToken).Bind(apis.RequireAuth("users"))
		e.Router.POST("/api/attendance/confirm/{token}", confirmAttendance).Bind(apis.RequireAuth("admins"))
		return e.Next()
	})
}

// generateQRToken issues the participant's QR: a signed id with no expiry, the
// same code all weekend at the door, the missions and the jury. Nothing in it
// changes between calls, so it is the same token every time. What keeps it safe
// is checked on every scan: the signature, the participant still verified, one
// record per person and activity (unique indexes), and the name read back by
// staff. Changing JWT_SECRET invalidates every code at once.
func generateQRToken(re *core.RequestEvent) error {
	// The QR is the ticket, so only somebody with a place gets one.
	if re.Auth.GetString("status") != StatusVerified {
		return re.ForbiddenError("Only verified participants have an entry QR", nil)
	}

	signed, err := qrToken(re.Auth.Id)
	if err != nil {
		return re.InternalServerError("Could not generate token", err)
	}

	return re.JSON(http.StatusOK, map[string]string{"token": signed})
}

func qrToken(uid string) (string, error) {
	return jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{"uid": uid}).SignedString(jwtSecret)
}

// attendeeName is who the scanner just admitted.
//
// The person working the door is looking at the queue, not at the screen, so
// the one thing the screen has to say is a name they can read back out loud —
// and a name is also how a mis-scan becomes obvious before the queue moves on.
// Falls back to the address when a verified participant somehow has no profile,
// because a wrong-looking identifier is still better than an anonymous tick.
func attendeeName(app core.App, userID string) string {
	if profile, err := app.FindFirstRecordByData("profiles", "uid", userID); err == nil {
		if name := strings.TrimSpace(profile.GetString("name")); name != "" {
			return name
		}
	}
	if user, err := app.FindRecordById("users", userID); err == nil {
		return user.GetString("email")
	}
	return ""
}

// confirmAttendance validates a QR token and records attendance under the scanning admin.
func confirmAttendance(re *core.RequestEvent) error {
	parsed, err := jwt.Parse(re.Request.PathValue("token"), func(t *jwt.Token) (interface{}, error) {
		if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, re.ForbiddenError("Invalid signing method", nil)
		}
		return jwtSecret, nil
	})
	if err != nil || !parsed.Valid {
		return re.ForbiddenError("Invalid or expired token", nil)
	}

	claims, _ := parsed.Claims.(jwt.MapClaims)
	userID, _ := claims["uid"].(string)
	if userID == "" {
		return re.ForbiddenError("Invalid or expired token", nil)
	}

	// Checked again at the door, not only when the QR was issued: the code does
	// not expire, and a decision can be reversed after it. The scanner reads
	// any 403 as "do not let this person in", which is the point.
	attendee, err := re.App.FindRecordById("users", userID)
	if err != nil || attendee.GetString("status") != StatusVerified {
		return re.ForbiddenError("This participant is not verified", nil)
	}

	if existing, _ := re.App.FindFirstRecordByData("attendance", "uid", userID); existing != nil {
		// A second scan is the common case at a door — someone re-opens their QR
		// while queueing — so it answers with when the first one was, not just
		// with a refusal.
		return re.JSON(http.StatusConflict, map[string]string{
			"status": "already confirmed",
			"name":   attendeeName(re.App, userID),
			"at":     existing.GetDateTime("created").Time().UTC().Format(time.RFC3339),
		})
	}

	collection, err := re.App.FindCollectionByNameOrId("attendance")
	if err != nil {
		return re.InternalServerError("Attendance collection not found", err)
	}

	record := core.NewRecord(collection)
	record.Set("uid", userID)
	record.Set("recorder", re.Auth.Id)

	if err := re.App.Save(record); err != nil {
		return re.InternalServerError("Could not save attendance record", err)
	}

	return re.JSON(http.StatusOK, map[string]string{
		"status": "confirmed",
		"name":   attendeeName(re.App, userID),
		"at":     record.GetDateTime("created").Time().UTC().Format(time.RFC3339),
	})
}
