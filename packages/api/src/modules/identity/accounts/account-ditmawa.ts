import { randomBytes } from "node:crypto";
import { type AuthConfig, createAuth } from "@resora/auth";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import { account, session, user } from "@resora/db/schema/auth";
import { accountAuditLogs, userProfiles } from "@resora/db/schema/identity";
import { TRPCError } from "@trpc/server";
import { and, eq, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getLiveOperationalIdentity } from "../identity.public";
import { hasSuperadminPrivilege } from "../identity-policy";

// Ditmawa is an external reviewer account: no SR profile, department or tenure.
export const createDitmawaAccountSchema = z
	.object({
		name: z.string().trim().min(1).max(200),
		username: z
			.string()
			.trim()
			.min(3)
			.max(30)
			.regex(/^[a-zA-Z0-9_.]+$/),
		email: z
			.string()
			.trim()
			.pipe(z.email())
			.transform((value) => value.toLowerCase()),
	})
	.strict();

export const resetDitmawaPasswordSchema = z
	.object({ userId: z.string().min(1).max(200) })
	.strict();

function requireAdmin(identity: ActiveIdentity | null) {
	if (!hasSuperadminPrivilege(identity))
		throw new TRPCError({ code: "FORBIDDEN", message: "SUPERADMIN_REQUIRED" });
}

export async function createDitmawaAccount(
	db: Database,
	identity: ActiveIdentity,
	authConfig: AuthConfig | undefined,
	input: z.input<typeof createDitmawaAccountSchema>,
) {
	requireAdmin(identity);
	const data = createDitmawaAccountSchema.parse(input);
	if (!authConfig) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
	try {
		return await db.transaction(async (tx) => {
			requireAdmin(await getLiveOperationalIdentity(tx, identity.userId));
			await tx.execute(
				sql`SELECT pg_advisory_xact_lock(hashtext('resora:sr-csv-provisioning'))`,
			);
			const existing = await tx
				.select({ username: user.username })
				.from(user)
				.where(
					or(
						eq(user.username, data.username),
						eq(sql`lower(${user.email})`, data.email),
					),
				);
			if (existing.some((row) => row.username === data.username))
				throw new TRPCError({ code: "CONFLICT", message: "NIM_EXISTS" });
			if (existing.length)
				throw new TRPCError({ code: "CONFLICT", message: "EMAIL_EXISTS" });
			const context = await createAuth(authConfig, tx).$context;
			const temporaryPassword = randomBytes(18).toString("base64url");
			const passwordHash = await context.password.hash(temporaryPassword);
			const created = await context.internalAdapter.createUser(
				{
					name: data.name,
					email: data.email,
					emailVerified: false,
					username: data.username,
					displayUsername: data.username,
				},
				{ method: "ditmawa-admin" },
			);
			if (!created?.id) throw new Error("AUTH_ACCOUNT_CREATION_FAILED");
			const linked = await context.internalAdapter.linkAccount({
				userId: created.id,
				accountId: created.id,
				providerId: "credential",
				password: passwordHash,
			});
			if (!linked?.id) throw new Error("AUTH_ACCOUNT_CREATION_FAILED");
			await tx.insert(userProfiles).values({
				userId: created.id,
				actor: "DITMAWA",
				isActive: true,
				mustChangePassword: true,
			});
			await tx.insert(accountAuditLogs).values({
				actorUserId: identity.userId,
				targetUserId: created.id,
				action: "ACCOUNT_CREATED",
				details: { actor: "DITMAWA" },
			});
			// Returned once after commit; never stored.
			return {
				userId: created.id,
				name: data.name,
				username: data.username,
				email: data.email,
				temporaryPassword,
			};
		});
	} catch (error) {
		if (error instanceof TRPCError) throw error;
		const databaseError = error as {
			code?: string;
			cause?: { code?: string };
		} | null;
		if (
			databaseError?.code === "23505" ||
			databaseError?.cause?.code === "23505"
		)
			throw new TRPCError({ code: "CONFLICT", message: "NIM_OR_EMAIL_EXISTS" });
		throw new TRPCError({
			code: "INTERNAL_SERVER_ERROR",
			message: "ACCOUNT_CREATE_OUTCOME_UNCONFIRMED",
		});
	}
}

export async function resetDitmawaPassword(
	db: Database,
	identity: ActiveIdentity,
	authConfig: AuthConfig | undefined,
	input: z.input<typeof resetDitmawaPasswordSchema>,
) {
	requireAdmin(identity);
	const data = resetDitmawaPasswordSchema.parse(input);
	if (!authConfig) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
	return db.transaction(async (tx) => {
		requireAdmin(await getLiveOperationalIdentity(tx, identity.userId));
		const [target] = await tx
			.select({ userId: userProfiles.userId })
			.from(userProfiles)
			.where(
				and(
					eq(userProfiles.userId, data.userId),
					eq(userProfiles.actor, "DITMAWA"),
				),
			)
			.for("update");
		if (!target)
			throw new TRPCError({
				code: "NOT_FOUND",
				message: "DITMAWA_ACCOUNT_NOT_FOUND",
			});
		const context = await createAuth(authConfig, tx).$context;
		const temporaryPassword = randomBytes(18).toString("base64url");
		const updated = await tx
			.update(account)
			.set({ password: await context.password.hash(temporaryPassword) })
			.where(
				and(
					eq(account.userId, data.userId),
					eq(account.providerId, "credential"),
				),
			)
			.returning({ id: account.id });
		if (updated.length !== 1)
			throw new TRPCError({
				code: "CONFLICT",
				message: "INVALID_CREDENTIAL_ACCOUNT",
			});
		await tx
			.update(userProfiles)
			.set({ mustChangePassword: true, passwordResetRequired: true })
			.where(eq(userProfiles.userId, data.userId));
		await tx.delete(session).where(eq(session.userId, data.userId));
		await tx.insert(accountAuditLogs).values({
			actorUserId: identity.userId,
			targetUserId: data.userId,
			action: "PASSWORD_RESET",
		});
		return { temporaryPassword };
	});
}
