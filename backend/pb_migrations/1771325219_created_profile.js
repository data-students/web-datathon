/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = new Collection({
    "createRule": null,
    "deleteRule": null,
    "fields": [
      {
        "autogeneratePattern": "[a-z0-9]{15}",
        "hidden": false,
        "id": "text3208210256",
        "max": 15,
        "min": 15,
        "name": "id",
        "pattern": "^[a-z0-9]+$",
        "presentable": false,
        "primaryKey": true,
        "required": true,
        "system": true,
        "type": "text"
      },
      {
        "cascadeDelete": false,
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
      },
      {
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
      },
      {
        "hidden": false,
        "id": "file347571224",
        "maxSelect": 1,
        "maxSize": 0,
        "mimeTypes": [],
        "name": "photo",
        "presentable": false,
        "protected": false,
        "required": false,
        "system": false,
        "thumbs": [],
        "type": "file"
      },
      {
        "exceptDomains": [],
        "hidden": false,
        "id": "url3905132291",
        "name": "linkedIn",
        "onlyDomains": [
          "linkedin.com"
        ],
        "presentable": false,
        "required": false,
        "system": false,
        "type": "url"
      },
      {
        "exceptDomains": [],
        "hidden": false,
        "id": "url1669114857",
        "name": "github",
        "onlyDomains": [
          "github.com",
          "gitlab.com"
        ],
        "presentable": false,
        "required": false,
        "system": false,
        "type": "url"
      },
      {
        "hidden": false,
        "id": "file3060792978",
        "maxSelect": 1,
        "maxSize": 0,
        "mimeTypes": [
          "image/jpeg",
          "image/png",
          "application/pdf"
        ],
        "name": "cv",
        "presentable": false,
        "protected": true,
        "required": false,
        "system": false,
        "thumbs": [],
        "type": "file"
      },
      {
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
      },
      {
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
      },
      {
        "hidden": false,
        "id": "date3688683489",
        "max": "2026-09-01 00:00:00.000Z",
        "min": "2020-09-01 12:00:00.000Z",
        "name": "enrollment",
        "presentable": false,
        "required": false,
        "system": false,
        "type": "date"
      },
      {
        "hidden": false,
        "id": "select2648991008",
        "maxSelect": 2,
        "name": "diet",
        "presentable": false,
        "required": false,
        "system": false,
        "type": "select",
        "values": [
          "VEGETERIAN",
          "VEGAN",
          "GLUTEN-FREE",
          "DAIRY-FREE",
          "LACTOSE-FREE",
          "NUT-FREE",
          "SEAFOOD-FREE"
        ]
      },
      {
        "hidden": false,
        "id": "autodate3332085495",
        "name": "updated",
        "onCreate": true,
        "onUpdate": true,
        "presentable": false,
        "system": false,
        "type": "autodate"
      }
    ],
    "id": "pbc_268752357",
    "indexes": [],
    "listRule": null,
    "name": "profile",
    "system": false,
    "type": "base",
    "updateRule": null,
    "viewRule": null
  });

  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_268752357");

  return app.delete(collection);
})
