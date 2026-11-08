/// <reference path="../pb_data/types.d.ts" />

// Data Missions (extensions/missions.go).
//
// Additive only: three new collections. No existing collection, field, rule or
// record is read, changed or filled in, and `down` removes exactly what `up`
// creates. `users` and `admins` are only looked up for their ids, so the new
// relations can point at them.
//
// Every write that matters goes through extensions/missions.go, which runs
// with superuser privileges and bypasses these rules; the rules below are what
// a browser may do directly.
migrate(
	(app) => {
		const users = app.findCollectionByNameOrId('users')
		const admins = app.findCollectionByNameOrId('admins')

		// A rule that compares a row's owner with the caller, for signed-in callers only.
		const signedInAnd = (rule) => `@request.auth.id != "" && (${rule})`
		const created = () => ({ name: 'created', type: 'autodate', onCreate: true, onUpdate: false })
		const updated = () => ({ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true })
		const missionId = (required) => ({
			name: 'mission',
			type: 'text',
			required,
			min: required ? 1 : 0,
			max: 32,
			pattern: '^[a-z0-9]*$'
		})

		// What each participant has done, and which prizes they have collected.
		// One row per (participant, mission); the unique index is what stops two
		// scanners recording the same visit twice. A prize is `claimed_at` set on
		// that same row; the whole-route prize is a row of its own, `special`.
		app.save(
			new Collection({
				type: 'base',
				name: 'mission_scans',
				// Signed in first: signed out, @request.auth.id is "", which would
				// match a row whose uid were empty.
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
					missionId(true),
					{
						name: 'recorder',
						type: 'relation',
						required: true,
						collectionId: admins.id,
						cascadeDelete: false,
						maxSelect: 1
					},
					{ name: 'claimed_at', type: 'date' },
					created(),
					updated()
				],
				indexes: [
					'CREATE UNIQUE INDEX `idx_mission_scans_uid_mission` ON `mission_scans` (`uid`, `mission`)'
				]
			})
		)

		// Staff's changes to the programme. No row means the time in the code.
		app.save(
			new Collection({
				type: 'base',
				name: 'mission_settings',
				listRule: '@request.auth.id != ""',
				viewRule: '@request.auth.id != ""',
				createRule: '@request.auth.collectionName = "admins"',
				updateRule: '@request.auth.collectionName = "admins"',
				deleteRule: '@request.auth.collectionName = "admins"',
				fields: [
					missionId(true),
					{ name: 'scheduled_at', type: 'date' },
					{
						name: 'active_override',
						type: 'select',
						maxSelect: 1,
						values: ['auto', 'active', 'inactive']
					},
					created(),
					updated()
				],
				indexes: [
					'CREATE UNIQUE INDEX `idx_mission_settings_mission` ON `mission_settings` (`mission`)'
				]
			})
		)

		// Missions already announced on Discord, so none is posted twice.
		app.save(
			new Collection({
				type: 'base',
				name: 'mission_notifications',
				listRule: null,
				viewRule: null,
				createRule: null,
				updateRule: null,
				deleteRule: null,
				fields: [missionId(true), created()],
				indexes: [
					'CREATE UNIQUE INDEX `idx_mission_notifications_once` ON `mission_notifications` (`mission`)'
				]
			})
		)
	},
	(app) => {
		for (const name of [
			'mission_notifications',
			'mission_settings',
			'mission_scans'
		]) {
			app.delete(app.findCollectionByNameOrId(name))
		}
	}
)
