/// <reference path="../pb_data/types.d.ts" />

// Teams were readable by anyone signed in, `code` included, and the code is all
// POST /api/teams/join/{code} asks for: any account could list every team and
// walk into one. A team is now visible to its leader, its members and staff,
// and a code only travels the way it is meant to, from a member to a friend.
//
// Founding a team is also limited to verified participants, the same people
// the portal shows the team screen to. `team_members` must start empty: members
// arrive through the join endpoint, which checks each of them, never by being
// written in by somebody else.
//
// `team_members.id ?= …` replaces `team_members ~ …`, which was a LIKE over the
// stored JSON rather than a membership test.
migrate(
	(app) => {
		const teams = app.findCollectionByNameOrId('pbc_1568971955')
		const member = 'leader = @request.auth.id || team_members.id ?= @request.auth.id'
		const staff = '@request.auth.collectionName = "admins"'

		unmarshal(
			{
				listRule: `${member} || ${staff}`,
				viewRule: `${member} || ${staff}`,
				createRule:
					'@request.auth.status = "VERIFIED" && leader = @request.auth.id && team_members:length = 0',
				updateRule: member
			},
			teams
		)

		app.save(teams)
	},
	(app) => {
		const teams = app.findCollectionByNameOrId('pbc_1568971955')

		unmarshal(
			{
				listRule: '@request.auth.id != ""',
				viewRule: '@request.auth.id != ""',
				createRule: '@request.auth.id != "" && leader = @request.auth.id',
				updateRule: 'leader = @request.auth.id || team_members ~ @request.auth.id'
			},
			teams
		)

		app.save(teams)
	}
)
