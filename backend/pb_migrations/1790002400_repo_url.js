/// <reference path="../pb_data/types.d.ts" />

// The team's public repo, asked for on the ticket alongside the challenge and
// side-challenge answers, under "Submissions". Optional field on
// pitch_registrations, same as evaluation_team_name: additive only, nothing
// existing touched.
migrate(
	(app) => {
		const registrations = app.findCollectionByNameOrId('pitch_registrations')
		registrations.fields.add(
			new TextField({ name: 'repo_url', max: 300 })
		)
		app.save(registrations)
	},
	(app) => {
		const registrations = app.findCollectionByNameOrId('pitch_registrations')
		registrations.fields.removeById(registrations.fields.getByName('repo_url').id)
		app.save(registrations)
	}
)
