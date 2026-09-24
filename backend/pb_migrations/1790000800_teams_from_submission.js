/// <reference path="../pb_data/types.d.ts" />

// Teams used to wait for verification, which is backwards for how people
// apply: friends sign up together, and staff deciding one at a time had no way
// to see who came with whom, so a group could be half accepted.
//
// Founding a team now needs a sent application that has not been turned down —
// the same set as `canTeamUp` in extensions/status.go, which the join endpoint
// applies. The rest of the rule is unchanged.
const SENT = ['PENDING', 'ACCEPTED', 'DECLINED', 'VERIFIED']
	.map((status) => `@request.auth.status = "${status}"`)
	.join(' || ')

migrate(
	(app) => {
		const teams = app.findCollectionByNameOrId('pbc_1568971955')
		teams.createRule = `(${SENT}) && leader = @request.auth.id && team_members:length = 0`
		app.save(teams)
	},
	(app) => {
		const teams = app.findCollectionByNameOrId('pbc_1568971955')
		teams.createRule =
			'@request.auth.status = "VERIFIED" && leader = @request.auth.id && team_members:length = 0'
		app.save(teams)
	}
)
