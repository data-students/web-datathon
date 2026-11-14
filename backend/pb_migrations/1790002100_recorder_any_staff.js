/// <reference path="../pb_data/types.d.ts" />

// `attendance.recorder` and `mission_scans.recorder` were a relation scoped
// to `admins` — fine until volunteers (2026-11-14) started scanning too.
// PocketBase validates a relation's value against that one collection, so
// every scan a volunteer actually completed (not just reached the endpoint
// for) failed to save with "validation_missing_rel_records": the id was a
// `volunteers` one, which `admins` has never heard of. `recorder` is read
// nowhere in the app (grep confirms it, both frontend and backend) — it is
// an audit trail, not something anything joins against — so a plain text id
// says the same thing without caring which collection it came from.
migrate(
	(app) => {
		const attendance = app.findCollectionByNameOrId('attendance')
		attendance.fields.removeById(attendance.fields.getByName('recorder').id)
		attendance.fields.add(new Field({ name: 'recorder', type: 'text', required: true, min: 1, max: 20 }))
		app.save(attendance)

		const missionScans = app.findCollectionByNameOrId('mission_scans')
		missionScans.fields.removeById(missionScans.fields.getByName('recorder').id)
		missionScans.fields.add(
			new Field({ name: 'recorder', type: 'text', required: true, min: 1, max: 20 })
		)
		app.save(missionScans)
	},
	(app) => {
		const admins = app.findCollectionByNameOrId('admins')

		const attendance = app.findCollectionByNameOrId('attendance')
		attendance.fields.removeById(attendance.fields.getByName('recorder').id)
		attendance.fields.add(
			new Field({
				name: 'recorder',
				type: 'relation',
				required: true,
				collectionId: admins.id,
				cascadeDelete: false,
				maxSelect: 1
			})
		)
		app.save(attendance)

		const missionScans = app.findCollectionByNameOrId('mission_scans')
		missionScans.fields.removeById(missionScans.fields.getByName('recorder').id)
		missionScans.fields.add(
			new Field({
				name: 'recorder',
				type: 'relation',
				required: true,
				collectionId: admins.id,
				cascadeDelete: false,
				maxSelect: 1
			})
		)
		app.save(missionScans)
	}
)
