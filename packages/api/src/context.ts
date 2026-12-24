import type { AuthConfig, Session } from "@resora/auth";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import type { ObjectStorage } from "@resora/storage";
import type { PushSender } from "./modules/notification/notification.public";

export type Context = {
	session: Session | null;
	// Shares one identity read between the procedures of a single HTTP request.
	// Never cache across requests: revocation must apply to the next one.
	loadIdentity?: () => Promise<ActiveIdentity | null>;
	db: Database;
	storage?: ObjectStorage;
	/** Kosong bila kunci VAPID belum dipasang. */
	push?: { publicKey: string; send: PushSender };
	qrSigningSecret?: string;
	// Server secret for keyed pseudonymous anti-spam counters (aspiration module).
	anonymousKeySecret?: string;
	// Backend-only configuration for transaction-bound Better Auth internal creation.
	authConfig?: AuthConfig;
	// Resolved client IP for public endpoint rate limits; never an identity.
	clientIp?: string;
};
