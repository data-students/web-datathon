/// <reference path="../pb_data/types.d.ts" />

// `thanked_at`: when the thank-you after the event reached somebody who checked in
// (extensions/thanks.go), so pressing send again finishes the list instead of
// mailing everybody twice. Additive only.
migrate(
	(app) => {
		const users = app.findCollectionByNameOrId('_pb_users_auth_')
		users.fields.add(new DateField({ name: 'thanked_at' }))
		app.save(users)
	},
	(app) => {
		const users = app.findCollectionByNameOrId('_pb_users_auth_')
		users.fields.removeByName('thanked_at')
		app.save(users)
	}
)
