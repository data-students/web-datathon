/// <reference path="../pb_data/types.d.ts" />

// Challenges are read-only reference data for participants. All five rules were
// null, so the challenges page could not load anything. Writes stay
// superuser-only (managed from the admin UI).
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_4177893232")

  unmarshal({
    "listRule": "@request.auth.id != \"\"",
    "viewRule": "@request.auth.id != \"\""
  }, collection)

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_4177893232")

  unmarshal({
    "listRule": null,
    "viewRule": null
  }, collection)

  return app.save(collection)
})
