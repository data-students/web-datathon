/// <reference path="../pb_data/types.d.ts" />

// Two things the review panel could not answer: *when* somebody sent their
// application, and what each member of staff thought of it.
//
// `users.submitted_at` is stamped by POST /api/applications/submit and nowhere
// else. The panel used to show `updated` as the submission date, which moves on
// every edit of the account. Applications already sent are backfilled from the
// privacy acceptance, which is stamped by the server on the form's last step —
// the closest record of that moment there is — and from `updated` where even
// that is missing.
//
// `review_votes` holds one vote per reviewer per applicant (the unique index).
// Votes are written only by POST /api/applications/{id}/vote, which also
// derives the applicant's pool from them, so writes are closed here: a vote
// that could be saved without moving the pool would leave the two disagreeing.
migrate(
	(app) => {
		const users = app.findCollectionByNameOrId('_pb_users_auth_')
		users.fields.add(new DateField({ name: 'submitted_at' }))
		app.save(users)

		app.db()
			.newQuery(
				`UPDATE users SET submitted_at = COALESCE(
					NULLIF((SELECT privacy_accepted_at FROM profiles WHERE profiles.uid = users.id), ''),
					users.updated
				)
				WHERE status IN ('PENDING', 'ACCEPTED', 'DECLINED', 'VERIFIED', 'REJECTED')`
			)
			.execute()

		const staff = app.findCollectionByNameOrId('admins')
		const votes = new Collection({
			type: 'base',
			name: 'review_votes',
			listRule: '@request.auth.collectionName = "admins"',
			viewRule: '@request.auth.collectionName = "admins"',
			createRule: null,
			updateRule: null,
			deleteRule: null,
			fields: [
				{
					type: 'relation',
					name: 'applicant',
					collectionId: users.id,
					cascadeDelete: true,
					maxSelect: 1,
					required: true
				},
				{
					type: 'relation',
					name: 'reviewer',
					collectionId: staff.id,
					cascadeDelete: true,
					maxSelect: 1,
					required: true
				},
				{
					type: 'select',
					name: 'vote',
					values: ['FOR', 'AGAINST'],
					maxSelect: 1,
					required: true
				},
				{ type: 'autodate', name: 'created', onCreate: true, onUpdate: false },
				{ type: 'autodate', name: 'updated', onCreate: true, onUpdate: true }
			],
			indexes: [
				'CREATE UNIQUE INDEX `idx_review_votes_pair` ON `review_votes` (`applicant`, `reviewer`)'
			]
		})
		app.save(votes)
	},
	(app) => {
		app.delete(app.findCollectionByNameOrId('review_votes'))

		const users = app.findCollectionByNameOrId('_pb_users_auth_')
		users.fields.removeByName('submitted_at')
		app.save(users)
	}
)
