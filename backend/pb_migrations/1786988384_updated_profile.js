/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_268752357")

  // update collection data
  unmarshal({
    "createRule": "@request.auth.id != \"\" && uid = @request.auth.id",
    "listRule": "@request.auth.id != \"\" && (uid = @request.auth.id || @request.auth.collectionName = \"admins\")",
    "name": "profiles",
    "updateRule": "@request.auth.id != \"\" && uid = @request.auth.id",
    "viewRule": "@request.auth.id != \"\" && (uid = @request.auth.id || @request.auth.collectionName = \"admins\")"
  }, collection)

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_268752357")

  // update collection data
  unmarshal({
    "createRule": null,
    "listRule": null,
    "name": "profile",
    "updateRule": null,
    "viewRule": null
  }, collection)

  return app.save(collection)
})
