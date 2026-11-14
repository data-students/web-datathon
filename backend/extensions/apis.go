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
		// Admins only: volunteers now scan missions and meals instead (Lucía,
		// 2026-11-14), so the door is one less thing for them to be shown.
		e.Router.POST("/api/attendance/confirm/{token}", confirmAttendance).Bind(apis.RequireAuth("admins"))
		e.Router.POST("/api/staff/request-otp", requestStaffOTP)
		return e.Next()
	})
}

// qrLifetime is how long an entry QR is good for. The participant's screen
// renews it before it runs out, so a code on screen always works and a
// screenshot passed to somebody else stops working within the quarter hour.
const qrLifetime = 15 * time.Minute

// generateQRToken issues the participant's QR: their id, signed, valid for
// qrLifetime. The same code serves the door, the missions, the VR and the jury.
func generateQRToken(re *core.RequestEvent) error {
	// The QR is the ticket, so only somebody with a place gets one.
	if re.Auth.GetString("status") != StatusVerified {
		return re.ForbiddenError("Only verified participants have an entry QR", nil)
	}

	signed, err := qrToken(re.Auth.Id, time.Now())
	if err != nil {
		return re.InternalServerError("Could not generate token", err)
	}

	return re.JSON(http.StatusOK, map[string]any{
		"token":   signed,
		"expires": time.Now().Add(qrLifetime).UTC().Format(time.RFC3339),
	})
}

func qrToken(uid string, now time.Time) (string, error) {
	return jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"uid": uid,
		"exp": now.Add(qrLifetime).Unix(),
	}).SignedString(jwtSecret)
}

// qrTokenUser reads the participant out of an entry QR: signed with the
// server's key and not expired, or nothing. Every scanner goes through here —
// the door, the missions, the VR and the jury — so one rule decides what a
// valid code is. Whether that participant still has a place is the caller's
// to check, at the moment of the scan.
func qrTokenUser(token string) (string, bool) {
	if len(jwtSecret) == 0 {
		return "", false
	}
	parsed, err := jwt.Parse(token, func(t *jwt.Token) (interface{}, error) {
		if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, jwt.ErrSignatureInvalid
		}
		return jwtSecret, nil
	}, jwt.WithExpirationRequired())
	if err != nil || !parsed.Valid {
		return "", false
	}
	claims, _ := parsed.Claims.(jwt.MapClaims)
	uid, _ := claims["uid"].(string)
	return uid, uid != ""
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

// attendeeShirtSize is the welcome pack size to hand over at the door
// (Lucía, 2026-11-13). Empty if the profile has none — the form requires it,
// but a record saved before that was true, or with no profile at all, must
// not make the door screen lie about a size.
func attendeeShirtSize(app core.App, userID string) string {
	profile, err := app.FindFirstRecordByData("profiles", "uid", userID)
	if err != nil {
		return ""
	}
	return profile.GetString("shirt_size")
}

// confirmAttendance validates a QR token and records attendance under the scanning admin.
func confirmAttendance(re *core.RequestEvent) error {
	userID, ok := qrTokenUser(re.Request.PathValue("token"))
	if !ok {
		return re.ForbiddenError("Invalid or expired token", nil)
	}

	// Checked again at the door, not only when the QR was issued: a decision
	// can be reversed inside the quarter hour a code lives. The scanner reads
	// any 403 as "do not let this person in", which is the point.
	attendee, err := re.App.FindRecordById("users", userID)
	if err != nil || attendee.GetString("status") != StatusVerified {
		return re.ForbiddenError("This participant is not verified", nil)
	}

	if existing, _ := re.App.FindFirstRecordByData("attendance", "uid", userID); existing != nil {
		// Self-heals anybody confirmed before the door started also completing
		// "checkin" (2026-11-14): costs nothing on every later rescan, and the
		// unique index makes a duplicate a no-op.
		ensureCheckinMission(re.App, userID, re.Auth.Id)
		// A second scan is the common case at a door — someone re-opens their QR
		// while queueing — so it answers with when the first one was, not just
		// with a refusal.
		return re.JSON(http.StatusConflict, map[string]string{
			"status": "already confirmed",
			"name":   attendeeName(re.App, userID),
			"shirt":  attendeeShirtSize(re.App, userID),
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

	// The door is check-in: a scan here completes the "checkin" Data Mission
	// too, so nobody has to be scanned twice for the same thing (Lucía,
	// 2026-11-14, live during the event).
	ensureCheckinMission(re.App, userID, re.Auth.Id)

	return re.JSON(http.StatusOK, map[string]string{
		"status": "confirmed",
		"name":   attendeeName(re.App, userID),
		"shirt":  attendeeShirtSize(re.App, userID),
		"at":     record.GetDateTime("created").Time().UTC().Format(time.RFC3339),
	})
}

// ensureCheckinMission records the "checkin" Data Mission for uid if it is
// not there yet. Best-effort and silent: a door scan must never fail, or
// read as denied, over the mission side-effect. The unique index on
// (uid, mission) makes a second call, from a rescan or from missions.go's
// own scanner, a harmless no-op.
func ensureCheckinMission(app core.App, uid, recorder string) {
	if existing, _ := findMissionScan(app, uid, "checkin"); existing != nil {
		return
	}
	if err := saveMissionScan(app, uid, "checkin", recorder); err != nil {
		app.Logger().Warn("could not record the checkin mission from the door", "uid", uid, "error", err)
	}
}
