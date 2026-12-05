import {
	type DehydratedState,
	dehydrate,
	hydrate,
	type Query,
	type QueryClient,
} from "@tanstack/react-query";

// Device cache: after a reload or a new tab, pages render the last data at once
// and refresh it in the background (stale-while-revalidate). Only the signed-in
// user's own data and shared reference data are kept on the device; anything
// about other people stays in memory and is gone when the tab closes.
export const PERSISTED_PATHS: ReadonlySet<string> = new Set([
	"activity.getParticipantRegistrationState",
	"aspiration.submissionContext",
	"attendance.list",
	"attendance.ownDashboardSummary",
	"attendance.ownHistory",
	"attendance.pointsPeriods",
	"broadcast.detail",
	"broadcast.latest",
	"broadcast.list",
	"committee.ownMemberships",
	"dt.myPortal",
	"identity.profile",
	"penilaian.forms.myOpenForms",
	"penilaian.listPeriods",
	"penilaian.myCapabilities",
	"penilaian.ownRecap",
	"violations.activeBuildings",
]);

export const PERSIST_MAX_AGE_MS = 12 * 60 * 60 * 1000;
// A new build may change response shapes: its first load starts empty.
const BUILD_ID = process.env.RESORA_BUILD_ID ?? "dev";
const DB_NAME = "resora-query-cache";
const STORE = "snapshots";
const RECORD = "current";

export type QuerySnapshot = {
	userId: string;
	buildId: string;
	savedAt: number;
	state: DehydratedState;
};

/** The tRPC procedure path of a query key, e.g. `broadcast.list`. */
export function queryPath(key: readonly unknown[]): string | null {
	const [first, second] = key;
	if (!Array.isArray(first)) return null;
	const personal =
		typeof first[0] === "string" && first[0].startsWith("personal:");
	const path = personal ? second : first;
	return Array.isArray(path) &&
		path.length > 0 &&
		path.every((part) => typeof part === "string")
		? path.join(".")
		: null;
}

export function shouldPersistQuery(query: Query) {
	if (query.state.status !== "success") return false;
	const path = queryPath(query.queryKey);
	return path !== null && PERSISTED_PATHS.has(path);
}

/** A snapshot is used only by the same account, build and within its age. */
export function isUsableSnapshot(
	snapshot: QuerySnapshot | undefined,
	userId: string,
	now: number,
	buildId = BUILD_ID,
): snapshot is QuerySnapshot {
	return (
		snapshot?.userId === userId &&
		snapshot.buildId === buildId &&
		now - snapshot.savedAt >= 0 &&
		now - snapshot.savedAt < PERSIST_MAX_AGE_MS
	);
}

function openDb(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const request = indexedDB.open(DB_NAME, 1);
		request.onupgradeneeded = () => request.result.createObjectStore(STORE);
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
}

async function withStore<T>(
	mode: IDBTransactionMode,
	run: (store: IDBObjectStore) => IDBRequest,
): Promise<T> {
	const db = await openDb();
	try {
		return await new Promise<T>((resolve, reject) => {
			const tx = db.transaction(STORE, mode);
			const request = run(tx.objectStore(STORE));
			tx.oncomplete = () => resolve(request.result as T);
			tx.onerror = () => reject(tx.error);
			tx.onabort = () => reject(tx.error);
		});
	} finally {
		db.close();
	}
}

// Bumped on every clear: a save that started before it must not write back.
let generation = 0;

/** Remove the device cache (sign-out, expired session, account change). */
export async function clearPersistedQueries() {
	generation += 1;
	if (typeof indexedDB === "undefined") return;
	try {
		await withStore("readwrite", (store) => store.delete(RECORD));
	} catch {
		/* Storage may be unavailable (private mode); nothing was kept. */
	}
}

/** Load this account's snapshot into the client. Never throws. */
export async function restorePersistedQueries(
	client: QueryClient,
	userId: string,
) {
	keepPersistedQueries(client, userId);
	if (typeof indexedDB === "undefined") return;
	try {
		const snapshot = await withStore<QuerySnapshot | undefined>(
			"readonly",
			(store) => store.get(RECORD),
		);
		if (isUsableSnapshot(snapshot, userId, Date.now()))
			hydrate(client, snapshot.state);
		else if (snapshot) await clearPersistedQueries();
	} catch {
		await clearPersistedQueries();
	}
}

// Kept queries must outlive the default 5-minute garbage collection, or a page
// visited earlier in the session would drop out of the next snapshot.
function keepPersistedQueries(client: QueryClient, userId: string) {
	for (const path of PERSISTED_PATHS) {
		const parts = path.split(".");
		client.setQueryDefaults([parts], { gcTime: PERSIST_MAX_AGE_MS });
		client.setQueryDefaults([[`personal:${userId}:v1`], parts], {
			gcTime: PERSIST_MAX_AGE_MS,
		});
	}
}

/** Save kept queries shortly after they change, and when the page is hidden. */
export function persistQueries(client: QueryClient, userId: string) {
	if (typeof indexedDB === "undefined") return () => {};
	const started = generation;
	let timer: ReturnType<typeof setTimeout> | undefined;
	const save = () => {
		clearTimeout(timer);
		if (generation !== started) return;
		const snapshot: QuerySnapshot = {
			userId,
			buildId: BUILD_ID,
			savedAt: Date.now(),
			state: dehydrate(client, { shouldDehydrateQuery: shouldPersistQuery }),
		};
		void withStore("readwrite", (store) => store.put(snapshot, RECORD)).catch(
			() => {
				/* Quota or private mode: the app works from memory. */
			},
		);
	};
	const schedule = () => {
		clearTimeout(timer);
		timer = setTimeout(save, 1_000);
	};
	const onHidden = () => {
		if (document.visibilityState === "hidden") save();
	};
	const unsubscribe = client.getQueryCache().subscribe((event) => {
		if (event.type === "updated" || event.type === "removed") schedule();
	});
	document.addEventListener("visibilitychange", onHidden);
	return () => {
		clearTimeout(timer);
		unsubscribe();
		document.removeEventListener("visibilitychange", onHidden);
	};
}
