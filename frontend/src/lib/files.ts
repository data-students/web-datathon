/**
 * Opening a file stored on a record.
 *
 * `profiles.cv` is a protected field: PocketBase serves it only with a file
 * token, and a URL without one answers 404 — which is what staff got from
 * "Open CV". The token is short-lived, so it cannot be baked into an `href`
 * when the page renders; it is asked for at the moment of the click.
 *
 * The tab is opened *before* the token is awaited: a browser allows a new
 * window only inside the click that asked for it, and one await is enough to
 * lose that. It starts blank and is pointed at the file once the token lands.
 */

import { pb } from '$lib/utils/pocketbase';

/** What `getURL` needs of a record: which collection, which row. */
interface FileOwner {
	id: string;
	collectionId: string;
	collectionName: string;
}

export async function openFile(record: FileOwner, filename: string): Promise<void> {
	const tab = window.open('', '_blank');
	try {
		const token = await pb.files.getToken();
		const url = pb.files.getURL(record, filename, { token });
		if (tab) {
			tab.opener = null;
			tab.location.href = url;
		} else {
			// Popups blocked: open it here rather than not at all.
			window.location.assign(url);
		}
	} catch (cause) {
		tab?.close();
		throw cause;
	}
}
