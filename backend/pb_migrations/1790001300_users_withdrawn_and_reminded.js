/// <reference path="../pb_data/types.d.ts" />

// WITHDRAWN: somebody who gave up their place from the portal
// (extensions/withdraw.go). Like a refusal, it closes founding a team — the
// rule below is `canTeamUp` in extensions/status.go. `reminded_at`: when the pre-event reminder reached
// them (extensions/reminder.go), so pressing send again finishes the list
// instead of mailing everybody twice.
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
			'REJECTED',
			'WITHDRAWN'
		]
		users.fields.add(new DateField({ name: 'reminded_at' }))
		app.save(users)

		const teams = app.findCollectionByNameOrId('pbc_1568971955')
		teams.createRule =
			'@request.auth.status != "REJECTED" && @request.auth.status != "WITHDRAWN" && leader = @request.auth.id && team_members:length = 0'
		app.save(teams)
	},
	(app) => {
		const teams = app.findCollectionByNameOrId('pbc_1568971955')
		teams.createRule =
			'@request.auth.status != "REJECTED" && leader = @request.auth.id && team_members:length = 0'
		app.save(teams)

		// A withdrawal has no older status to fall back to that would be true;
		// REJECTED at least keeps them out of the event.
		app.db().newQuery("UPDATE users SET status = 'REJECTED' WHERE status = 'WITHDRAWN'").execute()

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
		users.fields.removeByName('reminded_at')
		app.save(users)
	}
)
