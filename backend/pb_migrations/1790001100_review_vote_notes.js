/// <reference path="../pb_data/types.d.ts" />

// Why a reviewer voted the way they did, kept on the vote itself.
//
// A note belongs to one reviewer's vote, so it lives on that row: it is
// written by the same endpoint, in the same transaction, and it goes when the
// vote is taken back. Staff read each other's notes (the collection's list
// rule is already staff-only); applicants never see them.
migrate(
	(app) => {
		const votes = app.findCollectionByNameOrId('review_votes')
		votes.fields.add(new TextField({ name: 'note', max: 500 }))
		app.save(votes)
	},
	(app) => {
		const votes = app.findCollectionByNameOrId('review_votes')
		votes.fields.removeByName('note')
		app.save(votes)
	}
)
