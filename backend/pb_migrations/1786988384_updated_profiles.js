/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_268752357")

  // update field
  collection.fields.addAt(1, new Field({
    "cascadeDelete": true,
    "collectionId": "_pb_users_auth_",
    "hidden": false,
    "id": "relation1402668550",
    "maxSelect": 1,
    "minSelect": 0,
    "name": "uid",
    "presentable": false,
    "required": true,
    "system": false,
    "type": "relation"
  }))

  // update field
  collection.fields.addAt(2, new Field({
    "autogeneratePattern": "",
    "hidden": false,
    "id": "text1579384326",
    "max": 0,
    "min": 0,
    "name": "name",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": true,
    "system": false,
    "type": "text"
  }))

  // update field
  collection.fields.addAt(7, new Field({
    "hidden": false,
    "id": "select2692384236",
    "maxSelect": 1,
    "name": "university",
    "presentable": false,
    "required": true,
    "system": false,
    "type": "select",
    "values": [
      "UPC",
      "UB",
      "UPF",
      "UAB"
    ]
  }))

  // update field
  collection.fields.addAt(8, new Field({
    "hidden": false,
    "id": "select2812505443",
    "maxSelect": 1,
    "name": "degree",
    "presentable": false,
    "required": true,
    "system": false,
    "type": "select",
    "values": [
      "BACHELOR’S",
      "MASTER’S",
      "PHD"
    ]
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_268752357")

  // update field
  collection.fields.addAt(1, new Field({
    "cascadeDelete": true,
    "collectionId": "_pb_users_auth_",
    "hidden": false,
    "id": "relation1402668550",
    "maxSelect": 1,
    "minSelect": 0,
    "name": "uid",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "relation"
  }))

  // update field
  collection.fields.addAt(2, new Field({
    "autogeneratePattern": "",
    "hidden": false,
    "id": "text1579384326",
    "max": 0,
    "min": 0,
    "name": "name",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  // update field
  collection.fields.addAt(7, new Field({
    "hidden": false,
    "id": "select2692384236",
    "maxSelect": 1,
    "name": "university",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "select",
    "values": [
      "UPC",
      "UB",
      "UPF",
      "UAB"
    ]
  }))

  // update field
  collection.fields.addAt(8, new Field({
    "hidden": false,
    "id": "select2812505443",
    "maxSelect": 1,
    "name": "degree",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "select",
    "values": [
      "BACHELOR’S",
      "MASTER’S",
      "PHD"
    ]
  }))

  return app.save(collection)
})
