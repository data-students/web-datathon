package main

import (
	"log"

	"backend/extensions"
	"github.com/pocketbase/pocketbase"
	"github.com/pocketbase/pocketbase/plugins/jsvm"
	"github.com/pocketbase/pocketbase/plugins/migratecmd"
)

func main() {
	app := pocketbase.New()

	// Without these, the JS files in pb_migrations/ are never executed and the
	// app boots with only PocketBase's built-in collections.
	jsvm.MustRegister(app, jsvm.Config{
		MigrationsDir: "pb_migrations",
	})

	// Automigrate writes a migration file whenever the schema is edited from the
	// admin UI. Development only: a production server must never write to its
	// own source tree.
	migratecmd.MustRegister(app, app.RootCmd, migratecmd.Config{
		Automigrate:  extensions.EnvBool("PB_AUTOMIGRATE"),
		TemplateLang: migratecmd.TemplateLangJS,
		Dir:          "pb_migrations",
	})

	extensions.Register(app)

	if err := app.Start(); err != nil {
		log.Fatal(err)
	}
}
