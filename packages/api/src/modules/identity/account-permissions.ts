import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import { user } from "@resora/db/schema/auth";
import {
	accountAuditLogs,
	srProfiles,
	userPermissionGrants,
	userProfiles,
} from "@resora/db/schema/identity";
import { TRPCError } from "@trpc/server";
import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { databaseNow } from "../../utils/database";
import { getLiveOperationalIdentity } from "./identity.public";
import {
	applicablePermissions,
	canAdministerAnyPermission,
	canAdministerPermission,
	type PermissionCode,
	permissionCatalog,
	permissionCodes,
	permissionState,
} from "./permission-catalog";

export const accountPermissionsSchema = z
	.object({ userId: z.string().trim().min(1).max(128) })
	.strict();
export const setAccountPermissionSchema = accountPermissionsSchema
	.extend({
		permissionCode: z.enum(permissionCodes),
		enabled: z.boolean(),
	})
	.strict();

function requireCatalogAdmin(identity: ActiveIdentity | null) {
	if (!canAdministerAnyPermission(identity))
		throw new TRPCError({ code: "FORBIDDEN", message: "SUPERADMIN_REQUIRED" });
}

function requirePermissionAdmin(
	identity: ActiveIdentity | null,
	permissionCode: PermissionCode,
) {
	if (!canAdministerPermission(identity, permissionCode)) {
		throw new TRPCError({
			code: "FORBIDDEN",
			message:
				permissionCode === "EVALUATION_SETUP_MANAGE"
					? "EVALUATION_SETUP_ADMIN_REQUIRED"
					: "SUPERADMIN_REQUIRED",
		});
	}
}

async function readPermissions(
	tx: DatabaseTransaction,
	userId: string,
	adminIdentity: ActiveIdentity,
) {
	const live = await getLiveOperationalIdentity(tx, userId);
	const [target] = await tx
		.select({
			userId: user.id,
			name: user.name,
			nim: user.username,
			actor: userProfiles.actor,
			isActive: userProfiles.isActive,
			departmentCode: srProfiles.departmentCode,
			positionCode: srProfiles.positionCode,
		})
		.from(user)
		.leftJoin(userProfiles, eq(userProfiles.userId, user.id))
		.leftJoin(srProfiles, eq(srProfiles.userId, user.id))
		.where(eq(user.id, userId));
	if (!target)
		throw new TRPCError({ code: "NOT_FOUND", message: "ACCOUNT_NOT_FOUND" });
	const allowedCatalog = permissionCatalog.filter((item) =>
		canAdministerPermission(adminIdentity, item.code),
	);
	const grants = await tx
		.select()
		.from(userPermissionGrants)
		.where(
			and(
				eq(userPermissionGrants.userId, userId),
				inArray(
					userPermissionGrants.permissionCode,
					allowedCatalog.map((item) => item.code),
				),
			),
		);
	const grantByCode = new Map(grants.map((g) => [g.permissionCode, g]));
	const permissions = allowedCatalog.map((item) => {
		const grant = grantByCode.get(item.code);
		const explicit = Boolean(grant && !grant.revokedAt);
		return {
			code: item.code,
			label: item.label,
			description: item.description,
			...permissionState(live, item.code, explicit),
			grantedAt: grant?.grantedAt ?? null,
			revokedAt: grant?.revokedAt ?? null,
		};
	});
	const catalog = applicablePermissions(target.departmentCode).filter((item) =>
		canAdministerPermission(adminIdentity, item.code),
	);
	return {
		target,
		catalog,
		permission: permissions[0]!,
		permissions,
	};
}

export async function getPermissionCatalog(
	db: Database,
	identity: ActiveIdentity,
) {
	requireCatalogAdmin(identity);
	return db.transaction(async (tx) => {
		const liveAdmin = await getLiveOperationalIdentity(tx, identity.userId);
		requireCatalogAdmin(liveAdmin);
		return permissionCatalog.filter((item) =>
			canAdministerPermission(liveAdmin, item.code),
		);
	});
}

export async function accountPermissions(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof accountPermissionsSchema>,
) {
	requireCatalogAdmin(identity);
	const { userId } = accountPermissionsSchema.parse(input);
	return db.transaction(async (tx) => {
		const liveAdmin = await getLiveOperationalIdentity(tx, identity.userId);
		requireCatalogAdmin(liveAdmin);
		return readPermissions(tx, userId, liveAdmin!);
	});
}

export async function setAccountPermission(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof setAccountPermissionSchema>,
) {
	const data = setAccountPermissionSchema.parse(input);
	requirePermissionAdmin(identity, data.permissionCode);
	return db.transaction(async (tx) => {
		// Serialize even first grants (no row yet). No event/session lock is taken.
		await tx.execute(
			sql`SELECT pg_advisory_xact_lock(hashtextextended(${`resora:permission:${data.userId}:${data.permissionCode}`}, 0))`,
		);
		const liveAdmin = await getLiveOperationalIdentity(tx, identity.userId);
		requirePermissionAdmin(liveAdmin, data.permissionCode);
		const before = await readPermissions(tx, data.userId, liveAdmin!);
		const targetPermission = before.permissions.find(
			(item) => item.code === data.permissionCode,
		);
		if (!targetPermission)
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "PERMISSION_CODE_INVALID",
			});
		if (data.enabled && targetPermission.intrinsic)
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "PERMISSION_ALREADY_INTRINSIC",
			});
		if (data.enabled && !targetPermission.eligibleForGrant)
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "PERMISSION_TARGET_INELIGIBLE",
			});
		const match = and(
			eq(userPermissionGrants.userId, data.userId),
			eq(userPermissionGrants.permissionCode, data.permissionCode),
		);
		const [existing] = await tx
			.select()
			.from(userPermissionGrants)
			.where(match)
			.for("update");
		if (Boolean(existing && !existing.revokedAt) === data.enabled)
			return { changed: false, ...before };
		const now = await databaseNow(tx);
		if (data.enabled) {
			await tx
				.insert(userPermissionGrants)
				.values({
					userId: data.userId,
					permissionCode: data.permissionCode,
					grantedByUserId: identity.userId,
					grantedAt: now,
				})
				.onConflictDoUpdate({
					target: [
						userPermissionGrants.userId,
						userPermissionGrants.permissionCode,
					],
					set: {
						grantedByUserId: identity.userId,
						grantedAt: now,
						revokedAt: null,
						revokedByUserId: null,
					},
				});
		} else {
			await tx
				.update(userPermissionGrants)
				.set({ revokedByUserId: identity.userId, revokedAt: now })
				.where(match);
		}
		await tx.insert(accountAuditLogs).values({
			actorUserId: identity.userId,
			targetUserId: data.userId,
			action: data.enabled
				? "ACCOUNT_PERMISSION_GRANTED"
				: "ACCOUNT_PERMISSION_REVOKED",
			details: {
				permissionCode: data.permissionCode,
				before: { active: targetPermission.explicit },
				after: { active: data.enabled },
			},
			createdAt: now,
		});
		return {
			changed: true,
			...(await readPermissions(tx, data.userId, liveAdmin!)),
		};
	});
}
