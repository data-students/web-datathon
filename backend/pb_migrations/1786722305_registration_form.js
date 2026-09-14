/// <reference path="../pb_data/types.d.ts" />

// The registration form. Filling in `profiles` IS the application -- a separate
// `applications` collection would duplicate the name, the CV and the links, and
// leave two records to keep in sync.
//
// The contact email is deliberately absent: it already lives on `users` and is
// the login identity. `email_academic` is a different fact (proof of enrolment)
// and so gets its own field.
//
// Fields are added without an explicit `id`: PocketBase then matches them by
// name and reuses the original id, which keeps this migration idempotent and
// lets it update `university` and `diet` in place.
migrate((app) => {
  const profiles = app.findCollectionByNameOrId("pbc_268752357")

  // --- 1. Personal details -------------------------------------------------
  profiles.fields.add(new Field({
    "name": "birthdate",
    "type": "date",
    "required": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  profiles.fields.add(new Field({
    "name": "gender",
    "type": "select",
    "maxSelect": 1,
    "values": ["WOMAN", "MAN", "NON_BINARY", "PREFER_NOT_TO_SAY"],
    "required": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  // ISO 3166-1 alpha-2. Storing the code rather than a free-text country name
  // keeps the data aggregatable; the picker lives in $lib/config/countries.ts.
  profiles.fields.add(new Field({
    "name": "country",
    "type": "text",
    "pattern": "^[A-Z]{2}$",
    "min": 2,
    "max": 2,
    "autogeneratePattern": "",
    "required": false,
    "primaryKey": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  profiles.fields.add(new Field({
    "name": "city",
    "type": "text",
    "max": 100,
    "min": 0,
    "pattern": "",
    "autogeneratePattern": "",
    "required": false,
    "primaryKey": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  // --- 2. Academic background ---------------------------------------------
  profiles.fields.add(new Field({
    "name": "study_level",
    "type": "select",
    "maxSelect": 1,
    "values": ["BATXILLERAT", "FP_CFGS", "GRAU", "MASTER", "PHD", "RECENT_GRADUATE"],
    "required": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  profiles.fields.add(new Field({
    "name": "email_academic",
    "type": "email",
    "exceptDomains": null,
    "onlyDomains": null,
    "required": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  // "OTHER" pairs with university_other so the list stays short without
  // turning anyone away.
  profiles.fields.add(new Field({
    "name": "university",
    "type": "select",
    "maxSelect": 1,
    "values": ["UPC", "UB", "UPF", "UAB", "URL", "UOC", "UDG", "URV", "UDL", "OTHER"],
    "required": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  profiles.fields.add(new Field({
    "name": "university_other",
    "type": "text",
    "max": 150,
    "min": 0,
    "pattern": "",
    "autogeneratePattern": "",
    "required": false,
    "primaryKey": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  // degree_raw is what the applicant typed; degree_field is our normalisation
  // of it (extensions/degrees.go). Both are kept: the raw value is the truth,
  // the normalised one is what you can group by.
  profiles.fields.add(new Field({
    "name": "degree_raw",
    "type": "text",
    "max": 200,
    "min": 0,
    "pattern": "",
    "autogeneratePattern": "",
    "required": false,
    "primaryKey": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  profiles.fields.add(new Field({
    "name": "degree_field",
    "type": "select",
    "maxSelect": 1,
    "values": ["DATA_AI", "SOFTWARE", "MATHS_STATS", "ENGINEERING", "BUSINESS", "OTHER"],
    "required": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  profiles.fields.add(new Field({
    "name": "study_year",
    "type": "select",
    "maxSelect": 1,
    "values": ["1", "2", "3", "4", "5"],
    "required": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  // --- 3. Experience -------------------------------------------------------
  // A select rather than a bool: the question is mandatory, and a bool cannot
  // tell "answered no" apart from "not answered yet".
  profiles.fields.add(new Field({
    "name": "first_hackathon",
    "type": "select",
    "maxSelect": 1,
    "values": ["YES", "NO"],
    "required": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  profiles.fields.add(new Field({
    "name": "skill_level",
    "type": "text",
    "max": 500,
    "min": 0,
    "pattern": "",
    "autogeneratePattern": "",
    "required": false,
    "primaryKey": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  profiles.fields.add(new Field({
    "name": "motivation",
    "type": "text",
    "max": 1000,
    "min": 0,
    "pattern": "",
    "autogeneratePattern": "",
    "required": false,
    "primaryKey": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  profiles.fields.add(new Field({
    "name": "projects",
    "type": "text",
    "max": 1000,
    "min": 0,
    "pattern": "",
    "autogeneratePattern": "",
    "required": false,
    "primaryKey": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  // --- 4. Logistics --------------------------------------------------------
  profiles.fields.add(new Field({
    "name": "shirt_size",
    "type": "select",
    "maxSelect": 1,
    "values": ["XS", "S", "M", "L", "XL", "XXL"],
    "required": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  // The multi-select is what gives catering usable head counts; dietary_notes
  // captures the long tail that no fixed list covers. Different jobs, so both
  // stay. maxSelect was 2, which is too few for a real combination of needs.
  profiles.fields.add(new Field({
    "name": "diet",
    "type": "select",
    "maxSelect": 7,
    "values": [
      "VEGETARIAN",
      "VEGAN",
      "GLUTEN-FREE",
      "DAIRY-FREE",
      "LACTOSE-FREE",
      "NUT-FREE",
      "SEAFOOD-FREE"
    ],
    "required": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  profiles.fields.add(new Field({
    "name": "dietary_notes",
    "type": "text",
    "max": 500,
    "min": 0,
    "pattern": "",
    "autogeneratePattern": "",
    "required": false,
    "primaryKey": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  profiles.fields.add(new Field({
    "name": "accessibility_notes",
    "type": "text",
    "max": 500,
    "min": 0,
    "pattern": "",
    "autogeneratePattern": "",
    "required": false,
    "primaryKey": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  profiles.fields.add(new Field({
    "name": "heard_about",
    "type": "select",
    "maxSelect": 1,
    "values": ["PREVIOUS_EDITION", "SOCIAL_MEDIA", "UNIVERSITY", "FRIENDS", "POSTERS", "OTHER"],
    "required": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  profiles.fields.add(new Field({
    "name": "heard_about_other",
    "type": "text",
    "max": 150,
    "min": 0,
    "pattern": "",
    "autogeneratePattern": "",
    "required": false,
    "primaryKey": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  profiles.fields.add(new Field({
    "name": "comments",
    "type": "text",
    "max": 1000,
    "min": 0,
    "pattern": "",
    "autogeneratePattern": "",
    "required": false,
    "primaryKey": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  // --- 5. Consents ---------------------------------------------------------
  // Privacy acceptance is stored as when + which version, not as a boolean: a
  // bare `true` cannot show what the person actually agreed to.
  profiles.fields.add(new Field({
    "name": "privacy_accepted_at",
    "type": "date",
    "required": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  profiles.fields.add(new Field({
    "name": "privacy_version",
    "type": "text",
    "max": 20,
    "min": 0,
    "pattern": "",
    "autogeneratePattern": "",
    "required": false,
    "primaryKey": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  // Left non-required in the schema on purpose: they are conditionally
  // mandatory (catering only if a dietary or accessibility need was given, CV
  // sharing only if a CV was attached) and PocketBase cannot express that.
  // extensions/hooks.go is what enforces it.
  for (const name of ["consent_catering", "consent_image", "consent_cv_sponsors"]) {
    profiles.fields.add(new Field({
      "name": name,
      "type": "bool",
      "required": false,
      "presentable": false,
      "system": false,
      "hidden": false
    }))
  }

  // --- Removals ------------------------------------------------------------
  // `degree` (BACHELOR'S/MASTER'S/PHD) is now said by study_level, and
  // `enrollment` by study_year. Keeping them would be two fields for one fact.
  profiles.fields.removeById("select2812505443")
  profiles.fields.removeById("date3688683489")

  app.save(profiles)

  // --- users ---------------------------------------------------------------
  const users = app.findCollectionByNameOrId("_pb_users_auth_")

  // DRAFT separates "account exists, form not sent" from "sent, awaiting
  // review". Without it there is no way to tell the two apart.
  users.fields.add(new Field({
    "id": "select2063623452",
    "name": "status",
    "type": "select",
    "maxSelect": 1,
    "values": ["DRAFT", "PENDING", "VERIFIED", "REJECTED"],
    "required": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  // Staff could not list participants at all, which makes a review queue
  // impossible. Participants still only ever see themselves.
  unmarshal({
    "listRule": "id = @request.auth.id || @request.auth.collectionName = \"admins\"",
    "viewRule": "id = @request.auth.id || @request.auth.collectionName = \"admins\""
  }, users)

  return app.save(users)
}, (app) => {
  const profiles = app.findCollectionByNameOrId("pbc_268752357")

  for (const name of [
    "birthdate", "gender", "country", "city",
    "study_level", "email_academic", "university_other", "degree_raw", "degree_field", "study_year",
    "first_hackathon", "skill_level", "motivation", "projects",
    "shirt_size", "dietary_notes", "accessibility_notes", "heard_about", "heard_about_other", "comments",
    "privacy_accepted_at", "privacy_version", "consent_catering", "consent_image", "consent_cv_sponsors"
  ]) {
    const field = profiles.fields.getByName(name)
    if (field) profiles.fields.removeById(field.id)
  }

  profiles.fields.add(new Field({
    "id": "select2812505443",
    "name": "degree",
    "type": "select",
    "maxSelect": 1,
    "values": ["BACHELOR’S", "MASTER’S", "PHD"],
    "required": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  profiles.fields.add(new Field({
    "id": "date3688683489",
    "name": "enrollment",
    "type": "date",
    "required": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  profiles.fields.add(new Field({
    "name": "university",
    "type": "select",
    "maxSelect": 1,
    "values": ["UPC", "UB", "UPF", "UAB"],
    "required": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  profiles.fields.add(new Field({
    "name": "diet",
    "type": "select",
    "maxSelect": 2,
    "values": [
      "VEGETERIAN", "VEGAN", "GLUTEN-FREE", "DAIRY-FREE",
      "LACTOSE-FREE", "NUT-FREE", "SEAFOOD-FREE"
    ],
    "required": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  app.save(profiles)

  const users = app.findCollectionByNameOrId("_pb_users_auth_")

  users.fields.add(new Field({
    "id": "select2063623452",
    "name": "status",
    "type": "select",
    "maxSelect": 1,
    "values": ["PENDING", "VERIFIED", "REJECTED"],
    "required": false,
    "presentable": false,
    "system": false,
    "hidden": false
  }))

  unmarshal({
    "listRule": "id = @request.auth.id",
    "viewRule": "id = @request.auth.id"
  }, users)

  return app.save(users)
})
