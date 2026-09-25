/// <reference path="../pb_data/types.d.ts" />

// Founding a team is part of applying: the registration form has a team step,
// because friends apply together and staff can only take a group together if
// the group exists while they decide. So the rule is who may *not* found one —
// a participant who has been turned down — and nothing waits on a status.
//
// This is `canTeamUp` in extensions/status.go, which the join endpoint applies.
// 1790000800 had opened teams at submission; this settles where they belong.
migrate(
	(app) => {
		const teams = app.findCollectionByNameOrId('pbc_1568971955')
		teams.createRule =
			'@request.auth.status != "REJECTED" && leader = @request.auth.id && team_members:length = 0'
		app.save(teams)
	},
	(app) => {
		const teams = app.findCollectionByNameOrId('pbc_1568971955')
		const sent = ['PENDING', 'ACCEPTED', 'DECLINED', 'VERIFIED']
			.map((status) => `@request.auth.status = "${status}"`)
			.join(' || ')
		teams.createRule = `(${sent}) && leader = @request.auth.id && team_members:length = 0`
		app.save(teams)
	}
)
