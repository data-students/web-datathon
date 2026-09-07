/// <reference path="../pb_data/types.d.ts" />

// The collection was created as `profile` (singular), but hooks.go and every
// frontend call use `profiles`. Also opens the API rules (all five were null,
// i.e. superuser-only) and makes `uid` unique so a user cannot end up with
// several profile records.
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_268752357")

  collection.name = "profiles"

  unmarshal({
    "listRule": "uid = @request.auth.id || @request.auth.collectionName = \"admins\"",
    "viewRule": "uid = @request.auth.id || @request.auth.collectionName = \"admins\"",
    "createRule": "uid = @request.auth.id",
    "updateRule": "uid = @request.auth.id",
    "deleteRule": null,
    "indexes": [
      "CREATE UNIQUE INDEX `idx_profiles_uid` ON `profiles` (`uid`)"
    ]
  }, collection)

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_268752357")

  collection.name = "profile"

  unmarshal({
    "listRule": null,
    "viewRule": null,
    "createRule": null,
    "updateRule": null,
    "deleteRule": null,
    "indexes": []
  }, collection)

  return app.save(collection)
})
