import { randomBytes } from "node:crypto";
import { type AuthConfig, createAuth } from "@resora/auth";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import { isValidSrAssignment } from "@resora/db/organization";
import { user } from "@resora/db/schema/auth";
import {
	accountAuditLogs,
	buildings,
	departments,
	positions,
	srPeriodMemberships,
	srPeriods,
	srProfiles,
	systemPrivileges,
	userProfiles,
} from "@resora/db/schema/identity";
import { srTenurePeriods, srTenureStatus } from "@resora/db/sr-tenure";
import type { ObjectStorage } from "@resora/storage";
import { TRPCError } from "@trpc/server";
import { and, asc, eq, ilike, ne, or, sql } from "drizzle-orm";
import type { z } from "zod";
import { escapeLike } from "../../../utils/database";
import { fail } from "../../../utils/errors";
import { deletePhotos, photoUrl } from "../../../utils/inline-photo";
import {
	findActiveBuildingByCode,
	getActiveBuildings,
	getLiveOperationalIdentity,
} from "../identity.public";
import { hasSuperadminPrivilege } from "../identity-policy";
import { storeProfilePhoto } from "../profile-photo";
import { createSrAccount } from "../provisioning/sr-account";
import {
	type accountIdSchema,
	archiveAccountSchema,
	createAccountSchema,
	type createDitmawaAccountSchema,
	listAccountsSchema,
	updateAccountSchema,
} from "./account-admin.schema";
import {
	createLoginUser,
	endSessions,
	findLoginOwners,
	issueTemporaryPassword,
	lockIdentityNames,
	requireAuthConfig,
} from "./account-credentials";

export function requireAdmin(identity: ActiveIdentity | null) {
	if (!hasSuperadminPrivilege(identity))
		fail("FORBIDDEN", "SUPERADMIN_REQUIRED");
}

function isUniqueViolation(error: unknown) {
	const failure = error as { code?: string; cause?: { code?: string } } | null;
	return failure?.code === "23505" || failure?.cause?.code === "23505";
}

export async function accountReferences(
	db: Database,
	identity: ActiveIdentity,
) {
	requireAdmin(identity);
	const departmentRows = await db
		.select({ code: departments.code, name: departments.name })
		.from(departments)
		.where(eq(departments.isActive, true))
		.orderBy(asc(departments.code));
	const positionRows = await db
		.select({ code: positions.code, name: positions.name })
		.from(positions)
		.where(eq(positions.isActive, true))
		.orderBy(asc(positions.code));
	const buildingRows = await getActiveBuildings(db);
	return {
		departments: departmentRows,
		positions: positionRows.map((position) => ({
			...position,
			departmentCodes: departmentRows
				.filter((department) =>
					isValidSrAssignment(department.code, position.code),
				)
				.map((department) => department.code),
		})),
		buildings: buildingRows.map(({ code, name }) => ({ code, name })),
	};
}

const accountRow = {
	userId: user.id,
	actor: userProfiles.actor,
	photoObjectKey: userProfiles.photoObjectKey,
	updatedAt: userProfiles.updatedAt,
	tenureStatus: srTenureStatus(user.id),
	periods: srTenurePeriods(user.id),
	nim: user.username,
	name: user.name,
	email: user.email,
	departmentCode: srProfiles.departmentCode,
	department: departments.name,
	positionCode: srProfiles.positionCode,
	position: positions.name,
	buildingCode: buildings.code,
	building: buildings.name,
	isActive: userProfiles.isActive,
	isSuperadmin: sql<boolean>`${systemPrivileges.userId} IS NOT NULL`,
};

function selectAccounts(tx: Pick<Database, "select">) {
	return tx
		.select(accountRow)
		.from(user)
		.innerJoin(userProfiles, eq(userProfiles.userId, user.id))
		.leftJoin(srProfiles, eq(srProfiles.userId, user.id))
		.leftJoin(departments, eq(departments.code, srProfiles.departmentCode))
		.leftJoin(positions, eq(positions.code, srProfiles.positionCode))
		.leftJoin(buildings, eq(buildings.id, srProfiles.buildingId))
		.leftJoin(
			systemPrivileges,
			and(
				eq(systemPrivileges.userId, user.id),
				eq(systemPrivileges.privilegeCode, "SUPERADMIN"),
			),
		)
		.$dynamic();
}

async function presentAccount(
	storage: ObjectStorage | undefined,
	{
		photoObjectKey,
		...row
	}: Awaited<ReturnType<typeof selectAccounts>>[number],
) {
	return {
		...row,
		nim: row.nim ?? "",
		foto: await photoUrl(storage, photoObjectKey),
	};
}

export async function listAccounts(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.input<typeof listAccountsSchema>,
) {
	requireAdmin(identity);
	const data = listAccountsSchema.parse(input);
	const search = `%${escapeLike(data.search)}%`;
	const filter = and(
		eq(userProfiles.actor, data.actor),
		data.search
			? or(
					ilike(user.name, search),
					ilike(user.username, search),
					ilike(user.email, search),
				)
			: undefined,
		data.departmentCode
			? eq(srProfiles.departmentCode, data.departmentCode)
			: undefined,
		data.isActive === undefined
			? undefined
			: eq(userProfiles.isActive, data.isActive),
	);
	const [total, rows] = await db.transaction(
		async (tx) => {
			const [count] = await tx
				.select({ total: sql<number>`count(*)::int` })
				.from(user)
				.innerJoin(userProfiles, eq(userProfiles.userId, user.id))
				.leftJoin(srProfiles, eq(srProfiles.userId, user.id))
				.where(filter);
			return [
				count?.total ?? 0,
				await selectAccounts(tx)
					.where(filter)
					.orderBy(asc(user.username), asc(user.id))
					.limit(data.pageSize)
					.offset((data.page - 1) * data.pageSize),
			] as const;
		},
		{ accessMode: "read only", isolationLevel: "repeatable read" },
	);
	return {
		accounts: await Promise.all(
			rows.map((row) => presentAccount(storage, row)),
		),
		total,
		page: data.page,
		pageSize: data.pageSize,
	};
}

/** Satu akun, supaya tautan langsung tetap terbuka walau tidak ada di halaman daftar yang tampil. */
export async function readAccount(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	{ userId }: z.infer<typeof accountIdSchema>,
) {
	requireAdmin(identity);
	const [row] = await selectAccounts(db).where(
		and(eq(user.id, userId), ne(userProfiles.actor, "SYSTEM_ADMIN")),
	);
	return row ? presentAccount(storage, row) : null;
}

/** Penugasan SR harus resmi dan semua rujukannya masih aktif. Mengembalikan id gedung. */
async function requireAssignment(
	tx: DatabaseTransaction,
	input: {
		departmentCode?: string | null;
		positionCode?: string | null;
		buildingCode?: string | null;
	},
) {
	const departmentCode = input.departmentCode ?? "";
	const positionCode = input.positionCode ?? "";
	if (!isValidSrAssignment(departmentCode, positionCode))
		fail("BAD_REQUEST", "INVALID_ORGANIZATION_ASSIGNMENT");
	const [department] = await tx
		.select()
		.from(departments)
		.where(eq(departments.code, departmentCode))
		.for("share");
	const [position] = await tx
		.select()
		.from(positions)
		.where(eq(positions.code, positionCode))
		.for("share");
	const building = await requireActiveBuilding(tx, input.buildingCode);
	if (!department?.isActive || !position?.isActive)
		fail("BAD_REQUEST", "INVALID_OR_INACTIVE_ORGANIZATION_REFERENCE");
	return building;
}

async function requireActiveBuilding(
	tx: DatabaseTransaction,
	code: string | null | undefined,
) {
	const building = code ? await findActiveBuildingByCode(tx, code) : null;
	return (
		building?.id ??
		fail("BAD_REQUEST", "INVALID_OR_INACTIVE_ORGANIZATION_REFERENCE")
	);
}

async function requireFreeLogin(
	tx: DatabaseTransaction,
	nim: string,
	email: string,
	ownUserId?: string,
) {
	const owners = await findLoginOwners(tx, nim, email);
	if (owners.byUsername && owners.byUsername.userId !== ownUserId)
		fail("CONFLICT", "NIM_EXISTS");
	if (owners.byEmail && owners.byEmail.userId !== ownUserId)
		fail("CONFLICT", "EMAIL_EXISTS");
}

export async function createAccount(
	db: Database,
	identity: ActiveIdentity,
	authConfig: AuthConfig | undefined,
	input: z.input<typeof createAccountSchema>,
) {
	requireAdmin(identity);
	const data = createAccountSchema.parse(input);
	const config = requireAuthConfig(authConfig);
	try {
		return await db.transaction(async (tx) => {
			requireAdmin(await getLiveOperationalIdentity(tx, identity.userId));
			await lockIdentityNames(tx);
			const building = await requireAssignment(tx, data);
			await requireFreeLogin(tx, data.nim, data.email);
			const context = await createAuth(config, tx).$context;
			const temporaryPassword = randomBytes(18).toString("base64url");
			const passwordHash = await context.password.hash(temporaryPassword);
			const userId = await createSrAccount(
				tx,
				context,
				{ ...data, buildingId: building, isActive: true },
				passwordHash,
			);
			if (data.periodId) {
				const [period] = await tx
					.select({ id: srPeriods.id })
					.from(srPeriods)
					.where(eq(srPeriods.id, data.periodId))
					.for("share");
				if (!period) fail("BAD_REQUEST", "PERIOD_NOT_FOUND");
				await tx
					.insert(srPeriodMemberships)
					.values({ userId, periodId: period.id });
				await tx.insert(accountAuditLogs).values({
					actorUserId: identity.userId,
					targetUserId: userId,
					action: "PERIOD_ASSIGNED",
					details: { periodId: period.id },
				});
			}

			await tx.insert(accountAuditLogs).values({
				actorUserId: identity.userId,
				targetUserId: userId,
				action: "ACCOUNT_CREATED",
			});
			await tx.execute(sql`SET CONSTRAINTS ALL IMMEDIATE`);
			// Returned only after the surrounding transaction commits, never stored in audit/DB.
			return {
				userId,
				name: data.name,
				nim: data.nim,
				email: data.email,
				temporaryPassword,
			};
		});
	} catch (error) {
		if (error instanceof TRPCError) throw error;
		if (isUniqueViolation(error)) fail("CONFLICT", "NIM_OR_EMAIL_EXISTS");
		// A lost commit acknowledgement cannot safely be reported as definitely rolled back.
		fail("INTERNAL_SERVER_ERROR", "ACCOUNT_CREATE_OUTCOME_UNCONFIRMED");
	}
}

/** Mengunci akun yang dikelola. Superadmin sistem tidak pernah diubah dari sini. */
async function lockManagedAccount(tx: DatabaseTransaction, userId: string) {
	const [target] = await tx
		.select()
		.from(userProfiles)
		.where(
			and(
				eq(userProfiles.userId, userId),
				ne(userProfiles.actor, "SYSTEM_ADMIN"),
			),
		)
		.for("update");
	return target ?? fail("NOT_FOUND", "SR_ACCOUNT_NOT_FOUND");
}

export async function resetAccountPassword(
	db: Database,
	identity: ActiveIdentity,
	authConfig: AuthConfig | undefined,
	{ userId }: z.infer<typeof accountIdSchema>,
) {
	requireAdmin(identity);
	const config = requireAuthConfig(authConfig);
	return db.transaction(async (tx) => {
		requireAdmin(await getLiveOperationalIdentity(tx, identity.userId));
		await lockManagedAccount(tx, userId);
		const temporaryPassword = await issueTemporaryPassword(tx, config, userId);
		await tx.insert(accountAuditLogs).values({
			actorUserId: identity.userId,
			targetUserId: userId,
			action: "PASSWORD_RESET",
		});
		return { temporaryPassword };
	});
}

/** Memindahkan penugasan DT; dititipkan pemanggil karena keanggotaannya milik modul dt. */
export type MoveDtBuilding = (
	tx: DatabaseTransaction,
	actorUserId: string,
	userId: string,
	buildingId: string,
) => Promise<void>;

/** Mengubah atau mengarsipkan akun. Audit dan pencabutan sesi ikut dalam transaksi yang sama. */
async function maintainAccount(
	db: Database,
	identity: ActiveIdentity,
	target: { userId: string; expectedUpdatedAt: string },
	action: "ACCOUNT_UPDATED" | "ACCOUNT_ARCHIVED",
	/** Mengembalikan perubahan profil dan catatan auditnya. */
	change: (
		tx: DatabaseTransaction,
		before: typeof userProfiles.$inferSelect,
	) => Promise<{
		profile: Partial<typeof userProfiles.$inferInsert>;
		details: Record<string, unknown>;
	}>,
) {
	requireAdmin(identity);
	try {
		return await db.transaction(async (tx) => {
			requireAdmin(await getLiveOperationalIdentity(tx, identity.userId));
			await lockIdentityNames(tx);
			const before = await lockManagedAccount(tx, target.userId);
			if (before.updatedAt.toISOString() !== target.expectedUpdatedAt)
				fail(
					"CONFLICT",
					"Data akun sudah berubah. Perbarui data sebelum mencoba lagi.",
				);
			const { profile, details } = await change(tx, before);
			await tx
				.update(userProfiles)
				.set({
					...profile,
					updatedAt: sql`greatest(clock_timestamp(), ${userProfiles.updatedAt} + interval '1 millisecond')`,
				})
				.where(eq(userProfiles.userId, target.userId));
			await endSessions(tx, target.userId);
			await tx.insert(accountAuditLogs).values({
				actorUserId: identity.userId,
				targetUserId: target.userId,
				action,
				details,
			});
			return { userId: target.userId, previousPhoto: before.photoObjectKey };
		});
	} catch (error) {
		if (error instanceof TRPCError) throw error;
		if (isUniqueViolation(error)) fail("CONFLICT", "NIM_OR_EMAIL_EXISTS");
		fail(
			"INTERNAL_SERVER_ERROR",
			"Perubahan belum dapat dipastikan. Perbarui data sebelum mencoba lagi.",
		);
	}
}

export async function updateAccount(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.input<typeof updateAccountSchema>,
	moveDtBuilding: MoveDtBuilding,
) {
	requireAdmin(identity);
	const data = updateAccountSchema.parse(input);
	const { userId } = data;
	const photoKey =
		data.foto === null
			? null
			: data.foto?.startsWith("data:")
				? await storeProfilePhoto(storage, userId, data.foto)
				: undefined;
	const { previousPhoto } = await maintainAccount(
		db,
		identity,
		data,
		"ACCOUNT_UPDATED",
		async (tx, target) => {
			const [before] = await tx
				.select({
					name: user.name,
					nim: user.username,
					email: user.email,
					departmentCode: srProfiles.departmentCode,
					positionCode: srProfiles.positionCode,
					buildingId: srProfiles.buildingId,
				})
				.from(user)
				.leftJoin(srProfiles, eq(srProfiles.userId, user.id))
				.where(eq(user.id, userId));
			if (!before) fail("NOT_FOUND", "SR_ACCOUNT_NOT_FOUND");
			const nim = data.nim ?? before.nim ?? "";
			const assignment: Record<string, unknown> = {};
			if (target.actor === "SR") {
				const buildingId = await requireAssignment(tx, data);
				Object.assign(assignment, {
					departmentCode: data.departmentCode,
					positionCode: data.positionCode,
					buildingId,
				});
				await tx
					.update(srProfiles)
					.set(assignment)
					.where(eq(srProfiles.userId, userId));
			} else if (target.actor === "DT") {
				const buildingId = await requireActiveBuilding(tx, data.buildingCode);
				Object.assign(assignment, { buildingId });
				await moveDtBuilding(tx, identity.userId, userId, buildingId);
			}
			await requireFreeLogin(tx, nim, data.email, userId);
			await tx
				.update(user)
				.set({
					name: data.name,
					email: data.email,
					username: nim,
					displayUsername: nim,
					...(data.email !== before.email && { emailVerified: false }),
				})
				.where(eq(user.id, userId));
			return {
				profile: {
					isActive: data.isActive,
					...(photoKey !== undefined && { photoObjectKey: photoKey }),
				},
				details: {
					before: { ...before, isActive: target.isActive },
					after: {
						name: data.name,
						nim,
						email: data.email,
						...assignment,
						isActive: data.isActive,
					},
				},
			};
		},
	);
	if (photoKey !== undefined && previousPhoto && previousPhoto !== photoKey)
		await deletePhotos(storage, [previousPhoto]);
	return { userId };
}

export async function archiveAccount(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof archiveAccountSchema>,
) {
	const { userId } = await maintainAccount(
		db,
		identity,
		archiveAccountSchema.parse(input),
		"ACCOUNT_ARCHIVED",
		async (_tx, target) => ({
			profile: { isActive: false },
			details: {
				before: { isActive: target.isActive },
				after: { isActive: false },
			},
		}),
	);
	return { userId };
}

export async function createDitmawaAccount(
	db: Database,
	identity: ActiveIdentity,
	authConfig: AuthConfig | undefined,
	data: z.infer<typeof createDitmawaAccountSchema>,
) {
	requireAdmin(identity);
	const config = requireAuthConfig(authConfig);
	try {
		return await db.transaction(async (tx) => {
			requireAdmin(await getLiveOperationalIdentity(tx, identity.userId));
			await lockIdentityNames(tx);
			await requireFreeLogin(tx, data.username, data.email);
			const userId = await createLoginUser(tx, config, "DITMAWA", {
				...data,
				isActive: true,
			});
			const temporaryPassword = await issueTemporaryPassword(
				tx,
				config,
				userId,
			);
			await tx.insert(accountAuditLogs).values({
				actorUserId: identity.userId,
				targetUserId: userId,
				action: "ACCOUNT_CREATED",
				details: { actor: "DITMAWA" },
			});
			return { userId, ...data, temporaryPassword };
		});
	} catch (error) {
		if (error instanceof TRPCError) throw error;
		if (isUniqueViolation(error)) fail("CONFLICT", "NIM_OR_EMAIL_EXISTS");
		fail("INTERNAL_SERVER_ERROR", "ACCOUNT_CREATE_OUTCOME_UNCONFIRMED");
	}
}
