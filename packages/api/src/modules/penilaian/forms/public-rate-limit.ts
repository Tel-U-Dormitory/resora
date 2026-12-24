import type { Database } from "@resora/db";
import { publicFormRateLimits } from "@resora/db/schema/penilaian";
import { TRPCError } from "@trpc/server";
import { sql } from "drizzle-orm";

const capacityPerKind = 10_000;
/** Permintaan per menit dari satu alamat IP; peserta kegiatan bisa memakai Wi-Fi yang sama. */
const LIMITS = { read: 60, submit: 20, register: 60 };

export async function enforcePublicFormLimit(
	db: Database,
	kind: keyof typeof LIMITS,
	clientIp: string | undefined,
) {
	const limit = LIMITS[kind];
	const clientKey = clientIp ? sql`host(${clientIp}::inet)` : sql`'unknown'`;
	const table = publicFormRateLimits;
	let allowed: boolean;
	try {
		allowed = await db.transaction(
			async (tx) => {
				// Serialize admissions per kind so the storage ceiling holds across instances.
				await tx.execute(
					sql`SELECT pg_advisory_xact_lock(hashtext(${`resora:public-form:${kind}`}))`,
				);
				await tx.execute(sql`
				DELETE FROM ${table}
				WHERE kind = ${kind} AND expires_at <= statement_timestamp()
			`);
				const result = await tx.execute(sql`
				INSERT INTO ${table} AS bucket (kind, client_key, count, expires_at)
				SELECT ${kind}, ${clientKey}, 1, statement_timestamp() + interval '1 minute'
				WHERE EXISTS (
					SELECT 1 FROM ${table} WHERE kind = ${kind} AND client_key = ${clientKey}
				) OR (SELECT count(*) FROM ${table} WHERE kind = ${kind}) < ${capacityPerKind}
				ON CONFLICT (kind, client_key) DO UPDATE SET
					count = CASE WHEN bucket.expires_at <= statement_timestamp() THEN 1 ELSE bucket.count + 1 END,
					expires_at = CASE WHEN bucket.expires_at <= statement_timestamp() THEN excluded.expires_at ELSE bucket.expires_at END
				WHERE bucket.count < ${limit} OR bucket.expires_at <= statement_timestamp()
				RETURNING count
			`);
				return result.rows.length === 1;
			},
			{ isolationLevel: "read committed" },
		);
	} catch {
		throw new TRPCError({
			code: "SERVICE_UNAVAILABLE",
			message: "FORM_RATE_LIMIT_UNAVAILABLE",
		});
	}
	if (!allowed)
		throw new TRPCError({
			code: "TOO_MANY_REQUESTS",
			message: "FORM_RATE_LIMITED",
		});
}
