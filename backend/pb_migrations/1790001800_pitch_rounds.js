/// <reference path="../pb_data/types.d.ts" />

// Sunday's side challenge rounds (docs/DB_CHANGES_PROPUESTOS.md, "Cambios día
// D V2"; approved 2026-10-23). Until now the ticket's answers and the second
// turns lived in ticket_settings rows, which anybody signed in can read; these
// are staff-only.
//
// Additive only: three optional fields on pitch_registrations (a collection of
// this branch, empty everywhere) and one new, empty collection. No other
// collection, field, rule or record is read, changed or filled in, and `down`
// removes exactly what `up` adds. `teams`, `users` and `admins` are only looked
// up for their ids, so the new relations can point at them.
//
// Every write goes through extensions/tickets*.go; no browser may write here,
// and only staff may read it.
migrate(
	(app) => {
		const users = app.findCollectionByNameOrId('users')
		const admins = app.findCollectionByNameOrId('admins')
		const teams = app.findCollectionByNameOrId('teams')
		const staff = '@request.auth.collectionName = "admins"'

		// The ticket's answers, on the team's own row. Optional: a ticket from
		// before the side rounds were switched on has none.
		const registrations = app.findCollectionByNameOrId('pitch_registrations')
		registrations.fields.add(
			new TextField({ name: 'side_challenge', max: 32, pattern: '^[a-z0-9_-]*$' })
		)
		registrations.fields.add(new BoolField({ name: 'sponsor_jury' }))
		// Which member changed the answers last, as the card shows it.
		registrations.fields.add(
			new RelationField({
				name: 'updated_by',
				collectionId: users.id,
				cascadeDelete: false,
				maxSelect: 1
			})
		)
		app.save(registrations)

		// Second turns: "side", presenting again in its side challenge's round
		// (juries 4 and 5); "promoted", moved up by the AED jury to the end of a
		// challenge's queue. A jury's queue is its pitch_slots and then these.
		app.save(
			new Collection({
				type: 'base',
				name: 'pitch_extra_slots',
				listRule: staff,
				viewRule: staff,
				createRule: null,
				updateRule: null,
				deleteRule: null,
				fields: [
					{
						name: 'kind',
						type: 'select',
						required: true,
						maxSelect: 1,
						values: ['side', 'promoted']
					},
					{ name: 'jury', type: 'number', required: true, min: 1, onlyInt: true },
					{
						name: 'team',
						type: 'relation',
						required: true,
						collectionId: teams.id,
						cascadeDelete: true,
						maxSelect: 1
					},
					// Not bounded below, as in pitch_slots: reordering passes through
					// negative values so the unique (jury, position) index never sees
					// two rows collide.
					{ name: 'position', type: 'number', required: true, onlyInt: true },
					{ name: 'scheduled_at', type: 'date', required: true },
					{
						name: 'status',
						type: 'select',
						required: true,
						maxSelect: 1,
						values: ['pending', 'done', 'skipped']
					},
					{ name: 'manual', type: 'select', maxSelect: 1, values: ['auto', 'on', 'off'] },
					{ name: 'started_at', type: 'date' },
					// Confirmed by a member's scan, as pitch_slots.done_by.
					{
						name: 'done_by',
						type: 'relation',
						collectionId: admins.id,
						cascadeDelete: false,
						maxSelect: 1
					},
					// Why staff added it, or forced it past a clash.
					{ name: 'reason', type: 'text', max: 500 },
					{ name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
					{ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }
				],
				indexes: [
					'CREATE UNIQUE INDEX `idx_pitch_extra_slots_team` ON `pitch_extra_slots` (`jury`, `team`)',
					'CREATE UNIQUE INDEX `idx_pitch_extra_slots_place` ON `pitch_extra_slots` (`jury`, `position`)',
					'CREATE INDEX `idx_pitch_extra_slots_queue` ON `pitch_extra_slots` (`jury`, `status`, `position`)'
				]
			})
		)
	},
	(app) => {
		app.delete(app.findCollectionByNameOrId('pitch_extra_slots'))

		const registrations = app.findCollectionByNameOrId('pitch_registrations')
		for (const name of ['updated_by', 'sponsor_jury', 'side_challenge']) {
			registrations.fields.removeByName(name)
		}
		app.save(registrations)
	}
)
