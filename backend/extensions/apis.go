package extensions

import (
	"net/http"
	"os"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
)

var jwtSecret = []byte(os.Getenv("JWT_SECRET"))

func RegisterAPIRoutes(app core.App) {
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		e.Router.GET("/api/attendance/qr-token", generateQRToken).Bind(apis.RequireAuth("users"))
		e.Router.POST("/api/attendance/confirm/{token}", confirmAttendance).Bind(apis.RequireAuth("admins"))
		return e.Next()
	})
}

// generateQRToken issues a 15-minute JWT for the authenticated user to display as a QR code.
func generateQRToken(re *core.RequestEvent) error {
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"uid": re.Auth.Id,
		"exp": time.Now().Add(15 * time.Minute).Unix(),
	})

	signed, err := token.SignedString(jwtSecret)
	if err != nil {
		return re.InternalServerError("Could not generate token", err)
	}

	return re.JSON(http.StatusOK, map[string]string{"token": signed})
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

	userID := parsed.Claims.(jwt.MapClaims)["uid"].(string)

	if existing, _ := re.App.FindFirstRecordByData("attendance", "uid", userID); existing != nil {
		return re.JSON(http.StatusConflict, map[string]string{"status": "already confirmed"})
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

	return re.JSON(http.StatusOK, map[string]string{"status": "confirmed"})
}
