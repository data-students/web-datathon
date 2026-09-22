/// <reference path="../pb_data/types.d.ts" />

// `linkedIn` and `github` restricted the link to a list of domains, and
// PocketBase checks that list against the URL's host *exactly*
// (`slices.Contains(f.OnlyDomains, u.Host)` in core/field_url.go). A host is
// not a domain: `www.linkedin.com` is not `linkedin.com`, so the address
// LinkedIn's own "copy link to profile" hands you was refused — as was every
// country subdomain, `es.linkedin.com` and the rest.
//
// The applicant saw none of that. The field-level complaint travels in the
// response's `data`, while the message on top is the generic "Failed to update
// record.", so a finished form failed to send and named nothing.
//
// The restriction is dropped rather than widened: the list of hosts these two
// sites answer on is not ours to keep up with, and it was never load-bearing —
// it could not tell a real profile from a made-up path on the right host. Both
// stay `url` fields, so an address still has to be one.
migrate(
	(app) => {
		const profiles = app.findCollectionByNameOrId('pbc_268752357')

		for (const name of ['linkedIn', 'github']) {
			profiles.fields.getByName(name).onlyDomains = []
		}

		app.save(profiles)
	},
	(app) => {
		const profiles = app.findCollectionByNameOrId('pbc_268752357')

		profiles.fields.getByName('linkedIn').onlyDomains = ['linkedin.com']
		profiles.fields.getByName('github').onlyDomains = ['github.com', 'gitlab.com']

		app.save(profiles)
	}
)
