import type { DatabaseTransaction } from "@resora/db";
import { sql } from "drizzle-orm";

type Executor = Pick<DatabaseTransaction, "execute">;

/**
 * Database wall-clock time. Evaluated after any lock waits: the transaction
 * start time can already be stale for expiry and audit decisions.
 */
export async function databaseNow(tx: Executor) {
	const result = await tx.execute<{ now: Date }>(
		sql`SELECT clock_timestamp() AS now`,
	);
	const now = new Date(result.rows[0]?.now ?? Number.NaN);
	if (!Number.isFinite(now.getTime())) throw Error("Database time unavailable");
	return now;
}

/** Escape LIKE/ILIKE wildcards so user search text matches literally. */
export function escapeLike(value: string) {
	return value.replace(/[\\%_]/g, "\\$&");
}
