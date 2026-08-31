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

	migratecmd.MustRegister(app, app.RootCmd, migratecmd.Config{
		Automigrate:  true,
		TemplateLang: migratecmd.TemplateLangJS,
		Dir:          "pb_migrations",
	})

	extensions.Register(app)

	if err := app.Start(); err != nil {
		log.Fatal(err)
	}
}