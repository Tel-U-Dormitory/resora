import type { Socket } from "node:net";
import { Pool, type PoolClient } from "pg";
import { getMigrationConnection } from "./connectivity";

export class LocalDatabaseError extends Error {}

const host = "127.0.0.1";
const port = 5432;
const database = "resora";

type LocalEnvironment = {
	NODE_ENV: string;
	DATABASE_URL: string;
	DIRECT_DB_URL?: string;
};

function localCredentials(url: string, key: string) {
	try {
		const parsed = new URL(url);
		if (
			!["postgres:", "postgresql:"].includes(parsed.protocol) ||
			parsed.hostname !== host ||
			(parsed.port || String(port)) !== String(port) ||
			parsed.pathname !== `/${database}` ||
			/[?#]/.test(parsed.href) ||
			!parsed.username ||
			!parsed.password
		)
			throw new Error();
		const user = decodeURIComponent(parsed.username);
		const password = decodeURIComponent(parsed.password);
		if (user.includes("\0") || password.includes("\0")) throw new Error();
		return {
			host,
			port,
			database,
			user,
			password,
			ssl: false,
			connectionTimeoutMillis: 10_000,
		};
	} catch {
		throw new LocalDatabaseError(`LOCAL_MIGRATION_INVALID_${key}`);
	}
}

export function localMigrationTarget(env: LocalEnvironment) {
	if (env.NODE_ENV !== "development")
		throw new LocalDatabaseError("LOCAL_MIGRATION_REQUIRES_DEVELOPMENT");
	const runtime = localCredentials(env.DATABASE_URL, "DATABASE_URL");
	const migration = getMigrationConnection(env);
	return {
		runtime,
		credentials: localCredentials(migration.url, migration.key),
		key: migration.key,
	};
}

export function assertLocalPgEnvironment() {
	if (
		Object.keys(process.env).some(
			(key) =>
				[
					"PGOPTIONS",
					"PGREPLICATION",
					"PGSSLMODE",
					"PGSSLNEGOTIATION",
				].includes(key.toUpperCase()) && process.env[key],
		)
	)
		throw new LocalDatabaseError("LOCAL_MIGRATION_PG_OVERRIDES_REJECTED");
}

export async function verifyLocalConnection(client: PoolClient, user: string) {
	const socket = (client as PoolClient & { connection?: { stream?: Socket } })
		.connection?.stream;
	const {
		rows: [identity],
	} = await client.query<{
		database: string;
		role: string;
		port: number;
		schema: string;
	}>(
		"SELECT current_database() AS database, current_user AS role, inet_server_port() AS port, current_schema() AS schema",
	);
	// Docker's server-side address can be on its bridge. Check the host-side peer.
	if (
		socket?.remoteAddress !== host ||
		socket.remotePort !== port ||
		identity?.database !== database ||
		identity.role !== user ||
		identity.port !== port ||
		identity.schema !== "public"
	)
		throw new LocalDatabaseError("LOCAL_MIGRATION_CONNECTED_TARGET_MISMATCH");
}

export async function withLocalConnection<T>(
	credentials: ReturnType<typeof localCredentials>,
	work: (client: PoolClient) => Promise<T>,
) {
	const pool = new Pool({ ...credentials, max: 1 });
	try {
		const client = await pool.connect();
		try {
			await verifyLocalConnection(client, credentials.user);
			return await work(client);
		} finally {
			client.release();
		}
	} finally {
		await pool.end();
	}
}
