import { createHash } from "node:crypto";
import {
	type ActiveIdentity,
	getActiveIdentity,
	requiresPasswordChange,
} from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	compareBuildingCodes,
	isValidSrAssignment,
} from "@resora/db/organization";
import { user } from "@resora/db/schema/auth";
import {
	buildings,
	departments,
	positions,
	srPeriodMemberships,
	srPeriods,
	srProfiles,
	systemPrivileges,
	userPermissionGrants,
	userProfiles,
} from "@resora/db/schema/identity";
import { srTenureStatus } from "@resora/db/sr-tenure";
import { TRPCError } from "@trpc/server";
import {
	and,
	asc,
	desc,
	eq,
	gte,
	inArray,
	isNull,
	lte,
	sql,
} from "drizzle-orm";
import { canManageInternalAttendanceManually } from "./identity-policy";
import {
	adaptifPermissionState,
	canManageDtAttendance,
	dtMemberScope,
	eligibleForEvaluationSetupGrant,
	eligibleForManualGrant,
	type PermissionCode,
} from "./permission-catalog";

export {
	getDormitoryClassification,
	isValidSrAssignment,
} from "@resora/db/organization";
export {
	canAccessDailyLog,
	canAccessDitmawaDashboard,
	canAccessDormOperations,
	canAccessPersonalDt,
	canAccessPersonalSr,
	canManageAnnouncement,
	canManageAspiration,
	canManageBroadcast,
	canManageCms,
	canManageCommittee,
	canManageEventScoring,
	canManageInternalAttendanceManually,
	canManageInternalEvent,
	canReactDailyLog,
	canReadAttendancePoints,
	canReadBroadcast,
	canSubmitAspiration,
	canSubmitExcuse,
	canViewDtLeaderboard,
	canWriteDailyLog,
	hasSuperadminPrivilege,
} from "./identity-policy";
export {
	canChangeDtMember,
	type DtMemberAction,
	type DtMemberScope,
} from "./permission-catalog";

// Backend-only directory contract. Attendance must not read Identity's tables itself.
async function readActiveSrDirectory(
	db: Database | DatabaseTransaction,
	lock = false,
	userId?: string,
) {
	const query = db
		.select({
			userId: user.id,
			nim: user.username,
			name: user.name,
			departmentCode: srProfiles.departmentCode,
			positionCode: srProfiles.positionCode,
			buildingId: buildings.id,
			buildingCode: buildings.code,
			buildingName: buildings.name,
			mustChangePassword: userProfiles.mustChangePassword,
			passwordResetRequired: userProfiles.passwordResetRequired,
		})
		.from(userProfiles)
		.innerJoin(user, eq(user.id, userProfiles.userId))
		.innerJoin(srProfiles, eq(srProfiles.userId, userProfiles.userId))
		.innerJoin(departments, eq(departments.code, srProfiles.departmentCode))
		.innerJoin(positions, eq(positions.code, srProfiles.positionCode))
		.innerJoin(buildings, eq(buildings.id, srProfiles.buildingId))
		.where(
			and(
				userId ? eq(userProfiles.userId, userId) : undefined,
				eq(userProfiles.actor, "SR"),
				eq(userProfiles.isActive, true),
				eq(srTenureStatus(userProfiles.userId), "ACTIVE"),
				eq(departments.isActive, true),
				eq(positions.isActive, true),
				eq(buildings.isActive, true),
			),
		);
	// FOR SHARE prevents concurrent assignment/deactivation from invalidating publication's view.
	let rows = await (lock ? query.for("share") : query);
	if (lock) {
		// Re-evaluate statement time after potentially waiting for profile/reference locks.
		rows = await query;
	}
	const candidates: (SrCandidate & {
		mustChangePassword: boolean;
		passwordResetRequired?: boolean;
	})[] = [];
	let invalidAssignmentCount = 0;
	for (const row of rows) {
		if (
			!row.nim?.trim() ||
			!isValidSrAssignment(row.departmentCode, row.positionCode)
		) {
			invalidAssignmentCount++;
			continue;
		}
		candidates.push({ ...row, nim: row.nim });
	}
	return { candidates, invalidAssignmentCount };
}

export async function getActiveSrDirectory(
	db: Database | DatabaseTransaction,
	lock = false,
) {
	const { candidates, invalidAssignmentCount } = await readActiveSrDirectory(
		db,
		lock,
	);
	return {
		candidates: candidates.map(
			({
				mustChangePassword: _gate,
				passwordResetRequired: _reset,
				...candidate
			}) => candidate,
		),
		invalidAssignmentCount,
	};
}

// Narrow reference-data contract for modules that need selectable active buildings.
export async function getActiveBuildings(db: Database | DatabaseTransaction) {
	const active = await db
		.select({ id: buildings.id, code: buildings.code, name: buildings.name })
		.from(buildings)
		.where(eq(buildings.isActive, true));
	return active.sort((a, b) => compareBuildingCodes(a.code, b.code));
}

/** Layar memakai kode gedung, sedangkan tabel menyimpan ID-nya. */
export async function findActiveBuildingByCode(
	db: Database | DatabaseTransaction,
	code: string,
) {
	const [building] = await db
		.select({ id: buildings.id, code: buildings.code, name: buildings.name })
		.from(buildings)
		.where(and(eq(buildings.code, code), eq(buildings.isActive, true)));
	return building ?? null;
}

/** Kode dan nama semua gedung menurut ID, termasuk yang sudah tidak aktif. */
export async function readBuildingDirectory(
	db: Database | DatabaseTransaction,
) {
	const rows = await db
		.select({ id: buildings.id, code: buildings.code, name: buildings.name })
		.from(buildings);
	return new Map(rows.map((row) => [row.id, row]));
}

export async function getActiveBuilding(
	db: Database | DatabaseTransaction,
	buildingId: string,
	lock = false,
) {
	const query = db
		.select({ id: buildings.id, name: buildings.name })
		.from(buildings)
		.where(and(eq(buildings.id, buildingId), eq(buildings.isActive, true)));
	const [building] = await (lock ? query.for("share") : query);
	return building ?? null;
}

async function hasPermissionGrant(
	db: Database | DatabaseTransaction,
	userId: string,
	permissionCode: PermissionCode,
	lock: boolean,
) {
	const query = db
		.select({ userId: userPermissionGrants.userId })
		.from(userPermissionGrants)
		.where(
			and(
				eq(userPermissionGrants.userId, userId),
				eq(userPermissionGrants.permissionCode, permissionCode),
				isNull(userPermissionGrants.revokedAt),
			),
		);
	const [grant] = await (lock ? query.for("share") : query);
	return Boolean(grant);
}

export async function canManageCleanDormPeriods(
	db: Database | DatabaseTransaction,
	identity: ActiveIdentity | null | undefined,
	lock = false,
) {
	const state = adaptifPermissionState(identity, false);
	if (state.intrinsic || !state.eligibleForGrant || !identity)
		return state.effective;
	return hasPermissionGrant(
		db,
		identity.userId,
		"CLEAN_DORM_PERIOD_MANAGE",
		lock,
	);
}

async function isDtPic(
	db: Database | DatabaseTransaction,
	identity: ActiveIdentity | null | undefined,
	lock: boolean,
) {
	return (
		identity != null &&
		adaptifPermissionState(identity, false).eligibleForGrant &&
		(await hasPermissionGrant(db, identity.userId, "DT_MANAGE", lock))
	);
}

export async function readDtMemberScope(
	db: Database | DatabaseTransaction,
	identity: ActiveIdentity | null | undefined,
	lock = false,
) {
	return dtMemberScope(identity, await isDtPic(db, identity, lock));
}

/** Tulisan memanggilnya dengan `lock` supaya izin PIC tidak dicabut di tengah transaksi. */
export async function canOperateDtAttendance(
	db: Database | DatabaseTransaction,
	identity: ActiveIdentity | null | undefined,
	lock = false,
) {
	return canManageDtAttendance(identity, await isDtPic(db, identity, lock));
}

// Read-only counterpart for consistent reports; write authorization still uses live locks.
export async function readOperationalIdentity(
	db: Database | DatabaseTransaction,
	userId: string,
) {
	const identity = await getActiveIdentity(db, userId);
	if (!identity || requiresPasswordChange(identity)) return null;
	if (
		identity.actor === "SR" &&
		!(await readActiveSrDirectory(db, false, userId)).candidates.length
	)
		return null;
	return identity;
}

// Trusted report queries: callers authorize access; historical membership is not an active directory.
export async function readSrPeriod(
	db: Database | DatabaseTransaction,
	periodId: string,
) {
	const [period] = await db
		.select({
			id: srPeriods.id,
			name: srPeriods.name,
			startsOn: srPeriods.startsOn,
			endsOn: srPeriods.endsOn,
		})
		.from(srPeriods)
		.where(eq(srPeriods.id, periodId));
	return period ?? null;
}

export async function readSrPeriodRoster(
	db: Database | DatabaseTransaction,
	periodId: string,
) {
	return db
		.select({
			userId: user.id,
			nim: user.username,
			name: user.name,
			currentDepartmentCode: srProfiles.departmentCode,
			currentDepartmentName: departments.name,
			currentBuildingCode: buildings.code,
			currentBuildingName: buildings.name,
		})
		.from(srPeriodMemberships)
		.innerJoin(srProfiles, eq(srProfiles.userId, srPeriodMemberships.userId))
		.innerJoin(userProfiles, eq(userProfiles.userId, srProfiles.userId))
		.innerJoin(user, eq(user.id, srProfiles.userId))
		.leftJoin(departments, eq(departments.code, srProfiles.departmentCode))
		.leftJoin(buildings, eq(buildings.id, srProfiles.buildingId))
		.where(
			and(
				eq(srPeriodMemberships.periodId, periodId),
				eq(userProfiles.actor, "SR"),
			),
		)
		.orderBy(asc(user.username), asc(user.id));
}

export async function readSrPeriodEvaluationRoster(
	db: Database | DatabaseTransaction,
	periodId: string,
) {
	return db
		.select({
			userId: user.id,
			nim: user.username,
			name: user.name,
			isActive: userProfiles.isActive,
			currentDepartmentCode: srProfiles.departmentCode,
			currentDepartmentName: departments.name,
			currentPositionCode: srProfiles.positionCode,
			currentBuildingCode: buildings.code,
			currentBuildingName: buildings.name,
		})
		.from(srPeriodMemberships)
		.innerJoin(srProfiles, eq(srProfiles.userId, srPeriodMemberships.userId))
		.innerJoin(userProfiles, eq(userProfiles.userId, srProfiles.userId))
		.innerJoin(user, eq(user.id, srProfiles.userId))
		.leftJoin(departments, eq(departments.code, srProfiles.departmentCode))
		.leftJoin(buildings, eq(buildings.id, srProfiles.buildingId))
		.where(
			and(
				eq(srPeriodMemberships.periodId, periodId),
				eq(userProfiles.actor, "SR"),
			),
		)
		.orderBy(asc(user.username), asc(user.id));
}

// Reporting options only; account-period administration retains its own SUPERADMIN gate.
export async function readScoringPeriods(db: Database | DatabaseTransaction) {
	return db
		.select({
			periodId: srPeriods.id,
			name: srPeriods.name,
			startsOn: srPeriods.startsOn,
			endsOn: srPeriods.endsOn,
		})
		.from(srPeriods)
		.orderBy(asc(srPeriods.startsOn), asc(srPeriods.id));
}

// Active SR tenure covering today (WIB) for automatic evaluation period derivation (A-9).
export async function readActiveSrPeriod(
	db: Database | DatabaseTransaction,
	todayIso?: string,
) {
	const todayExpr = todayIso
		? sql`${todayIso}::date`
		: sql`(now() AT TIME ZONE 'Asia/Jakarta')::date`;
	const [period] = await db
		.select({
			id: srPeriods.id,
			name: srPeriods.name,
			startsOn: srPeriods.startsOn,
			endsOn: srPeriods.endsOn,
		})
		.from(srPeriods)
		.where(
			and(lte(srPeriods.startsOn, todayExpr), gte(srPeriods.endsOn, todayExpr)),
		)
		.orderBy(desc(srPeriods.startsOn), desc(srPeriods.id))
		.limit(1);
	return period ?? null;
}

// Lock only the target's live identity/assignment/reference rows during check-in.
// Regular SR may scan with initial credentials; privileged SR retain the live gate.
export async function getCheckInSr(
	db: Database | DatabaseTransaction,
	userId: string,
) {
	const { candidates } = await readActiveSrDirectory(db, true, userId);
	const candidate = candidates[0];
	if (!candidate) return null;
	const grants = await db
		.select({ userId: systemPrivileges.userId })
		.from(systemPrivileges)
		.where(
			and(
				eq(systemPrivileges.userId, userId),
				eq(systemPrivileges.privilegeCode, "SUPERADMIN"),
			),
		)
		.for("share");
	return requiresPasswordChange({
		actor: "SR",
		mustChangePassword: candidate.mustChangePassword,
		passwordResetRequired: candidate.passwordResetRequired,
		isSuperadmin: grants.length > 0,
	})
		? null
		: candidate;
}

// Call after event/session locks: reload eligible identity and the latest explicit grant.
// Share-lock a present grant so its revocation cannot commit during an authorized write.
export async function getLiveOperationalIdentity(
	tx: DatabaseTransaction,
	userId: string,
): Promise<ActiveIdentity | null> {
	const [profile] = await tx
		.select({ userId: userProfiles.userId })
		.from(userProfiles)
		.where(eq(userProfiles.userId, userId))
		.for("share");
	if (!profile) return null;
	await tx
		.select({ userId: user.id })
		.from(user)
		.where(eq(user.id, userId))
		.for("share");
	await tx
		.select({ userId: systemPrivileges.userId })
		.from(systemPrivileges)
		.where(
			and(
				eq(systemPrivileges.userId, userId),
				eq(systemPrivileges.privilegeCode, "SUPERADMIN"),
			),
		)
		.for("share");
	const identity = await getActiveIdentity(tx, userId);
	if (!identity || requiresPasswordChange(identity)) return null;
	if (identity.actor === "SR" && !(await getActiveSrCandidate(tx, userId)))
		return null;
	return identity;
}

/**
 * Satu transaksi dengan identitas yang dibaca ulang dari database. Bacaan memakai
 * snapshot baca-saja; tulisan mengunci identitas sampai transaksinya selesai.
 */
export function authorizedTransaction<T>(
	db: Database,
	userId: string,
	allowed: (identity: ActiveIdentity) => boolean,
	run: (tx: DatabaseTransaction, identity: ActiveIdentity) => Promise<T>,
	{ write = false } = {},
) {
	return db.transaction(
		async (tx) => {
			const identity = await (write
				? getLiveOperationalIdentity(tx, userId)
				: readOperationalIdentity(tx, userId));
			if (!identity || !allowed(identity))
				throw new TRPCError({
					code: "FORBIDDEN",
					message: "LAPORAN_BUKAN_HAK",
				});
			return run(tx, identity);
		},
		write
			? undefined
			: { isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

// The caller supplies a fresh backend identity. Writes call this after live
// identity/event/session locks, with a row SHARE lock held until commit.
export async function canManageManualAttendance(
	db: Database | DatabaseTransaction,
	identity: ActiveIdentity | null | undefined,
	lock = false,
) {
	if (canManageInternalAttendanceManually(identity)) return true;
	if (!identity || !eligibleForManualGrant(identity)) return false;
	const query = db
		.select({ userId: userPermissionGrants.userId })
		.from(userPermissionGrants)
		.where(
			and(
				eq(userPermissionGrants.userId, identity.userId),
				eq(userPermissionGrants.permissionCode, "ATTENDANCE_MANUAL_MANAGE"),
				isNull(userPermissionGrants.revokedAt),
			),
		);
	const rows = await (lock ? query.for("share") : query);
	return rows.length > 0;
}

export async function canManageManualEvaluation(
	db: Database | DatabaseTransaction,
	identity: ActiveIdentity | null | undefined,
	lock = false,
) {
	if (canManageInternalAttendanceManually(identity)) return true;
	if (!identity || !eligibleForManualGrant(identity)) return false;
	const query = db
		.select({ userId: userPermissionGrants.userId })
		.from(userPermissionGrants)
		.where(
			and(
				eq(userPermissionGrants.userId, identity.userId),
				eq(userPermissionGrants.permissionCode, "EVALUATION_MANUAL_MANAGE"),
				isNull(userPermissionGrants.revokedAt),
			),
		);
	const rows = await (lock ? query.for("share") : query);
	return rows.length > 0;
}

export async function canManageEvaluationSetup(
	db: Database | DatabaseTransaction,
	identity: ActiveIdentity | null | undefined,
	lock = false,
) {
	if (canManageInternalAttendanceManually(identity)) return true;
	if (!identity || !eligibleForEvaluationSetupGrant(identity)) return false;
	const query = db
		.select({ userId: userPermissionGrants.userId })
		.from(userPermissionGrants)
		.where(
			and(
				eq(userPermissionGrants.userId, identity.userId),
				eq(userPermissionGrants.permissionCode, "EVALUATION_SETUP_MANAGE"),
				isNull(userPermissionGrants.revokedAt),
			),
		);
	const rows = await (lock ? query.for("share") : query);
	return rows.length > 0;
}

// Manual insertion needs an active eligible target, not completion of their first login.
export async function getActiveSrCandidate(
	db: Database | DatabaseTransaction,
	userId: string,
) {
	const { candidates } = await readActiveSrDirectory(db, true, userId);
	return candidates[0] ?? null;
}
export type SrCandidate = {
	userId: string;
	nim: string;
	name: string;
	departmentCode: string;
	positionCode: string;
	buildingId: string;
	buildingCode: string;
	buildingName: string;
};

// Trusted server read contract for already-authorized audit/Broadcast consumers.
// Include inactive/archived accounts: historical author names remain readable.
export async function getUserDisplayNames(
	db: Database | DatabaseTransaction,
	userIds: readonly string[],
): Promise<Map<string, string>> {
	if (!userIds.length) return new Map();
	const rows = await db
		.select({ userId: user.id, name: user.name })
		.from(user)
		.where(inArray(user.id, [...new Set(userIds)]));
	return new Map(rows.map((row) => [row.userId, row.name]));
}

/** Nama beserta jabatan, untuk layar yang menampilkan siapa pengirimnya. */
export async function getUserRoles(
	db: Database | DatabaseTransaction,
	userIds: readonly string[],
) {
	const rows = await db
		.select({
			userId: user.id,
			name: user.name,
			actor: userProfiles.actor,
			departmentCode: srProfiles.departmentCode,
			positionCode: srProfiles.positionCode,
			isSuperadmin: sql<boolean>`${systemPrivileges.userId} IS NOT NULL`,
		})
		.from(user)
		.innerJoin(userProfiles, eq(userProfiles.userId, user.id))
		.leftJoin(srProfiles, eq(srProfiles.userId, user.id))
		.leftJoin(
			systemPrivileges,
			and(
				eq(systemPrivileges.userId, user.id),
				eq(systemPrivileges.privilegeCode, "SUPERADMIN"),
			),
		)
		.where(inArray(user.id, [...new Set(userIds)]));
	return new Map(rows.map((row) => [row.userId, row]));
}

export async function getActiveDepartments(db: Database | DatabaseTransaction) {
	return db
		.select({ code: departments.code, name: departments.name })
		.from(departments)
		.where(eq(departments.isActive, true))
		.orderBy(asc(departments.code));
}

export async function getMemberIdentities(
	db: Database | DatabaseTransaction,
	userIds: readonly string[],
) {
	if (!userIds.length) return [];
	return db
		.select({
			userId: user.id,
			name: user.name,
			nim: user.username,
			actor: userProfiles.actor,
			isActive: userProfiles.isActive,
		})
		.from(user)
		.innerJoin(userProfiles, eq(userProfiles.userId, user.id))
		.where(inArray(user.id, [...new Set(userIds)]));
}

export type {
	ActiveDtIdentity,
	ActiveIdentity,
	ActiveSrIdentity,
} from "@resora/auth/sr-access";
export {
	issueTemporaryPassword,
	requireAuthConfig,
} from "./accounts/account-credentials";
export {
	deactivateDtAccount,
	getDtAccounts,
	saveDtAccount,
} from "./accounts/account-dt";

// Read-only aggregate for institutional oversight. Counts only: no names, NIM or
// contact data leave Identity (Ditmawa field policy, FR-01/FR-02).
/** Jumlah SR dan ketua tiap departemen pada satu masa jabatan, tanpa nama. */
export async function readPeriodOrganization(
	db: Database | DatabaseTransaction,
	periodId: string,
) {
	const [activeDepartments, members] = await Promise.all([
		getActiveDepartments(db),
		db
			.select({
				departmentCode: srProfiles.departmentCode,
				positionCode: srProfiles.positionCode,
			})
			.from(srPeriodMemberships)
			.innerJoin(srProfiles, eq(srProfiles.userId, srPeriodMemberships.userId))
			.innerJoin(userProfiles, eq(userProfiles.userId, srProfiles.userId))
			.where(
				and(
					eq(srPeriodMemberships.periodId, periodId),
					eq(userProfiles.actor, "SR"),
				),
			),
	]);
	return {
		total: members.length,
		departments: activeDepartments.map((department) => {
			const own = members.filter(
				(member) => member.departmentCode === department.code,
			);
			return {
				...department,
				members: own.length,
				leaders: own.filter(({ positionCode }) =>
					["KETUM", "KADEP"].includes(positionCode ?? ""),
				).length,
			};
		}),
	};
}

// Canonical building slug shared by /api/v1/public/cms/buildings and /api/v1/public/cms/senior-residents.
export function toPublicBuildingSlug(code: string) {
	const normalized = code
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
	return `gedung-${normalized || "unknown"}`;
}

// One-way, domain-separated hash of internal userId: stable across renames and period
// transitions while never exposing NIM, raw userId, or sequential index IDs.
export function deriveStablePublicSrSlug(userId: string) {
	const digest = createHash("sha256")
		.update(`resora:public-sr-slug:v1:${userId}`)
		.digest("hex")
		.slice(0, 12);
	return `sr-${digest}`;
}

export type ActiveSrPeriodSummary = {
	id: string;
	name: string;
	startsOn: string;
	endsOn: string;
};

export function selectAuthoritativeCurrentSrPeriod<
	T extends ActiveSrPeriodSummary,
>(activePeriods: readonly T[]): { period: T | null; overlappingCount: number } {
	if (!activePeriods.length) return { period: null, overlappingCount: 0 };
	if (activePeriods.length === 1) {
		return { period: activePeriods[0] ?? null, overlappingCount: 0 };
	}
	const sorted = [...activePeriods].sort(
		(a, b) =>
			b.startsOn.localeCompare(a.startsOn) ||
			b.endsOn.localeCompare(a.endsOn) ||
			a.id.localeCompare(b.id),
	);
	return {
		period: sorted[0] ?? null,
		overlappingCount: activePeriods.length,
	};
}

export type PublicCurrentSrRosterItem = {
	slug: string;
	name: string;
	role: string;
	departmentCode: string;
	positionCode: string;
	buildingCode: string;
	buildingSlug: string;
	buildingName: string;
	periodLabel: string;
};

// Public-safe current-period active SR roster for CMS /api/v1/public/cms/senior-residents.
// Uses Asia/Jakarta inclusive calendar dates and strictly omits NIM, userId, email,
// phone, room, password flags, and inactive/previous-period records.
export async function getPublicCurrentSrRoster(
	db: Database | DatabaseTransaction,
): Promise<{
	periodLabel: string | null;
	overlappingPeriodCount: number;
	items: PublicCurrentSrRosterItem[];
}> {
	const jakartaToday = sql`(CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta')::date`;
	const activePeriods = await db
		.select({
			id: srPeriods.id,
			name: srPeriods.name,
			startsOn: srPeriods.startsOn,
			endsOn: srPeriods.endsOn,
		})
		.from(srPeriods)
		.where(
			and(
				sql`${srPeriods.startsOn} <= ${jakartaToday}`,
				sql`${srPeriods.endsOn} >= ${jakartaToday}`,
			),
		);
	const { period, overlappingCount } =
		selectAuthoritativeCurrentSrPeriod(activePeriods);
	if (!period) {
		return { periodLabel: null, overlappingPeriodCount: 0, items: [] };
	}
	if (overlappingCount > 1) {
		console.warn("IDENTITY_OVERLAPPING_ACTIVE_SR_PERIODS", {
			overlappingCount,
			selectedPeriodId: period.id,
		});
	}
	const rows = await db
		.select({
			userId: user.id,
			name: user.name,
			departmentCode: srProfiles.departmentCode,
			positionCode: srProfiles.positionCode,
			positionName: positions.name,
			buildingCode: buildings.code,
			buildingName: buildings.name,
		})
		.from(srPeriodMemberships)
		.innerJoin(
			userProfiles,
			eq(userProfiles.userId, srPeriodMemberships.userId),
		)
		.innerJoin(user, eq(user.id, userProfiles.userId))
		.innerJoin(srProfiles, eq(srProfiles.userId, userProfiles.userId))
		.innerJoin(departments, eq(departments.code, srProfiles.departmentCode))
		.innerJoin(positions, eq(positions.code, srProfiles.positionCode))
		.innerJoin(buildings, eq(buildings.id, srProfiles.buildingId))
		.where(
			and(
				eq(srPeriodMemberships.periodId, period.id),
				eq(userProfiles.actor, "SR"),
				eq(userProfiles.isActive, true),
				eq(departments.isActive, true),
				eq(positions.isActive, true),
				eq(buildings.isActive, true),
			),
		);
	const periodLabel = period.name.trim();
	const items: PublicCurrentSrRosterItem[] = [];
	for (const row of rows) {
		if (!isValidSrAssignment(row.departmentCode, row.positionCode)) continue;
		const name = row.name.trim();
		const role = row.positionName.trim();
		const buildingName = row.buildingName.trim();
		if (!name || !role || !buildingName || !periodLabel) continue;
		items.push({
			slug: deriveStablePublicSrSlug(row.userId),
			name,
			role,
			departmentCode: row.departmentCode,
			positionCode: row.positionCode,
			buildingCode: row.buildingCode,
			buildingSlug: toPublicBuildingSlug(row.buildingCode),
			buildingName,
			periodLabel,
		});
	}
	return { periodLabel, overlappingPeriodCount: overlappingCount, items };
}

export { jakartaToday } from "./identity-card";
