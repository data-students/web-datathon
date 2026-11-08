/// <reference path="../pb_data/types.d.ts" />

// What a withdrawal leaves behind (extensions/withdraw.go): when it happened,
// what the person held then, and which member of staff recorded it, empty when
// they did it themselves. Earlier withdrawals keep these empty: their dates were
// never recorded and are not invented here.
//
// `draft_nudged_at`: when the reminder to finish an unsent form reached them
// (extensions/draft_reminder.go). It goes out once per person.
migrate(
	(app) => {
		const users = app.findCollectionByNameOrId('_pb_users_auth_')
		users.fields.add(new DateField({ name: 'withdrawn_at' }))
		users.fields.add(new TextField({ name: 'withdrawn_from' }))
		users.fields.add(new TextField({ name: 'withdrawn_by' }))
		users.fields.add(new DateField({ name: 'draft_nudged_at' }))
		app.save(users)
	},
	(app) => {
		const users = app.findCollectionByNameOrId('_pb_users_auth_')
		users.fields.removeByName('withdrawn_at')
		users.fields.removeByName('withdrawn_from')
		users.fields.removeByName('withdrawn_by')
		users.fields.removeByName('draft_nudged_at')
		app.save(users)
	}
)
