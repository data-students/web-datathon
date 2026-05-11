package main

import (
	"log"

	"backend/extensions"
	"github.com/pocketbase/pocketbase"
)

func main() {
	app := pocketbase.New()

	extensions.Register(app)

	if err := app.Start(); err != nil {
		log.Fatal(err)
	}
}