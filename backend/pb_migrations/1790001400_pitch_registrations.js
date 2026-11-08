/// <reference path="../pb_data/types.d.ts" />

// Signing up to present (docs/DB_CHANGES_PROPUESTOS.md, "Cambios día D";
// approved 2026-10-23): on Sunday until 12:00, a team says it will present.
// Teams that do not sign up are left out of the draw.
//
// Additive only: one new collection, empty when created. No existing
// collection, field, rule or record is read, changed or filled in, and `down`
// removes exactly what `up` creates. `teams`, `challenges` and `users` are only
// looked up for their ids, so the new relations can point at them.
//
// Every write goes through extensions/tickets_registration.go; no browser may
// write here, and only staff may read it.
migrate(
	(app) => {
		const users = app.findCollectionByNameOrId('users')
		const teams = app.findCollectionByNameOrId('teams')
		const challenges = app.findCollectionByNameOrId('challenges')
		const staff = '@request.auth.collectionName = "admins"'
		const relation = (name, collection) => ({
			name,
			type: 'relation',
			required: true,
			collectionId: collection.id,
			cascadeDelete: false,
			maxSelect: 1
		})

		// One row per team that signed up. Withdrawing deletes the row; the
		// unique index keeps two members signing up at once to one row.
		app.save(
			new Collection({
				type: 'base',
				name: 'pitch_registrations',
				listRule: staff,
				viewRule: staff,
				createRule: null,
				updateRule: null,
				deleteRule: null,
				fields: [
					relation('team', teams),
					// The team's challenge when it signed up, for the record. The draw
					// uses the team's challenge as it is then.
					relation('challenge', challenges),
					relation('registered_by', users),
					{ name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
					{ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }
				],
				indexes: [
					'CREATE UNIQUE INDEX `idx_pitch_registrations_team` ON `pitch_registrations` (`team`)'
				]
			})
		)
	},
	(app) => {
		app.delete(app.findCollectionByNameOrId('pitch_registrations'))
	}
)
