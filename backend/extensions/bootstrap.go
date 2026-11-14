package extensions

import (
	"database/sql"
	"errors"
	"fmt"
	"log"
	"strings"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/security"
	"github.com/pocketbase/pocketbase/tools/types"
)

// Bootstrap applies the deployment's environment to an already-migrated
// database, so that `docker compose up` on an empty pb_data yields an instance
// somebody can actually log into.
//
// Every step is idempotent and every step is optional: when its variables are
// unset it leaves that setting alone, and the admin UI stays the source of
// truth. Only what the environment explicitly states gets overwritten.
//
// Progress goes to the standard logger rather than app.Logger(), because the
// latter writes to the logs database and would be invisible to whoever is
// watching `docker compose up` wondering why they cannot get in.

// devParticipants are seeded when PB_DEV_SEED is on: one account per state, so
// every branch of the registration flow is reachable without OAuth2.
// The .test TLD is reserved by RFC 6761 and can never reach a real inbox.
var devParticipants = []struct {
	email  string
	status string
}{
	{"draft@datathon.test", StatusDraft},
	{"pending@datathon.test", StatusPending},
	{"verified@datathon.test", StatusVerified},
}

// oauth2Providers maps a PocketBase provider name to its environment prefix.
// Add a row to support another provider — nothing else needs to change.
var oauth2Providers = []struct {
	name      string
	envPrefix string
}{
	{"google", "OAUTH_GOOGLE"},
	{"github", "OAUTH_GITHUB"},
}

func registerBootstrap(app *pocketbase.PocketBase) {
	// OnServe rather than OnBootstrap: the serve command runs the migrations
	// first, so by this point every collection these steps touch exists.
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		steps := []struct {
			name string
			run  func(core.App) error
		}{
			{"instance settings", applyInstanceSettings},
			{"proxy and rate limits", applyRequestSettings},
			{"backups", applyBackups},
			{"superuser", ensureSuperuser},
			{"staff accounts", ensureStaffAccounts},
			{"volunteer accounts", ensureVolunteerAccounts},
			{"checkin mission backfill", backfillCheckinMissions},
			{"vr mission backfill", backfillVrMissions},
			{"oauth2 providers", applyOAuth2Providers},
			{"development access", applyDevelopmentAccess},
		}

		for _, step := range steps {
			if err := step.run(app); err != nil {
				return fmt.Errorf("bootstrap %s: %w", step.name, err)
			}
		}

		return e.Next()
	})
}

// applyInstanceSettings names the instance and points it at an SMTP server.
// Without working mail the admin OTP never arrives, which locks staff out of
// their own login, and the welcome email in hooks.go fails on every signup.
func applyInstanceSettings(app core.App) error {
	settings := app.Settings()

	// Identity is applied regardless of mail config: it shows up in the admin
	// UI and in the subject line of every message PocketBase sends.
	settings.Meta.AppName = envOr("APP_NAME", settings.Meta.AppName)
	settings.Meta.AppURL = envOr("APP_URL", settings.Meta.AppURL)
	settings.Meta.SenderName = envOr("MAIL_SENDER_NAME", settings.Meta.SenderName)
	settings.Meta.SenderAddress = envOr("MAIL_SENDER_ADDRESS", settings.Meta.SenderAddress)

	host := env("SMTP_HOST")
	username := env("SMTP_USERNAME")
	password := env("SMTP_PASSWORD")

	switch {
	case host == "":
		log.Print("bootstrap: SMTP_HOST unset, leaving mail delivery untouched")

	// A username with no password is not a configuration, it is half of one.
	// deploy/.env.example ships a real host and a real username, so a server
	// brought up before the mailbox exists — which is the order the runbook
	// puts them in — enabled SMTP against Gmail with an empty password. Every
	// send was refused, the admin OTP never arrived, and the boot log said
	// "SMTP enabled". Skipping the block also keeps an empty variable from
	// overwriting a password somebody set by hand in the admin UI.
	//
	// Only a username makes a password compulsory: mailpit, which the
	// development stack and scripts/smoke.sh talk to, has neither.
	case username != "" && password == "":
		log.Printf(
			"bootstrap: SMTP_USERNAME is set but SMTP_PASSWORD is empty — mail is NOT configured, %s left untouched",
			host)

	default:
		settings.SMTP.Enabled = true
		settings.SMTP.Host = host
		settings.SMTP.Port = envInt("SMTP_PORT", 587)
		settings.SMTP.Username = username
		settings.SMTP.Password = password
		settings.SMTP.TLS = EnvBool("SMTP_TLS")
		log.Printf("bootstrap: SMTP enabled via %s:%d", host, settings.SMTP.Port)
	}

	return app.Save(settings)
}

// applyRequestSettings is what changes once the server sits behind a proxy on
// the public internet.
//
// Behind Cloudflare every request arrives from the proxy, so without a trusted
// header the logs and the rate limiter would see one client. The limiter's
// rules are PocketBase's defaults and are counted per IP: a venue or a campus
// network puts hundreds of people behind one address, so they are left
// editable in the admin UI rather than pinned here.
func applyRequestSettings(app core.App) error {
	settings := app.Settings()

	if headers := envList("PB_TRUSTED_PROXY_HEADERS"); len(headers) > 0 {
		settings.TrustedProxy.Headers = headers
		log.Printf("bootstrap: client IP read from %s", strings.Join(headers, ", "))
	}

	if value := env("PB_RATE_LIMITS"); value != "" {
		settings.RateLimits.Enabled = EnvBool("PB_RATE_LIMITS")
		log.Printf("bootstrap: rate limits enabled=%t", settings.RateLimits.Enabled)
	}

	return app.Save(settings)
}

// applyBackups schedules PocketBase's own backups, which zip pb_data from a
// consistent snapshot, and sends them to S3-compatible storage when a bucket
// is given. Kept on the same disk as the database, a backup survives a bad
// migration but not a lost server, which is why production sets the bucket.
func applyBackups(app core.App) error {
	cron := env("PB_BACKUPS_CRON")
	if cron == "" {
		log.Print("bootstrap: PB_BACKUPS_CRON unset, leaving backups untouched")
		return nil
	}

	settings := app.Settings()
	settings.Backups.Cron = cron
	settings.Backups.CronMaxKeep = envInt("PB_BACKUPS_MAX_KEEP", 14)

	if bucket := env("PB_BACKUPS_S3_BUCKET"); bucket != "" {
		settings.Backups.S3.Enabled = true
		settings.Backups.S3.Bucket = bucket
		settings.Backups.S3.Region = envOr("PB_BACKUPS_S3_REGION", "auto")
		settings.Backups.S3.Endpoint = env("PB_BACKUPS_S3_ENDPOINT")
		settings.Backups.S3.AccessKey = env("PB_BACKUPS_S3_ACCESS_KEY")
		settings.Backups.S3.Secret = env("PB_BACKUPS_S3_SECRET")
	}

	if err := app.Save(settings); err != nil {
		return err
	}

	destination := "local disk"
	if settings.Backups.S3.Enabled {
		destination = "s3 bucket " + settings.Backups.S3.Bucket
	}
	log.Printf("bootstrap: backups %q, keeping %d, to %s", cron, settings.Backups.CronMaxKeep, destination)

	return nil
}

// ensureSuperuser upserts the PocketBase admin-UI account, so a fresh database
// does not require fishing the installer link out of the container logs.
func ensureSuperuser(app core.App) error {
	email, password := env("PB_SUPERUSER_EMAIL"), env("PB_SUPERUSER_PASSWORD")
	if email == "" || password == "" {
		log.Print("bootstrap: PB_SUPERUSER_EMAIL/PASSWORD unset, skipping superuser")
		return nil
	}

	record, err := findAuthRecord(app, core.CollectionNameSuperusers, email)
	if err != nil {
		return err
	}

	if record == nil {
		collection, err := app.FindCollectionByNameOrId(core.CollectionNameSuperusers)
		if err != nil {
			return err
		}
		record = core.NewRecord(collection)
		record.Set("email", email)
	}

	// Set unconditionally so changing the variable rotates the password.
	record.SetPassword(password)

	if err := app.Save(record); err != nil {
		return err
	}

	log.Printf("bootstrap: superuser ready (%s)", email)

	return nil
}

// ensureStaffAccounts creates the `admins` records that gate /admin. The
// collection authenticates by email OTP only, so the stored password is never
// used to log in — it exists because the schema marks the field required.
func ensureStaffAccounts(app core.App) error {
	emails := envList("ADMIN_EMAILS")
	if len(emails) == 0 {
		log.Print("bootstrap: ADMIN_EMAILS unset, skipping staff accounts")
		return nil
	}

	collection, err := app.FindCollectionByNameOrId("admins")
	if err != nil {
		return err
	}

	created := 0

	for _, email := range emails {
		existing, err := findAuthRecord(app, collection, email)
		if err != nil {
			return err
		}
		if existing != nil {
			continue
		}

		record := core.NewRecord(collection)
		record.Set("email", email)
		record.Set("verified", true)
		record.SetPassword(security.RandomString(40))

		if err := app.Save(record); err != nil {
			return err
		}

		created++
	}

	log.Printf("bootstrap: %d staff account(s) configured, %d newly created", len(emails), created)

	return nil
}

// ensureVolunteerAccounts creates the `volunteers` records that gate the
// scanner-only view of /admin. Same OTP-only shape as ensureStaffAccounts,
// separate collection so these accounts never gain admins' permissions.
func ensureVolunteerAccounts(app core.App) error {
	emails := envList("VOLUNTEER_EMAILS")
	if len(emails) == 0 {
		log.Print("bootstrap: VOLUNTEER_EMAILS unset, skipping volunteer accounts")
		return nil
	}

	collection, err := app.FindCollectionByNameOrId("volunteers")
	if err != nil {
		return err
	}

	created := 0

	for _, email := range emails {
		existing, err := findAuthRecord(app, collection, email)
		if err != nil {
			return err
		}
		if existing != nil {
			continue
		}

		record := core.NewRecord(collection)
		record.Set("email", email)
		record.Set("verified", true)
		record.SetPassword(security.RandomString(40))

		if err := app.Save(record); err != nil {
			return err
		}

		created++
	}

	log.Printf("bootstrap: %d volunteer account(s) configured, %d newly created", len(emails), created)

	return nil
}

// backfillCheckinMissions makes the door's "attendance" scan also complete
// the "checkin" Data Mission, for everyone who was scanned in before that
// became true (2026-11-14, live during the event). It only adds the mission
// rows a confirmed attendance is now missing — nothing existing is read back
// or changed, and running it again on every later boot finds nothing left to
// do. Going forward, extensions/apis.go's confirmAttendance records both at
// once.
func backfillCheckinMissions(app core.App) error {
	attended, err := app.FindAllRecords("attendance")
	if err != nil {
		return err
	}
	if len(attended) == 0 {
		return nil
	}

	checkedIn, err := app.FindAllRecords("mission_scans")
	if err != nil {
		return err
	}
	hasCheckin := make(map[string]bool, len(checkedIn))
	for _, row := range checkedIn {
		if row.GetString("mission") == "checkin" {
			hasCheckin[row.GetString("uid")] = true
		}
	}

	created := 0
	for _, row := range attended {
		uid := row.GetString("uid")
		if hasCheckin[uid] {
			continue
		}
		if err := saveMissionScan(app, uid, "checkin", row.GetString("recorder")); err != nil {
			return err
		}
		created++
	}

	log.Printf("bootstrap: %d checkin mission(s) backfilled from attendance, %d already had it", created, len(attended)-created)

	return nil
}

// backfillVrMissions is backfillCheckinMissions' sibling for the "vr"
// mission: a staff override (vrOverrideRoute's mark_checked_in) used to mark
// a VR ticket checked in without that reaching Data Missions, the same gap
// "checkin" had (Lucía, 2026-11-14). Additive only and a no-op on every
// later boot, same as that one.
func backfillVrMissions(app core.App) error {
	checkedIn, err := app.FindAllRecords("vr_tickets", dbx.HashExp{"status": vrCheckedIn})
	if err != nil {
		return err
	}
	if len(checkedIn) == 0 {
		return nil
	}

	scans, err := app.FindAllRecords("mission_scans")
	if err != nil {
		return err
	}
	hasVr := make(map[string]bool, len(scans))
	for _, row := range scans {
		if row.GetString("mission") == "vr" {
			hasVr[row.GetString("uid")] = true
		}
	}

	created := 0
	for _, row := range checkedIn {
		uid := row.GetString("uid")
		if hasVr[uid] {
			continue
		}
		recorder := row.GetString("checked_in_by")
		if recorder == "" {
			recorder = row.GetString("uid") // better than failing the row entirely
		}
		if err := saveMissionScan(app, uid, "vr", recorder); err != nil {
			return err
		}
		created++
	}

	log.Printf("bootstrap: %d vr mission(s) backfilled from vr_tickets, %d already had it", created, len(checkedIn)-created)

	return nil
}

// applyOAuth2Providers configures participant login from the environment, so
// the client secrets live in the deployment's config rather than in pb_data.
// With no OAUTH_* variables set this is a no-op and whatever the admin UI holds
// is left in place.
func applyOAuth2Providers(app core.App) error {
	var configs []core.OAuth2ProviderConfig
	var names []string

	for _, provider := range oauth2Providers {
		clientID := env(provider.envPrefix + "_CLIENT_ID")
		clientSecret := env(provider.envPrefix + "_CLIENT_SECRET")
		if clientID == "" || clientSecret == "" {
			continue
		}

		configs = append(configs, core.OAuth2ProviderConfig{
			Name:         provider.name,
			ClientId:     clientID,
			ClientSecret: clientSecret,
		})
		names = append(names, provider.name)
	}

	if len(configs) == 0 {
		log.Print("bootstrap: no OAUTH_*_CLIENT_ID/SECRET pair set, leaving OAuth2 providers untouched")
		return nil
	}

	collection, err := app.FindCollectionByNameOrId("users")
	if err != nil {
		return err
	}

	collection.OAuth2.Enabled = true
	collection.OAuth2.Providers = configs

	if err := app.Save(collection); err != nil {
		return err
	}

	log.Printf("bootstrap: OAuth2 providers configured (%s)", strings.Join(names, ", "))

	return nil
}

// applyDevelopmentAccess opens a password login for participants while there is
// no OAuth2 provider to authenticate against.
//
// The schema keeps `users` OAuth2-only; this toggles the collection at runtime
// instead, and turning PB_DEV_SEED back off closes it again on the next boot.
// That reversibility is the point — a half-open door left behind by a forgotten
// flag would be worse than no dev login at all.
func applyDevelopmentAccess(app core.App) error {
	collection, err := app.FindCollectionByNameOrId("users")
	if err != nil {
		return err
	}

	enabled := EnvBool("PB_DEV_SEED")

	if collection.PasswordAuth.Enabled != enabled {
		collection.PasswordAuth.Enabled = enabled
		if enabled {
			collection.PasswordAuth.IdentityFields = []string{"email"}
		} else {
			collection.PasswordAuth.IdentityFields = nil
		}

		if err := app.Save(collection); err != nil {
			return err
		}

		if !enabled {
			log.Print("bootstrap: PB_DEV_SEED is off, participant password login disabled")
		}
	}

	if !enabled {
		return nil
	}

	log.Print("bootstrap: WARNING PB_DEV_SEED is on — participants can log in with a password. Never enable this in production.")

	password := envOr("PB_DEV_PASSWORD", "datathon123")

	for _, participant := range devParticipants {
		existing, err := findAuthRecord(app, collection, participant.email)
		if err != nil {
			return err
		}
		// Each account is named after the state it exists to demonstrate, so its
		// state is restored on every boot: a walk-through and a smoke run both
		// move these accounts on, and a restart is how you get back to a known
		// starting point. Only the seeded three are touched.
		if existing != nil {
			if existing.GetString("status") != participant.status {
				setSeededState(existing, participant.status)
				if err := app.Save(existing); err != nil {
					return err
				}
				// Votes left from the walk-through would contradict the status
				// just restored until somebody voted again.
				if err := forgetVotes(app, existing.Id); err != nil {
					return err
				}
				log.Printf("bootstrap: reset %s back to %s", participant.email, participant.status)
			}
			continue
		}

		// Saving here runs the usual users hooks, so the profile record and the
		// welcome email come from the same code path as a real signup.
		record := core.NewRecord(collection)
		record.Set("email", participant.email)
		record.Set("verified", true)
		setSeededState(record, participant.status)
		record.SetPassword(password)

		if err := app.Save(record); err != nil {
			return err
		}

		log.Printf("bootstrap: seeded %s participant %s", participant.status, participant.email)
	}

	return nil
}

// findAuthRecord returns nil (and no error) when the account does not exist,
// separating "not there yet" from a genuine lookup failure.
func findAuthRecord(app core.App, collection any, email string) (*core.Record, error) {
	record, err := app.FindAuthRecordByEmail(collection, email)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	return record, nil
}

// setSeededState puts a seeded account in `status` the way a real one would
// have got there: anything past DRAFT has been submitted, so it carries a
// submission time, and a draft does not.
func setSeededState(record *core.Record, status string) {
	record.Set("status", status)
	if status == StatusDraft {
		record.Set("submitted_at", "")
	} else if record.GetDateTime("submitted_at").IsZero() {
		record.Set("submitted_at", types.NowDateTime())
	}
}
