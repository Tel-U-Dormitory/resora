/**
 * Remove the device cache that earlier builds kept in IndexedDB (sign-out,
 * expired session, account change). The app no longer writes one.
 */
export function clearPersistedQueries() {
	try {
		indexedDB.deleteDatabase("resora-query-cache");
	} catch {
		/* Storage may be unavailable (private mode, server); nothing was kept. */
	}
}
