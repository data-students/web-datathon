/// <reference path="../pb_data/types.d.ts" />

// `study_year` offered five, which is one short of the degrees that actually
// exist here: a double degree at the UPC runs six years, and so does a medical
// one. Somebody in their sixth year had no true answer to give.
//
// The option is appended rather than the list rewritten, so every stored value
// keeps its meaning and no existing profile is invalidated.
migrate(
	(app) => {
		const profiles = app.findCollectionByNameOrId('pbc_268752357')
		const studyYear = profiles.fields.getByName('study_year')

		studyYear.values = ['1', '2', '3', '4', '5', '6']

		app.save(profiles)
	},
	(app) => {
		const profiles = app.findCollectionByNameOrId('pbc_268752357')
		const studyYear = profiles.fields.getByName('study_year')

		studyYear.values = ['1', '2', '3', '4', '5']

		app.save(profiles)
	}
)
