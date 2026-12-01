import type { AuthConfig, Session } from "@resora/auth";
import type { Database } from "@resora/db";
import type { ObjectStorage } from "@resora/storage";

export type Context = {
	session: Session | null;
	db: Database;
	storage?: ObjectStorage;
	qrSigningSecret?: string;
	// Server secret for keyed pseudonymous anti-spam counters (aspiration module).
	anonymousKeySecret?: string;
	// Backend-only configuration for transaction-bound Better Auth internal creation.
	authConfig?: AuthConfig;
	// Resolved client IP for public endpoint rate limits; never an identity.
	clientIp?: string;
};
