/// <reference path="../pb_data/types.d.ts" />

// A decision used to park on a single vote for, whatever was cast against it.
// It now parks only when every vote agrees (`poolFor` in extensions/status.go),
// and a split stays PENDING so no batch can send it.
//
// The votes already cast are not touched; the statuses they produced under the
// old rule are. Any unsent application with votes on both sides goes back to
// PENDING, which is what `poolFor` would now say about it. Sent decisions are
// final and are left alone.
//
// Going down restores the old rule's answer, under which a split was always
// ACCEPTED.
const isSplit = (app, user) => {
	const votes = app.findRecordsByFilter('review_votes', 'applicant = {:id}', '', 0, 0, { id: user.id })
	const sides = new Set(votes.map((vote) => vote.getString('vote')))
	return sides.has('FOR') && sides.has('AGAINST')
}

const usersIn = (app, filter) => app.findRecordsByFilter('users', filter, '', 0, 0)

migrate(
	(app) => {
		for (const user of usersIn(app, 'status = "ACCEPTED" || status = "DECLINED"')) {
			if (!isSplit(app, user)) continue
			user.set('status', 'PENDING')
			app.save(user)
		}
	},
	(app) => {
		for (const user of usersIn(app, 'status = "PENDING"')) {
			if (!isSplit(app, user)) continue
			user.set('status', 'ACCEPTED')
			app.save(user)
		}
	}
)
