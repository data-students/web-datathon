/// <reference path="../pb_data/types.d.ts" />

// `photo` accepted any file of any size and declared no thumbnails, so the
// `thumb=160x160` the portal asks for was never generated and every avatar
// downloaded the original upload. It now takes the two types the form offers,
// has an explicit size cap, and declares the one thumbnail the portal uses.
//
// It stays unprotected on purpose: the team roster shows teammates each
// other's photo, and a protected file needs a token only its owner and staff
// can get. The stored filename carries a random suffix, so the URL is not
// guessable by anyone who has not been shown it.
migrate(
	(app) => {
		const profiles = app.findCollectionByNameOrId('pbc_268752357')
		const photo = profiles.fields.getByName('photo')

		photo.mimeTypes = ['image/jpeg', 'image/png']
		photo.maxSize = 5 * 1024 * 1024
		photo.thumbs = ['160x160']

		app.save(profiles)
	},
	(app) => {
		const profiles = app.findCollectionByNameOrId('pbc_268752357')
		const photo = profiles.fields.getByName('photo')

		photo.mimeTypes = []
		photo.maxSize = 0
		photo.thumbs = []

		app.save(profiles)
	}
)
