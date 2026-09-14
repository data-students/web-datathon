/// <reference path="../pb_data/types.d.ts" />

// extensions/apis.go reads and writes this collection, but it was never created,
// so both attendance endpoints returned 500 on a fresh database.
//
// The unique index on `uid` is what actually guarantees one check-in per
// participant: confirmAttendance does a read-then-write, which two concurrent
// scans could both pass.
//
// Records are only ever written by POST /api/attendance/confirm/{token}, which
// runs with superuser privileges and bypasses these rules -- hence writes stay
// closed here.
migrate((app) => {
  const collection = new Collection({
    "id": "pbc_2087458262",
    "name": "attendance",
    "type": "base",
    "system": false,
    "listRule": "@request.auth.collectionName = \"admins\"",
    "viewRule": "@request.auth.collectionName = \"admins\"",
    "createRule": null,
    "updateRule": null,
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
        "cascadeDelete": true,
        "collectionId": "_pb_users_auth_",
        "hidden": false,
        "id": "relation1841317735",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "uid",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "relation"
      },
      {
        "cascadeDelete": false,
        "collectionId": "pbc_3841632486",
        "hidden": false,
        "id": "relation2375276105",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "recorder",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "relation"
      },
      {
        "hidden": false,
        "id": "autodate2990389176",
        "name": "created",
        "onCreate": true,
        "onUpdate": false,
        "presentable": false,
        "system": false,
        "type": "autodate"
      }
    ],
    "indexes": [
      "CREATE UNIQUE INDEX `idx_attendance_uid` ON `attendance` (`uid`)"
    ]
  });

  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_2087458262");

  return app.delete(collection);
})
