/// <reference path="../pb_data/types.d.ts" />

// VR scores (extensions/tickets_vr_scores.go): one row per score staff write,
// never edited. A correction is a new row that names the one it supersedes, so
// the history of who wrote what stays. The final and the closing of the result
// are kept in `ticket_settings` under `vr_scores`.
//
// Additive only. Staff-only: every rule is null and the endpoint writes.
migrate(
	(app) => {
		const users = app.findCollectionByNameOrId('users')
		app.save(
			new Collection({
				type: 'base',
				name: 'vr_scores',
				listRule: null,
				viewRule: null,
				createRule: null,
				updateRule: null,
				deleteRule: null,
				fields: [
					{ name: 'slot', type: 'text', required: true, max: 32 },
					{
						name: 'uid',
						type: 'relation',
						required: true,
						collectionId: users.id,
						cascadeDelete: false,
						maxSelect: 1
					},
					{
						name: 'game',
						type: 'select',
						required: true,
						maxSelect: 1,
						values: ['round', 'tiebreak', 'final']
					},
					{ name: 'attempt', type: 'number', required: true, min: 1, onlyInt: true },
					{ name: 'kills', type: 'number', required: false, min: 0, max: 999, onlyInt: true },
					{ name: 'entered_by', type: 'text', required: true, max: 255 },
					{ name: 'reason', type: 'text', required: false, max: 500 },
					{ name: 'supersedes', type: 'text', required: false, max: 32 },
					{ name: 'created', type: 'autodate', onCreate: true, onUpdate: false }
				],
				indexes: ['CREATE INDEX `idx_vr_scores_slot` ON `vr_scores` (`slot`)']
			})
		)

		// The log names what a change was about; a score is now one of those things.
		const audit = app.findCollectionByNameOrId('ticket_audit')
		audit.fields.getByName('target_type').values = [
			'vr_ticket',
			'vr_slot',
			'vr_score',
			'pitch_slot',
			'pitch_presenter',
			'pitch_jury'
		]
		app.save(audit)
	},
	(app) => {
		app.db().newQuery("DELETE FROM ticket_audit WHERE target_type = 'vr_score'").execute()
		const audit = app.findCollectionByNameOrId('ticket_audit')
		audit.fields.getByName('target_type').values = [
			'vr_ticket',
			'vr_slot',
			'pitch_slot',
			'pitch_presenter',
			'pitch_jury'
		]
		app.save(audit)
		app.delete(app.findCollectionByNameOrId('vr_scores'))
	}
)
