/// <reference path="../pb_data/types.d.ts" />

// Tickets: VR turns and the final presentations (docs/DB_CHANGES_PROPUESTOS.md,
// section "Tickets"; approved 2026-10-21).
//
// Additive only: eight new collections, all of them empty when created. No
// existing collection, field, rule or record is read, changed or filled in, and
// `down` removes exactly what `up` creates. `users`, `admins`, `teams` and
// `challenges` are only looked up for their ids, so the new relations can point
// at them.
//
// Every write goes through extensions/tickets*.go, which runs with superuser
// privileges; the rules below are only what a browser may read directly, and no
// browser may write to any of these collections.
migrate(
	(app) => {
		const users = app.findCollectionByNameOrId('users')
		const admins = app.findCollectionByNameOrId('admins')
		const teams = app.findCollectionByNameOrId('teams')
		const challenges = app.findCollectionByNameOrId('challenges')

		const created = () => ({ name: 'created', type: 'autodate', onCreate: true, onUpdate: false })
		const updated = () => ({ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true })
		const manual = () => ({
			name: 'manual',
			type: 'select',
			maxSelect: 1,
			values: ['auto', 'on', 'off']
		})
		const relation = (name, collection, { required = false, cascadeDelete = false, maxSelect = 1 } = {}) => ({
			name,
			type: 'relation',
			required,
			collectionId: collection.id,
			cascadeDelete,
			maxSelect
		})
		const signedIn = '@request.auth.id != ""'
		const staff = '@request.auth.collectionName = "admins"'
		// Signed in first: signed out, @request.auth.id is "", which would match a
		// row whose owner were empty.
		const signedInAnd = (rule) => `${signedIn} && (${rule})`

		// Runtime state staff change on the day: whether the VR queue is open,
		// whether the presentation order is out. One row per key.
		app.save(
			new Collection({
				type: 'base',
				name: 'ticket_settings',
				listRule: signedIn,
				viewRule: signedIn,
				createRule: null,
				updateRule: null,
				deleteRule: null,
				fields: [
					{ name: 'key', type: 'text', required: true, min: 1, max: 32, pattern: '^[a-z_]+$' },
					{ name: 'value', type: 'json', maxSize: 65536 },
					created(),
					updated()
				],
				indexes: ['CREATE UNIQUE INDEX `idx_ticket_settings_key` ON `ticket_settings` (`key`)']
			})
		)

		// The VR's slots. No personal data, so any signed-in account may read them.
		const vrSlots = new Collection({
			type: 'base',
			name: 'vr_slots',
			listRule: signedIn,
			viewRule: signedIn,
			createRule: null,
			updateRule: null,
			deleteRule: null,
			fields: [
				{ name: 'starts_at', type: 'date', required: true },
				{ name: 'ends_at', type: 'date', required: true },
				{ name: 'capacity', type: 'number', required: true, min: 1, max: 16, onlyInt: true },
				manual(),
				created(),
				updated()
			],
			indexes: ['CREATE UNIQUE INDEX `idx_vr_slots_starts_at` ON `vr_slots` (`starts_at`)']
		})
		app.save(vrSlots)

		// One VR turn per person, ever. The seat is 1..16 by schema, and an active
		// (slot, seat) pair is unique, so a slot can never hold a 17th person or the
		// same seat twice, whatever the code above it does. The unique uid is total
		// — a cancelled or missed turn still counts — as decided.
		app.save(
			new Collection({
				type: 'base',
				name: 'vr_tickets',
				listRule: signedInAnd(`uid = @request.auth.id || ${staff}`),
				viewRule: signedInAnd(`uid = @request.auth.id || ${staff}`),
				createRule: null,
				updateRule: null,
				deleteRule: null,
				fields: [
					relation('uid', users, { required: true, cascadeDelete: true }),
					relation('slot', vrSlots, { required: true }),
					{ name: 'seat', type: 'number', required: true, min: 1, max: 16, onlyInt: true },
					{
						name: 'status',
						type: 'select',
						required: true,
						maxSelect: 1,
						values: ['booked', 'checked_in', 'cancelled', 'no_show']
					},
					manual(),
					{ name: 'checked_in_at', type: 'date' },
					relation('checked_in_by', admins),
					created(),
					updated()
				],
				indexes: [
					// Booked and checked in, written without parentheses: PocketBase's
					// index parser reads the column list up to the last ")" it finds.
					"CREATE UNIQUE INDEX `idx_vr_tickets_seat` ON `vr_tickets` (`slot`, `seat`) WHERE `status` != 'cancelled' AND `status` != 'no_show'",
					'CREATE UNIQUE INDEX `idx_vr_tickets_uid` ON `vr_tickets` (`uid`)',
					'CREATE INDEX `idx_vr_tickets_slot_status` ON `vr_tickets` (`slot`, `status`)'
				]
			})
		)

		// Juries: their name and room are shown to the teams; each challenge
		// belongs to one jury, which the endpoint checks.
		app.save(
			new Collection({
				type: 'base',
				name: 'pitch_juries',
				listRule: signedIn,
				viewRule: signedIn,
				createRule: null,
				updateRule: null,
				deleteRule: null,
				fields: [
					{ name: 'number', type: 'number', required: true, min: 1, onlyInt: true },
					{ name: 'label', type: 'text', max: 64 },
					{ name: 'room', type: 'text', max: 64 },
					relation('challenges', challenges, { maxSelect: 99 }),
					created(),
					updated()
				],
				indexes: ['CREATE UNIQUE INDEX `idx_pitch_juries_number` ON `pitch_juries` (`number`)']
			})
		)

		// Who in each team shows the QR, as the team chose. Apart from the
		// schedule so it can be chosen before there is one.
		const member = 'team.leader = @request.auth.id || team.team_members ~ @request.auth.id'
		app.save(
			new Collection({
				type: 'base',
				name: 'pitch_presenters',
				listRule: signedInAnd(`${member} || ${staff}`),
				viewRule: signedInAnd(`${member} || ${staff}`),
				createRule: null,
				updateRule: null,
				deleteRule: null,
				fields: [
					relation('team', teams, { required: true, cascadeDelete: true }),
					relation('presenter', users, { required: true, cascadeDelete: true }),
					relation('chosen_by', users),
					created(),
					updated()
				],
				indexes: ['CREATE UNIQUE INDEX `idx_pitch_presenters_team` ON `pitch_presenters` (`team`)']
			})
		)

		// The presentation order. Staff only: teams read their own turn through
		// the endpoint, which gives numbers and never another team's name.
		app.save(
			new Collection({
				type: 'base',
				name: 'pitch_slots',
				listRule: staff,
				viewRule: staff,
				createRule: null,
				updateRule: null,
				deleteRule: null,
				fields: [
					relation('team', teams, { required: true, cascadeDelete: true }),
					{ name: 'jury', type: 'number', required: true, min: 1, onlyInt: true },
					// Not bounded below: reordering passes through negative values so
					// the unique (jury, position) index never sees two rows collide.
					{ name: 'position', type: 'number', required: true, onlyInt: true },
					{ name: 'scheduled_at', type: 'date', required: true },
					relation('presenter', users),
					{
						name: 'status',
						type: 'select',
						required: true,
						maxSelect: 1,
						values: ['pending', 'done', 'skipped']
					},
					manual(),
					{ name: 'started_at', type: 'date' },
					relation('done_by', admins),
					created(),
					updated()
				],
				indexes: [
					'CREATE UNIQUE INDEX `idx_pitch_slots_team` ON `pitch_slots` (`team`)',
					'CREATE UNIQUE INDEX `idx_pitch_slots_place` ON `pitch_slots` (`jury`, `position`)',
					'CREATE INDEX `idx_pitch_slots_queue` ON `pitch_slots` (`jury`, `status`, `position`)'
				]
			})
		)

		// Every manual change: who, when, what and why. Written in the same
		// transaction as the change; nobody may edit or delete a row.
		app.save(
			new Collection({
				type: 'base',
				name: 'ticket_audit',
				listRule: staff,
				viewRule: staff,
				createRule: null,
				updateRule: null,
				deleteRule: null,
				fields: [
					relation('actor', admins),
					relation('actor_user', users),
					{ name: 'action', type: 'text', required: true, max: 64 },
					{
						name: 'target_type',
						type: 'select',
						required: true,
						maxSelect: 1,
						values: ['vr_ticket', 'vr_slot', 'pitch_slot', 'pitch_presenter', 'pitch_jury']
					},
					{ name: 'target_id', type: 'text', max: 64 },
					{ name: 'target_label', type: 'text', max: 200 },
					{ name: 'reason', type: 'text', required: true, max: 500 },
					{ name: 'before', type: 'json', maxSize: 65536 },
					{ name: 'after', type: 'json', maxSize: 65536 },
					created()
				],
				indexes: [
					'CREATE INDEX `idx_ticket_audit_target` ON `ticket_audit` (`target_type`, `target_id`)'
				]
			})
		)

		// Messages already sent (phase T8, switched off on its own), so none goes
		// out twice. `who` is the team or the person it went to. Empty, and
		// nothing writes to it until notifications exist and are switched on.
		app.save(
			new Collection({
				type: 'base',
				name: 'ticket_notifications',
				listRule: null,
				viewRule: null,
				createRule: null,
				updateRule: null,
				deleteRule: null,
				fields: [
					{ name: 'who', type: 'text', required: true, max: 64 },
					{
						name: 'kind',
						type: 'select',
						required: true,
						maxSelect: 1,
						values: ['published', 'ahead1', 'vr_shift']
					},
					{ name: 'ref', type: 'text', max: 64 },
					{ name: 'channel', type: 'select', required: true, maxSelect: 1, values: ['email'] },
					{
						name: 'status',
						type: 'select',
						required: true,
						maxSelect: 1,
						values: ['pending', 'sent', 'failed']
					},
					{ name: 'attempts', type: 'number', min: 0, onlyInt: true },
					created(),
					updated()
				],
				indexes: [
					'CREATE UNIQUE INDEX `idx_ticket_notifications_once` ON `ticket_notifications` (`kind`, `ref`, `channel`, `who`)'
				]
			})
		)
	},
	(app) => {
		// Children before parents: vr_tickets points at vr_slots.
		for (const name of [
			'ticket_notifications',
			'ticket_audit',
			'pitch_slots',
			'pitch_presenters',
			'pitch_juries',
			'vr_tickets',
			'vr_slots',
			'ticket_settings'
		]) {
			app.delete(app.findCollectionByNameOrId(name))
		}
	}
)
