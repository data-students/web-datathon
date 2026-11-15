/// <reference path="../pb_data/types.d.ts" />

// Which repo/team name to grade for a team on the UPC Sostenible challenge:
// several people created many GitHub team names for the same submission, so
// staff asked the team itself to say which one is the real one, on the
// ticket to present. One optional field on pitch_registrations, same as
// side_challenge: additive only, nothing existing touched.
migrate(
	(app) => {
		const registrations = app.findCollectionByNameOrId('pitch_registrations')
		registrations.fields.add(
			new TextField({ name: 'evaluation_team_name', max: 120 })
		)
		app.save(registrations)
	},
	(app) => {
		const registrations = app.findCollectionByNameOrId('pitch_registrations')
		registrations.fields.removeById(registrations.fields.getByName('evaluation_team_name').id)
		app.save(registrations)
	}
)
