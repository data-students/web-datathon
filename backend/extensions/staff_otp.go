package extensions

import (
	"net/http"

	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/mails"
	"github.com/pocketbase/pocketbase/tools/security"
)

// requestStaffOTP is the one door /admin-login knocks on. It looks the email
// up in `admins` first; only when it is not there does it create (or reuse)
// a `volunteers` record for it, then emails an OTP the same way PocketBase's
// own request-otp endpoint does.
//
// Deliberate trade-off (Lucía, 2026-11-13): no allowlist, so anybody who
// knows the address of /admin-login can grant scanner access to any email —
// but that email still only ever reaches `confirmAttendance`/`scanMission`,
// never the 735 participants' data, which is what the volunteer account was
// built to guarantee.
func requestStaffOTP(re *core.RequestEvent) error {
	form := struct {
		Email string `json:"email"`
	}{}
	if err := re.BindBody(&form); err != nil {
		return re.BadRequestError("An error occurred while loading the submitted data.", err)
	}
	if form.Email == "" {
		return re.BadRequestError("Email is required.", nil)
	}

	admins, err := re.App.FindCollectionByNameOrId("admins")
	if err != nil {
		return re.InternalServerError("", err)
	}

	record, err := findAuthRecord(re.App, admins, form.Email)
	if err != nil {
		return re.InternalServerError("", err)
	}

	if record == nil {
		record, err = ensureVolunteerRecord(re.App, form.Email)
		if err != nil {
			return re.InternalServerError("", err)
		}
	}

	otpId, err := issueOTP(re.App, record)
	if err != nil {
		return re.InternalServerError("", err)
	}

	return re.JSON(http.StatusOK, map[string]string{
		"collection": record.Collection().Name,
		"otpId":      otpId,
	})
}

// ensureVolunteerRecord finds or creates a `volunteers` record for email —
// the self-service counterpart of ensureVolunteerAccounts (bootstrap.go),
// which only seeds the emails listed in VOLUNTEER_EMAILS at boot.
func ensureVolunteerRecord(app core.App, email string) (*core.Record, error) {
	collection, err := app.FindCollectionByNameOrId("volunteers")
	if err != nil {
		return nil, err
	}

	existing, err := findAuthRecord(app, collection, email)
	if err != nil {
		return nil, err
	}
	if existing != nil {
		return existing, nil
	}

	record := core.NewRecord(collection)
	record.Set("email", email)
	record.Set("verified", true)
	record.SetPassword(security.RandomString(40))

	if err := app.Save(record); err != nil {
		return nil, err
	}

	return record, nil
}

// issueOTP creates and emails a one-time code for record, the same way
// PocketBase's own /api/collections/{collection}/request-otp does, and
// returns the new OTP's id.
func issueOTP(app core.App, record *core.Record) (string, error) {
	collection := record.Collection()
	password := security.RandomStringWithAlphabet(collection.OTP.Length, "1234567890")

	otp := core.NewOTP(app)
	otp.SetCollectionRef(collection.Id)
	otp.SetRecordRef(record.Id)
	otp.SetPassword(password)

	if err := app.Save(otp); err != nil {
		return "", err
	}

	if err := mails.SendRecordOTP(app, record, otp.Id, password); err != nil {
		return "", err
	}

	return otp.Id, nil
}
