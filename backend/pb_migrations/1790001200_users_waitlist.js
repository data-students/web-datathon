/// <reference path="../pb_data/types.d.ts" />

// Once the places run out, a submitted form lands in WAITLIST instead of
// PENDING (extensions/waitlist.go, switched by REGISTRATION_WAITLIST). It sits
// outside the review until staff admit it into the queue.
migrate(
	(app) => {
		const users = app.findCollectionByNameOrId('_pb_users_auth_')
		users.fields.getByName('status').values = [
			'DRAFT',
			'WAITLIST',
			'PENDING',
			'ACCEPTED',
			'DECLINED',
			'VERIFIED',
			'REJECTED'
		]
		app.save(users)
	},
	(app) => {
		// Rolling back must not lose an application: the waitlist joins the
		// queue, which is the only place left for a submitted form.
		app.db().newQuery("UPDATE users SET status = 'PENDING' WHERE status = 'WAITLIST'").execute()

		const users = app.findCollectionByNameOrId('_pb_users_auth_')
		users.fields.getByName('status').values = [
			'DRAFT',
			'PENDING',
			'ACCEPTED',
			'DECLINED',
			'VERIFIED',
			'REJECTED'
		]
		app.save(users)
	}
)
