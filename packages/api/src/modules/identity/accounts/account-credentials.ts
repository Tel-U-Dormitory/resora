import { randomBytes } from "node:crypto";
import { type AuthConfig, createAuth } from "@resora/auth";
import type { DatabaseTransaction } from "@resora/db";
import { account, session, user } from "@resora/db/schema/auth";
import { userProfiles } from "@resora/db/schema/identity";
import { and, eq, or, sql } from "drizzle-orm";
import { fail } from "../../../utils/errors";

export function requireAuthConfig(authConfig: AuthConfig | undefined) {
	return authConfig ?? fail("INTERNAL_SERVER_ERROR", "AUTH_CONFIG_MISSING");
}

/** Semua pembuatan dan penggantian NIM/email antre di kunci yang sama. */
export async function lockIdentityNames(tx: DatabaseTransaction) {
	await tx.execute(
		sql`SELECT pg_advisory_xact_lock(hashtext('resora:sr-csv-provisioning'))`,
	);
}

/** NIM (atau username) dan email harus unik di semua jenis akun. */
export async function findLoginOwners(
	tx: DatabaseTransaction,
	username: string,
	email: string,
) {
	const rows = await tx
		.select({
			userId: user.id,
			username: user.username,
			email: user.email,
			actor: userProfiles.actor,
		})
		.from(user)
		.leftJoin(userProfiles, eq(userProfiles.userId, user.id))
		.where(
			or(
				eq(sql`lower(${user.username})`, username.toLowerCase()),
				eq(sql`lower(${user.email})`, email.toLowerCase()),
			),
		);
	return {
		byUsername: rows.find(
			(row) => row.username?.toLowerCase() === username.toLowerCase(),
		),
		byEmail: rows.find(
			(row) => row.email.toLowerCase() === email.toLowerCase(),
		),
	};
}

export async function endSessions(tx: DatabaseTransaction, userId: string) {
	await tx.delete(session).where(eq(session.userId, userId));
}

/** Akun login tanpa profil organisasi (DT dan Ditmawa). Sandinya belum bisa dipakai. */
export async function createLoginUser(
	tx: DatabaseTransaction,
	authConfig: AuthConfig,
	actor: "DT" | "DITMAWA",
	input: { name: string; username: string; email: string; isActive: boolean },
) {
	const context = await createAuth(authConfig, tx).$context;
	const created = await context.internalAdapter.createUser(
		{
			name: input.name,
			email: input.email,
			emailVerified: false,
			username: input.username,
			displayUsername: input.username,
		},
		{ method: `${actor.toLowerCase()}-admin` },
	);
	if (!created?.id) throw new Error("AUTH_ACCOUNT_CREATION_FAILED");
	const linked = await context.internalAdapter.linkAccount({
		userId: created.id,
		accountId: created.id,
		providerId: "credential",
		password: await context.password.hash(
			randomBytes(24).toString("base64url"),
		),
	});
	if (!linked?.id) throw new Error("AUTH_ACCOUNT_CREATION_FAILED");
	await tx.insert(userProfiles).values({
		userId: created.id,
		actor,
		isActive: input.isActive,
		mustChangePassword: true,
	});
	return created.id;
}

/**
 * Sandi sementara yang wajib diganti saat masuk. Sesi lamanya ikut diakhiri.
 * Hanya dikembalikan sekali dan tidak pernah disimpan sebagai teks.
 */
export async function issueTemporaryPassword(
	tx: DatabaseTransaction,
	authConfig: AuthConfig,
	userId: string,
	{ activate = false } = {},
) {
	const context = await createAuth(authConfig, tx).$context;
	const temporaryPassword = randomBytes(18).toString("base64url");
	const updated = await tx
		.update(account)
		.set({ password: await context.password.hash(temporaryPassword) })
		.where(
			and(eq(account.userId, userId), eq(account.providerId, "credential")),
		)
		.returning({ id: account.id });
	if (updated.length !== 1) fail("CONFLICT", "INVALID_CREDENTIAL_ACCOUNT");
	await tx
		.update(userProfiles)
		.set({
			mustChangePassword: true,
			passwordResetRequired: true,
			...(activate && { isActive: true }),
		})
		.where(eq(userProfiles.userId, userId));
	await endSessions(tx, userId);
	return temporaryPassword;
}
