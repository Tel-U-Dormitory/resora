import type { Database } from "@resora/db";
import { user } from "@resora/db/schema/auth";
import { dtMemberships } from "@resora/db/schema/dt";
import {
	buildings,
	srProfiles,
	systemPrivileges,
	userProfiles,
} from "@resora/db/schema/identity";
import { srTenureStatus } from "@resora/db/sr-tenure";
import { and, desc, eq, gte, lte, sql } from "drizzle-orm";

// Read current identity on every request; a session is not an active-account claim.
export async function getActiveIdentity(
	database: Pick<Database, "select">,
	userId: string,
) {
	const [profile] = await database
		.select({
			userId: userProfiles.userId,
			actor: userProfiles.actor,
			tenureStatus: srTenureStatus(userProfiles.userId),
			isActive: userProfiles.isActive,
			mustChangePassword: userProfiles.mustChangePassword,
			passwordResetRequired: userProfiles.passwordResetRequired,
			nim: user.username,
			departmentCode: srProfiles.departmentCode,
			positionCode: srProfiles.positionCode,
			buildingId: srProfiles.buildingId,
			srUserId: srProfiles.userId,
			isSuperadmin: sql<boolean>`${systemPrivileges.userId} IS NOT NULL`,
		})
		.from(userProfiles)
		.leftJoin(srProfiles, eq(srProfiles.userId, userProfiles.userId))
		.innerJoin(user, eq(user.id, userProfiles.userId))
		.leftJoin(
			systemPrivileges,
			and(
				eq(systemPrivileges.userId, userProfiles.userId),
				eq(systemPrivileges.privilegeCode, "SUPERADMIN"),
			),
		)
		.where(eq(userProfiles.userId, userId));
	if (!profile?.isActive || !profile.nim?.trim()) return null;
	const common = {
		userId: profile.userId,
		isActive: profile.isActive as boolean,
		mustChangePassword: profile.mustChangePassword,
		...(profile.passwordResetRequired
			? { passwordResetRequired: true as const }
			: {}),
	};
	if (
		profile.actor === "SR" &&
		profile.tenureStatus === "ACTIVE" &&
		profile.departmentCode &&
		profile.positionCode &&
		profile.buildingId
	)
		return {
			...common,
			actor: "SR" as const,
			nim: profile.nim,
			departmentCode: profile.departmentCode,
			positionCode: profile.positionCode,
			buildingId: profile.buildingId,
			isSuperadmin: profile.isSuperadmin,
		};
	if (
		profile.actor === "SYSTEM_ADMIN" &&
		profile.isSuperadmin &&
		!profile.srUserId
	)
		return {
			...common,
			actor: "SYSTEM_ADMIN" as const,
			username: profile.nim,
			isSuperadmin: true as const,
		};
	// Ditmawa is an external institutional reviewer: no SR profile, no privilege.
	// Resource scope and field access are decided by the dashboard policy, not here.
	if (profile.actor === "DITMAWA" && !profile.srUserId && !profile.isSuperadmin)
		return {
			...common,
			actor: "DITMAWA" as const,
			nim: profile.nim,
			isSuperadmin: false as const,
		};
	if (profile.actor === "DT" && !profile.srUserId) {
		const today = sql`(statement_timestamp() AT TIME ZONE 'Asia/Jakarta')::date`;
		const [activeDt] = await database
			.select({
				membershipId: dtMemberships.id,
				periodName: dtMemberships.periodName,
				startsOn: dtMemberships.startsOn,
				endsOn: dtMemberships.endsOn,
				departmentCode: dtMemberships.departmentCode,
				buildingId: dtMemberships.buildingId,
				buildingCode: buildings.code,
				buildingName: buildings.name,
				workProgram: dtMemberships.workProgram,
			})
			.from(dtMemberships)
			.leftJoin(buildings, eq(buildings.id, dtMemberships.buildingId))
			.where(
				and(
					eq(dtMemberships.userId, profile.userId),
					eq(dtMemberships.status, "ACTIVE"),
					lte(dtMemberships.startsOn, today),
					gte(dtMemberships.endsOn, today),
				),
			)
			.limit(1);
		if (activeDt?.startsOn && activeDt.endsOn) {
			return {
				...common,
				actor: "DT" as const,
				nim: profile.nim,
				isSuperadmin: false as const,
				membershipId: activeDt.membershipId,
				periodName: activeDt.periodName,
				startsOn: activeDt.startsOn,
				endsOn: activeDt.endsOn,
				departmentCode: activeDt.departmentCode,
				buildingId: activeDt.buildingId,
				buildingCode: activeDt.buildingCode ?? null,
				buildingName: activeDt.buildingName ?? null,
				workProgram: activeDt.workProgram,
			};
		}
	}
	return null;
}

// Participant-only contract remains separate from operational authentication.
export async function getActiveSr(
	database: Pick<Database, "select">,
	userId: string,
) {
	const identity = await getActiveIdentity(database, userId);
	return identity?.actor === "SR" ? identity : null;
}

export type ActiveIdentity = NonNullable<
	Awaited<ReturnType<typeof getActiveIdentity>>
>;

export type ActiveSrIdentity = NonNullable<
	Awaited<ReturnType<typeof getActiveSr>>
>;

export type ActiveDtIdentity = Extract<ActiveIdentity, { actor: "DT" }>;

export type ActiveDitmawaIdentity = Extract<
	ActiveIdentity,
	{ actor: "DITMAWA" }
>;

// Preserve the stored flag; privileged and external-reviewer (Ditmawa) accounts must rotate before access.
export function requiresPasswordChange(
	identity: Pick<
		ActiveIdentity,
		"actor" | "mustChangePassword" | "isSuperadmin"
	> & { passwordResetRequired?: boolean },
) {
	return (
		identity.passwordResetRequired === true ||
		(identity.mustChangePassword &&
			(identity.actor === "SYSTEM_ADMIN" ||
				identity.actor === "DITMAWA" ||
				identity.isSuperadmin === true))
	);
}

// Called only after credentials have been verified; never reveal tenure for an unknown/wrong password.
export async function getSrTenureStatus(
	database: Pick<Database, "select">,
	userId: string,
) {
	const [row] = await database
		.select({ status: srTenureStatus(userProfiles.userId) })
		.from(userProfiles)
		.where(and(eq(userProfiles.userId, userId), eq(userProfiles.actor, "SR")));
	return row?.status ?? null;
}

export type DtAccessStatus =
	| "ACTIVE"
	| "CANDIDATE"
	| "SCHEDULED"
	| "EXPIRED"
	| "INACTIVE";

// Called only after credentials have been verified to give accurate DT lifecycle feedback.
export async function getDtAccessStatus(
	database: Pick<Database, "select">,
	userId: string,
): Promise<DtAccessStatus | null> {
	const [profile] = await database
		.select({ isActive: userProfiles.isActive })
		.from(userProfiles)
		.where(and(eq(userProfiles.userId, userId), eq(userProfiles.actor, "DT")));
	if (!profile) return null;
	if (!profile.isActive) return "INACTIVE";
	const todayResult = await database
		.select({
			today: sql<string>`(statement_timestamp() AT TIME ZONE 'Asia/Jakarta')::date::text`,
		})
		.from(userProfiles)
		.where(eq(userProfiles.userId, userId))
		.limit(1);
	const today = todayResult[0]?.today ?? "";
	const memberships = await database
		.select({
			status: dtMemberships.status,
			startsOn: dtMemberships.startsOn,
			endsOn: dtMemberships.endsOn,
		})
		.from(dtMemberships)
		.where(eq(dtMemberships.userId, userId))
		.orderBy(desc(dtMemberships.createdAt));
	if (!memberships.length) return "INACTIVE";
	if (
		memberships.some(
			(row) =>
				row.status === "ACTIVE" &&
				row.startsOn !== null &&
				row.endsOn !== null &&
				row.startsOn <= today &&
				row.endsOn >= today,
		)
	)
		return "ACTIVE";
	if (
		memberships.some(
			(row) =>
				row.status === "ACTIVE" &&
				row.startsOn !== null &&
				row.startsOn > today,
		)
	)
		return "SCHEDULED";
	if (memberships.some((row) => row.status === "CANDIDATE")) return "CANDIDATE";
	if (
		memberships.some(
			(row) =>
				row.status === "ENDED" ||
				row.status === "ARCHIVED" ||
				(row.status === "ACTIVE" && row.endsOn !== null && row.endsOn < today),
		)
	)
		return "EXPIRED";
	return "INACTIVE";
}
