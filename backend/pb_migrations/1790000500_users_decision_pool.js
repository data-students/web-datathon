/// <reference path="../pb_data/types.d.ts" />

// Staff decide over weeks and everybody has to hear on the same day, so a
// decision now parks before it is sent: ACCEPTED and DECLINED are "decided, not
// told". The portal treats them exactly as PENDING and no mail leaves until the
// batch is dispatched, which is what lets staff change their mind about anyone
// right up to the moment they press send.
//
// VERIFIED and REJECTED keep their meaning and become terminal.
migrate(
	(app) => {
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
	},
	(app) => {
		// Anything parked goes back to the queue rather than being sent by a
		// rollback nobody asked to send.
		app.db()
			.newQuery("UPDATE users SET status = 'PENDING' WHERE status IN ('ACCEPTED', 'DECLINED')")
			.execute()

		const users = app.findCollectionByNameOrId('_pb_users_auth_')
		users.fields.getByName('status').values = ['DRAFT', 'PENDING', 'VERIFIED', 'REJECTED']
		app.save(users)
	}
)
