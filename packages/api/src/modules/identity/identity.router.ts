import {
	getActiveIdentity,
	requiresPasswordChange,
} from "@resora/auth/sr-access";
import { user } from "@resora/db/schema/auth";
import {
	buildings,
	departments,
	positions,
	srProfiles,
} from "@resora/db/schema/identity";
import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { protectedProcedure, publicProcedure, router } from "../../index";
import {
	accountPermissions,
	accountPermissionsSchema,
	getPermissionCatalog,
	setAccountPermission,
	setAccountPermissionSchema,
} from "./account-permissions";
import {
	accountReferences,
	createAccount,
	listAccounts,
	maintainAccount,
	resetAccountPassword,
} from "./accounts/account-admin";
import {
	archiveAccountSchema,
	createAccountSchema,
	listAccountsSchema,
	resetAccountPasswordSchema,
	updateAccountSchema,
} from "./accounts/account-admin.schema";
import {
	createDitmawaAccount,
	createDitmawaAccountSchema,
	resetDitmawaPassword,
	resetDitmawaPasswordSchema,
} from "./accounts/account-ditmawa";
import {
	assignPeriod,
	createPeriod,
	extendPeriod,
	listPeriods,
} from "./accounts/account-period";
import {
	assignPeriodSchema,
	createPeriodSchema,
	extendPeriodSchema,
} from "./accounts/account-period.schema";
import {
	canAccessPersonalSr,
	canManageCms,
	canManageDt,
	canManageEvaluationSetup,
	canManageManualAttendance,
	canManageManualEvaluation,
	isValidSrAssignment,
} from "./identity.public";
import { getMyIdentityCard } from "./identity-card";
import {
	canAccessDailyLog,
	canManageAspiration,
	canManageBroadcast,
	canManageCommittee,
	canManageEventScoring,
	canManageInternalEvent,
	canOperateGeneralActivity,
	canReadAttendancePoints,
	canSubmitAspiration,
	canWriteDailyLog,
	dailyLogOversight,
	hasSuperadminPrivilege,
} from "./identity-policy";

export const identityRouter = router({
	permissionCatalog: protectedProcedure
		.input(z.void())
		.query(({ ctx }) => getPermissionCatalog(ctx.db, ctx.identity)),
	accountPermissions: protectedProcedure
		.input(accountPermissionsSchema)
		.query(({ ctx, input }) => accountPermissions(ctx.db, ctx.identity, input)),
	setAccountPermission: protectedProcedure
		.input(setAccountPermissionSchema)
		.mutation(({ ctx, input }) =>
			setAccountPermission(ctx.db, ctx.identity, input),
		),
	updateAccount: protectedProcedure
		.input(updateAccountSchema)
		.mutation(({ ctx, input }) => maintainAccount(ctx.db, ctx.identity, input)),
	archiveAccount: protectedProcedure
		.input(archiveAccountSchema)
		.mutation(({ ctx, input }) =>
			maintainAccount(ctx.db, ctx.identity, input, true),
		),
	listPeriods: protectedProcedure.query(({ ctx }) =>
		listPeriods(ctx.db, ctx.identity),
	),
	createPeriod: protectedProcedure
		.input(createPeriodSchema)
		.mutation(({ ctx, input }) => createPeriod(ctx.db, ctx.identity, input)),
	extendPeriod: protectedProcedure
		.input(extendPeriodSchema)
		.mutation(({ ctx, input }) => extendPeriod(ctx.db, ctx.identity, input)),
	assignPeriod: protectedProcedure
		.input(assignPeriodSchema)
		.mutation(({ ctx, input }) => assignPeriod(ctx.db, ctx.identity, input)),
	resetAccountPassword: protectedProcedure
		.input(resetAccountPasswordSchema)
		.mutation(({ ctx, input }) =>
			resetAccountPassword(ctx.db, ctx.identity, ctx.authConfig, input),
		),
	accountSnapshot: protectedProcedure.query(({ ctx }) =>
		listAccounts(ctx.db, ctx.identity, {}, true),
	),
	listAccounts: protectedProcedure
		.input(listAccountsSchema)
		.query(({ ctx, input }) => listAccounts(ctx.db, ctx.identity, input)),
	accountReferences: protectedProcedure.query(({ ctx }) =>
		accountReferences(ctx.db, ctx.identity),
	),
	createAccount: protectedProcedure
		.input(createAccountSchema)
		.mutation(({ ctx, input }) =>
			createAccount(ctx.db, ctx.identity, ctx.authConfig, input),
		),
	createDitmawaAccount: protectedProcedure
		.input(createDitmawaAccountSchema)
		.mutation(({ ctx, input }) =>
			createDitmawaAccount(ctx.db, ctx.identity, ctx.authConfig, input),
		),
	resetDitmawaPassword: protectedProcedure
		.input(resetDitmawaPasswordSchema)
		.mutation(({ ctx, input }) =>
			resetDitmawaPassword(ctx.db, ctx.identity, ctx.authConfig, input),
		),
	identityCard: protectedProcedure.query(({ ctx }) =>
		getMyIdentityCard(ctx.identity, ctx.authConfig),
	),
	profile: protectedProcedure.query(async ({ ctx }) => {
		if (ctx.identity.actor === "DITMAWA") {
			const [profile] = await ctx.db
				.select({ name: user.name, email: user.email })
				.from(user)
				.where(eq(user.id, ctx.session.user.id));
			if (!profile)
				throw new TRPCError({
					code: "UNAUTHORIZED",
					message: "Authentication required",
				});
			return {
				...profile,
				actor: "DITMAWA" as const,
				username: ctx.identity.nim,
				isActive: ctx.identity.isActive,
			};
		}
		if (ctx.identity.actor === "SYSTEM_ADMIN") {
			const [profile] = await ctx.db
				.select({ name: user.name, email: user.email })
				.from(user)
				.where(eq(user.id, ctx.identity.userId));
			if (!profile) throw new TRPCError({ code: "UNAUTHORIZED" });
			return {
				...profile,
				actor: "SYSTEM_ADMIN" as const,
				username: ctx.identity.username,
				isActive: ctx.identity.isActive,
			};
		}
		if (ctx.identity.actor === "DT") {
			const [profile] = await ctx.db
				.select({ name: user.name, email: user.email })
				.from(user)
				.where(eq(user.id, ctx.identity.userId));
			if (!profile) throw new TRPCError({ code: "UNAUTHORIZED" });
			return {
				...profile,
				actor: "DT" as const,
				nim: ctx.identity.nim,
				isActive: ctx.identity.isActive,
				periodName: ctx.identity.periodName,
				startsOn: ctx.identity.startsOn,
				endsOn: ctx.identity.endsOn,
				building: ctx.identity.buildingName ?? null,
				workProgram: ctx.identity.workProgram ?? null,
			};
		}
		const [profile] = await ctx.db
			.select({
				name: user.name,
				email: user.email,
				department: departments.name,
				position: positions.name,
				building: buildings.name,
			})
			.from(user)
			.innerJoin(srProfiles, eq(srProfiles.userId, user.id))
			.leftJoin(departments, eq(departments.code, srProfiles.departmentCode))
			.leftJoin(positions, eq(positions.code, srProfiles.positionCode))
			.leftJoin(buildings, eq(buildings.id, srProfiles.buildingId))
			.where(eq(user.id, ctx.session.user.id));
		if (!profile)
			throw new TRPCError({
				code: "UNAUTHORIZED",
				message: "Authentication required",
			});
		return {
			...profile,
			actor: "SR" as const,
			nim: ctx.identity.nim,
			isActive: ctx.identity.isActive,
		};
	}),
	session: publicProcedure.query(async ({ ctx }) => {
		if (!ctx.session) return null;
		const identity = await (ctx.loadIdentity?.() ??
			getActiveIdentity(ctx.db, ctx.session.user.id));
		if (!identity) return null;
		const canSetupEvaluation = await canManageEvaluationSetup(ctx.db, identity);
		return {
			userId: identity.userId,
			...(identity.actor === "SR"
				? { actor: "SR" as const, nim: identity.nim }
				: identity.actor === "DT"
					? { actor: "DT" as const, nim: identity.nim }
					: identity.actor === "DITMAWA"
						? { actor: "DITMAWA" as const, nim: identity.nim }
						: {
								actor: "SYSTEM_ADMIN" as const,
								username: identity.username,
							}),
			mustChangePassword: identity.mustChangePassword,
			requiresPasswordChange: requiresPasswordChange(identity),
			name: ctx.session.user.name,
			departmentCode: identity.actor === "SR" ? identity.departmentCode : null,
			positionCode: identity.actor === "SR" ? identity.positionCode : null,
			buildingId: identity.actor === "SR" ? identity.buildingId : null,
			dtMembership:
				identity.actor === "DT"
					? {
							membershipId: identity.membershipId,
							periodName: identity.periodName,
							startsOn: identity.startsOn,
							endsOn: identity.endsOn,
							buildingCode: identity.buildingCode,
							buildingName: identity.buildingName,
							workProgram: identity.workProgram,
						}
					: null,
			canAccessPenilaianWorkspace:
				hasSuperadminPrivilege(identity) ||
				canSetupEvaluation ||
				(canAccessPersonalSr(identity) &&
					isValidSrAssignment(identity.departmentCode, identity.positionCode) &&
					(identity.departmentCode === "HCO" ||
						identity.departmentCode === "INTI" ||
						identity.positionCode === "KADEP")),
			canManageEvaluationSetup: canSetupEvaluation,
			canManageInternalEvents: canManageInternalEvent(identity),
			canManageBroadcast: canManageBroadcast(identity),
			canManageCommittee: canManageCommittee(identity),
			canManageCommitteePositions: await canManageManualEvaluation(
				ctx.db,
				identity,
			),
			canManageEventScoring: canManageEventScoring(identity),
			canReadAttendancePoints: canReadAttendancePoints(identity),
			canManageInternalAttendanceManually: await canManageManualAttendance(
				ctx.db,
				identity,
			),
			canOperateGeneralActivity: canOperateGeneralActivity(identity),
			canManageDt: canManageDt(identity),
			canManageCms: canManageCms(identity),
			canSubmitAspiration: canSubmitAspiration(identity),
			canManageAspiration: canManageAspiration(identity),
			canAccessDailyLog: canAccessDailyLog(identity),
			canWriteDailyLog: canWriteDailyLog(identity),
			canOverseeDailyLog: dailyLogOversight(identity) !== null,
			isSuperadmin: hasSuperadminPrivilege(identity),
		};
	}),
});
