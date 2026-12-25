import {
	getActiveIdentity,
	requiresPasswordChange,
} from "@resora/auth/sr-access";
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
	archiveAccount,
	createAccount,
	createDitmawaAccount,
	resetAccountPassword,
} from "./accounts/account-admin";
import {
	accountIdSchema,
	archiveAccountSchema,
	createAccountSchema,
	createDitmawaAccountSchema,
} from "./accounts/account-admin.schema";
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
	canManageCleanDormPeriods,
	canManageCms,
	canManageEvaluationSetup,
	canManageManualAttendance,
	canManageManualEvaluation,
	isValidSrAssignment,
	readBuildingDirectory,
	readDtMemberScope,
} from "./identity.public";
import { identityCardTokenSchema } from "./identity-card";
import {
	canAccessDailyLog,
	canAccessDormOperations,
	canManageAnnouncement,
	canManageAspiration,
	canManageBroadcast,
	canManageCommittee,
	canManageEventScoring,
	canManageInternalEvent,
	canOperateGeneralActivity,
	canReadAttendancePoints,
	canSubmitAspiration,
	canWriteDailyLog,
	hasSuperadminPrivilege,
} from "./identity-policy";
import {
	changeMyPhoto,
	changePhotoSchema,
	readMyProfile,
	readProfilePhotos,
	verifyIdentityCard,
} from "./identity-profile";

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
	archiveAccount: protectedProcedure
		.input(archiveAccountSchema)
		.mutation(({ ctx, input }) => archiveAccount(ctx.db, ctx.identity, input)),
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
		.input(accountIdSchema)
		.mutation(({ ctx, input }) =>
			resetAccountPassword(ctx.db, ctx.identity, ctx.authConfig, input),
		),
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
	myProfile: protectedProcedure.query(({ ctx }) =>
		readMyProfile(ctx.db, ctx.storage, ctx.authConfig, ctx.identity),
	),
	profilePhotos: protectedProcedure.query(({ ctx }) =>
		readProfilePhotos(ctx.db, ctx.storage),
	),
	changePhoto: protectedProcedure
		.input(changePhotoSchema)
		.mutation(({ ctx, input }) =>
			changeMyPhoto(ctx.db, ctx.storage, ctx.identity, input),
		),
	verifyCard: publicProcedure
		.input(identityCardTokenSchema)
		.query(({ ctx, input }) =>
			verifyIdentityCard(ctx.db, ctx.storage, ctx.authConfig, input.kode),
		),
	session: publicProcedure.query(async ({ ctx }) => {
		if (!ctx.session) return null;
		const identity = await (ctx.loadIdentity?.() ??
			getActiveIdentity(ctx.db, ctx.session.user.id));
		if (!identity) return null;
		const [canSetupEvaluation, canManageCleanPeriod, buildingDirectory] =
			await Promise.all([
				canManageEvaluationSetup(ctx.db, identity),
				canManageCleanDormPeriods(ctx.db, identity),
				readBuildingDirectory(ctx.db),
			]);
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
			buildingCode:
				identity.actor === "SR"
					? (buildingDirectory.get(identity.buildingId)?.code ?? null)
					: null,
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
			dtMemberScope: await readDtMemberScope(ctx.db, identity),
			canManageCms: canManageCms(identity),
			canSubmitAspiration: canSubmitAspiration(identity),
			canManageAspiration: canManageAspiration(identity),
			canAccessDailyLog: canAccessDailyLog(identity),
			canWriteDailyLog: canWriteDailyLog(identity),
			canManageAnnouncement: canManageAnnouncement(identity),
			canAccessRooms: canAccessDormOperations(identity),
			canManageCleanPeriod,
			isSuperadmin: hasSuperadminPrivilege(identity),
		};
	}),
});
