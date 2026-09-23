/// <reference path="../pb_data/types.d.ts" />

// `users.createRule` was never set, so it kept PocketBase's default of `""`:
// anyone could POST a users record without signing in. With a status of their
// choosing and their own address, a later OAuth2 login with that address links
// to the record and skips staff review; with somebody else's address, it
// squats their account before they ever arrive.
//
// Participants only ever sign up through OAuth2, which PocketBase runs as an
// internal create request in the "oauth2" context, so that is the one context
// allowed to create. The status a new record starts with is forced in hooks.go
// as well, because a rule decides who may create, not what they may write.
migrate(
	(app) => {
		const users = app.findCollectionByNameOrId('_pb_users_auth_')
		users.createRule = '@request.context = "oauth2"'
		app.save(users)
	},
	(app) => {
		const users = app.findCollectionByNameOrId('_pb_users_auth_')
		users.createRule = ''
		app.save(users)
	}
)
