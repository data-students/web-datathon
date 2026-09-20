/// <reference path="../pb_data/types.d.ts" />

// `participation` offered a third mode, RANDOM, meaning "queue me for a
// placement" beside SOLO. The organisers do not run an assignment: somebody
// without a team enters on their own and is paired up on the day, which is
// exactly what SOLO already says. Two options described the same person and one
// of them promised a process that does not exist.
//
// Any profile still holding RANDOM is moved to SOLO before the option is
// withdrawn, so no row is left with a value its own field no longer allows.
migrate(
	(app) => {
		app.db()
			.newQuery("UPDATE profiles SET participation = 'SOLO' WHERE participation = 'RANDOM'")
			.execute()

		const profiles = app.findCollectionByNameOrId('pbc_268752357')
		profiles.fields.getByName('participation').values = ['TEAM', 'SOLO']
		app.save(profiles)
	},
	(app) => {
		const profiles = app.findCollectionByNameOrId('pbc_268752357')
		profiles.fields.getByName('participation').values = ['TEAM', 'SOLO', 'RANDOM']
		app.save(profiles)
	}
)
