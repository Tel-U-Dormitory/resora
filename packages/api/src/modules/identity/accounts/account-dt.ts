import type { AuthConfig } from "@resora/auth";
import type { Database, DatabaseTransaction } from "@resora/db";
import { user } from "@resora/db/schema/auth";
import { userProfiles } from "@resora/db/schema/identity";
import { and, eq, inArray } from "drizzle-orm";
import { fail } from "../../../utils/errors";
import {
	createLoginUser,
	endSessions,
	findLoginOwners,
	lockIdentityNames,
} from "./account-credentials";

// Akun milik anggota Dorm Team. Keanggotaannya diatur modul dt.

export async function getDtAccounts(
	db: Database | DatabaseTransaction,
	userIds: readonly string[],
) {
	const rows = await db
		.select({
			userId: user.id,
			name: user.name,
			nim: user.username,
			email: user.email,
			isActive: userProfiles.isActive,
		})
		.from(user)
		.innerJoin(userProfiles, eq(userProfiles.userId, user.id))
		.where(
			and(
				eq(userProfiles.actor, "DT"),
				inArray(user.id, [...new Set(userIds)]),
			),
		);
	return new Map(rows.map((row) => [row.userId, row]));
}

/** Orang yang pernah menjadi DT memakai akun lamanya; NIM dan email tetap unik. */
export async function saveDtAccount(
	tx: DatabaseTransaction,
	authConfig: AuthConfig,
	input: { name: string; nim: string; email: string },
	/** Akun calon yang boleh berganti NIM karena belum dipakai keanggotaan lain. */
	renamableUserId: string | null,
) {
	await lockIdentityNames(tx);
	const { byUsername, byEmail } = await findLoginOwners(
		tx,
		input.nim,
		input.email,
	);
	const userId = byUsername?.userId ?? renamableUserId;
	if (
		(byUsername && byUsername.actor !== "DT") ||
		(byEmail && byEmail.userId !== userId)
	)
		fail("CONFLICT", "NIM_OR_EMAIL_EXISTS");
	if (!userId)
		return createLoginUser(tx, authConfig, "DT", {
			name: input.name,
			username: input.nim,
			email: input.email,
			isActive: true,
		});
	await tx
		.update(user)
		.set({
			name: input.name,
			email: input.email,
			username: input.nim,
			displayUsername: input.nim,
		})
		.where(eq(user.id, userId));
	return userId;
}

export async function deactivateDtAccount(
	tx: DatabaseTransaction,
	userId: string,
) {
	await tx
		.update(userProfiles)
		.set({ isActive: false })
		.where(and(eq(userProfiles.userId, userId), eq(userProfiles.actor, "DT")));
	await endSessions(tx, userId);
}
