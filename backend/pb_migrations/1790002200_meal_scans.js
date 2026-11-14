/// <reference path="../pb_data/types.d.ts" />

// Meals (extensions/meals.go): one QR scan per person per meal, so nobody
// goes through twice. Additive only: one new collection, nothing existing
// touched. `recorder` is a plain text id, not a relation — the admins-only
// relation on `attendance`/`mission_scans` is exactly what broke those for
// volunteers earlier today (1790002100_recorder_any_staff.js); this starts
// right.
migrate(
	(app) => {
		const users = app.findCollectionByNameOrId('users')
		const signedInAnd = (rule) => `@request.auth.id != "" && (${rule})`

		app.save(
			new Collection({
				type: 'base',
				name: 'meal_scans',
				listRule: signedInAnd('uid = @request.auth.id || @request.auth.collectionName = "admins"'),
				viewRule: signedInAnd('uid = @request.auth.id || @request.auth.collectionName = "admins"'),
				createRule: null,
				updateRule: null,
				deleteRule: null,
				fields: [
					{
						name: 'uid',
						type: 'relation',
						required: true,
						collectionId: users.id,
						cascadeDelete: true,
						maxSelect: 1
					},
					{
						name: 'meal',
						type: 'text',
						required: true,
						min: 1,
						max: 32,
						pattern: '^[a-z0-9_]*$'
					},
					{ name: 'recorder', type: 'text', required: true, min: 1, max: 20 },
					{ name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
					{ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }
				],
				indexes: ['CREATE UNIQUE INDEX `idx_meal_scans_uid_meal` ON `meal_scans` (`uid`, `meal`)']
			})
		)
	},
	(app) => {
		app.delete(app.findCollectionByNameOrId('meal_scans'))
	}
)
