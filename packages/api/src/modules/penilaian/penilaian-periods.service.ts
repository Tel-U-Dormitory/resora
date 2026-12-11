import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import {
	DEFAULT_EVALUATION_RULES_CONFIG,
	DEFAULT_EVALUATION_WEIGHTS_CONFIG,
	evaluationAudits,
	evaluationPeriods,
} from "@resora/db/schema/penilaian";
import { TRPCError } from "@trpc/server";
import { desc, eq, inArray, ne, sql } from "drizzle-orm";
import type { z } from "zod";
import {
	canManageManualEvaluation,
	getLiveOperationalIdentity,
	readOperationalIdentity,
	readScoringPeriods,
	readSrPeriod,
} from "../identity/identity.public";
import {
	createEvaluationPeriodSchema,
	evaluationSchedulesSchema,
	generateQuarterlyPeriodsSchema,
	setActiveEvaluationPeriodSchema,
	updateEvaluationPeriodConfigSchema,
} from "./penilaian.contracts";
import {
	canApprovePointTransaction,
	canManagePeriodGovernance,
	canManageRoutineEvaluation,
	canProposePointTransaction,
	canReadPenilaianModule,
	canViewCommentsAndEvaluatorIdentity,
	canViewFinalAllMembers,
	canViewPreFinalResults,
	isActiveValidSr,
	isCustomEvaluationWeights,
	isIntiMember,
	isKadepHco,
	isStructuralKadep,
	splitSrPeriodIntoQuarters,
} from "./penilaian-policy";

function fail(
	code: "FORBIDDEN" | "NOT_FOUND" | "BAD_REQUEST" | "CONFLICT",
	message: string,
): never {
	throw new TRPCError({ code, message });
}

/** Pedoman §2: component weights are fixed and cannot be customised per period. */
function assertPedomanWeights(
	weights: Parameters<typeof isCustomEvaluationWeights>[0],
) {
	if (isCustomEvaluationWeights(weights))
		fail("BAD_REQUEST", "EVALUATION_WEIGHTS_LOCKED");
}

export async function listSrTenureOptions(
	db: Database,
	identity: ActiveIdentity,
) {
	if (!canManageRoutineEvaluation(identity)) fail("FORBIDDEN", "HCO_REQUIRED");
	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (!canManageRoutineEvaluation(live)) fail("FORBIDDEN", "HCO_REQUIRED");
			return readScoringPeriods(tx);
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export async function listEvaluationPeriods(
	db: Database,
	identity: ActiveIdentity,
) {
	if (!canReadPenilaianModule(identity))
		fail("FORBIDDEN", "EVALUATION_ACCESS_DENIED");
	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (!canReadPenilaianModule(live))
				fail("FORBIDDEN", "EVALUATION_ACCESS_DENIED");
			const canSeePreFinal = canViewPreFinalResults(live);
			const rows = await tx
				.select({
					id: evaluationPeriods.id,
					srPeriodId: evaluationPeriods.srPeriodId,
					name: evaluationPeriods.name,
					periodKind: evaluationPeriods.periodKind,
					quarterNumber: evaluationPeriods.quarterNumber,
					startsOn: evaluationPeriods.startsOn,
					endsOn: evaluationPeriods.endsOn,
					status: evaluationPeriods.status,
					version: evaluationPeriods.version,
					isActive: evaluationPeriods.isActive,
					schedules: evaluationPeriods.schedules,
					weightsConfig: evaluationPeriods.weightsConfig,
					evaluatorRulesConfig: evaluationPeriods.evaluatorRulesConfig,
					sidakMaxPoints: evaluationPeriods.sidakMaxPoints,
					performanceThreshold: evaluationPeriods.performanceThreshold,
					finalizedAt: evaluationPeriods.finalizedAt,
					createdAt: evaluationPeriods.createdAt,
				})
				.from(evaluationPeriods)
				.orderBy(
					desc(evaluationPeriods.isActive),
					desc(evaluationPeriods.createdAt),
				);

			return rows.map((row) => ({
				...row,
				isFinalized: row.status === "FINAL",
				isCustomWeights: isCustomEvaluationWeights(row.weightsConfig),
				// Hide internal REVISING state from non-HCO/Inti roles.
				visibleStatus:
					canSeePreFinal || row.status === "FINAL"
						? row.status
						: ("BELUM_FINAL" as const),
			}));
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export async function createEvaluationPeriod(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof createEvaluationPeriodSchema>,
) {
	if (
		!canManagePeriodGovernance(identity) &&
		!(await canManageManualEvaluation(db, identity))
	)
		fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");
	const data = createEvaluationPeriodSchema.parse(input);
	const schedules = evaluationSchedulesSchema.parse(data.schedules ?? {});

	return db.transaction(async (tx) => {
		await tx.execute(
			sql`SELECT pg_advisory_xact_lock(hashtext('resora:penilaian-period-admin'))`,
		);
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		const allowed =
			canManagePeriodGovernance(live) ||
			(await canManageManualEvaluation(tx, live, true));
		if (!allowed) fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");

		const srPeriod = await readSrPeriod(tx, data.srPeriodId);
		if (!srPeriod) fail("NOT_FOUND", "SR_PERIOD_NOT_FOUND");

		const [duplicate] = await tx
			.select({ id: evaluationPeriods.id })
			.from(evaluationPeriods)
			.where(eq(evaluationPeriods.name, data.name));
		if (duplicate) fail("CONFLICT", "EVALUATION_PERIOD_NAME_EXISTS");

		if (data.isActive) {
			await tx
				.update(evaluationPeriods)
				.set({ isActive: false })
				.where(eq(evaluationPeriods.isActive, true));
		}

		const startsOn = data.startsOn ?? srPeriod.startsOn;
		const endsOn = data.endsOn ?? srPeriod.endsOn;
		assertPedomanWeights(data.weightsConfig);
		const weightsConfig = DEFAULT_EVALUATION_WEIGHTS_CONFIG;
		const evaluatorRulesConfig =
			data.evaluatorRulesConfig ?? DEFAULT_EVALUATION_RULES_CONFIG;

		const [created] = await tx
			.insert(evaluationPeriods)
			.values({
				srPeriodId: srPeriod.id,
				name: data.name,
				periodKind: data.periodKind,
				quarterNumber: data.quarterNumber,
				startsOn,
				endsOn,
				status: "OPEN",
				version: 1,
				isActive: data.isActive,
				schedules,
				weightsConfig,
				evaluatorRulesConfig,
				sidakMaxPoints: data.sidakMaxPoints,
				performanceThreshold: data.performanceThreshold,
				createdByUserId: identity.userId,
			})
			.returning();
		if (!created)
			throw new TRPCError({
				code: "INTERNAL_SERVER_ERROR",
				message: "EVALUATION_PERIOD_CREATE_FAILED",
			});

		await tx.insert(evaluationAudits).values({
			evaluationPeriodId: created.id,
			entityType: "PERIOD",
			entityId: created.id,
			actorUserId: identity.userId,
			action: "PERIOD_CREATED",
			reason: "Pembuatan periode evaluasi SR baru",
			beforeState: null,
			afterState: {
				srPeriodId: created.srPeriodId,
				name: created.name,
				periodKind: created.periodKind,
				quarterNumber: created.quarterNumber,
				startsOn: created.startsOn,
				endsOn: created.endsOn,
				isActive: created.isActive,
				weightsConfig: created.weightsConfig,
				sidakMaxPoints: created.sidakMaxPoints,
				performanceThreshold: created.performanceThreshold,
			},
		});

		return created;
	});
}

export async function generateQuarterlyPeriods(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof generateQuarterlyPeriodsSchema>,
) {
	if (
		!canManagePeriodGovernance(identity) &&
		!(await canManageManualEvaluation(db, identity))
	)
		fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");
	const data = generateQuarterlyPeriodsSchema.parse(input);

	return db.transaction(async (tx) => {
		await tx.execute(
			sql`SELECT pg_advisory_xact_lock(hashtext('resora:penilaian-period-admin'))`,
		);
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		const allowed =
			canManagePeriodGovernance(live) ||
			(await canManageManualEvaluation(tx, live, true));
		if (!allowed) fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");

		const srPeriod = await readSrPeriod(tx, data.srPeriodId);
		if (!srPeriod) fail("NOT_FOUND", "SR_PERIOD_NOT_FOUND");

		const plan =
			data.quarters ??
			splitSrPeriodIntoQuarters(
				srPeriod.startsOn,
				srPeriod.endsOn,
				srPeriod.name,
			);
		const names = plan.map((q) => q.name);
		const existing = await tx
			.select({ name: evaluationPeriods.name })
			.from(evaluationPeriods)
			.where(inArray(evaluationPeriods.name, names));
		if (existing.length > 0) {
			fail("CONFLICT", "EVALUATION_PERIOD_NAME_EXISTS");
		}

		if (data.setFirstActive) {
			await tx
				.update(evaluationPeriods)
				.set({ isActive: false })
				.where(eq(evaluationPeriods.isActive, true));
		}

		assertPedomanWeights(data.weightsConfig);
		const weightsConfig = DEFAULT_EVALUATION_WEIGHTS_CONFIG;
		const evaluatorRulesConfig =
			data.evaluatorRulesConfig ?? DEFAULT_EVALUATION_RULES_CONFIG;
		const createdRows = [];

		for (let i = 0; i < plan.length; i++) {
			const q = plan[i]!;
			const schedules = evaluationSchedulesSchema.parse({
				annualEvent: {
					startsOn: q.startsOn,
					endsOn: q.endsOn,
					cadenceNote: "Evaluasi setiap 3 bulan",
				},
				monthlyEvent: {
					startsOn: q.startsOn,
					endsOn: q.endsOn,
					cadenceNote: "Evaluasi setiap 3 bulan",
				},
				weeklyEvent: {
					startsOn: q.startsOn,
					endsOn: q.endsOn,
					cadenceNote: "Evaluasi setiap 2 minggu",
				},
				department: {
					startsOn: q.startsOn,
					endsOn: q.endsOn,
					cadenceNote: "Evaluasi setiap 3 bulan",
				},
				gform: {
					startsOn: q.startsOn,
					endsOn: q.endsOn,
					cadenceNote: "Evaluasi setiap 3 bulan",
				},
				external: {
					startsOn: q.startsOn,
					endsOn: q.endsOn,
					cadenceNote: "Mengikuti jadwal triwulan (opsional)",
				},
			});
			const [created] = await tx
				.insert(evaluationPeriods)
				.values({
					srPeriodId: srPeriod.id,
					name: q.name,
					periodKind: "QUARTERLY",
					quarterNumber: q.quarterNumber,
					startsOn: q.startsOn,
					endsOn: q.endsOn,
					status: "OPEN",
					version: 1,
					isActive: data.setFirstActive && i === 0,
					schedules,
					weightsConfig,
					evaluatorRulesConfig,
					sidakMaxPoints: 10,
					performanceThreshold: null,
					createdByUserId: identity.userId,
				})
				.returning();
			if (!created) continue;
			createdRows.push(created);
			await tx.insert(evaluationAudits).values({
				evaluationPeriodId: created.id,
				entityType: "PERIOD",
				entityId: created.id,
				actorUserId: identity.userId,
				action: "PERIOD_GENERATED_QUARTERLY",
				reason: `Generate otomatis periode triwulan (${q.name})`,
				beforeState: null,
				afterState: {
					srPeriodId: created.srPeriodId,
					name: created.name,
					quarterNumber: created.quarterNumber,
					startsOn: created.startsOn,
					endsOn: created.endsOn,
					weightsConfig: created.weightsConfig,
				},
			});
		}

		return { createdCount: createdRows.length, periods: createdRows };
	});
}

export async function updateEvaluationPeriodConfig(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof updateEvaluationPeriodConfigSchema>,
) {
	if (
		!canManagePeriodGovernance(identity) &&
		!(await canManageManualEvaluation(db, identity))
	)
		fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");
	const data = updateEvaluationPeriodConfigSchema.parse(input);

	return db.transaction(async (tx) => {
		await tx.execute(
			sql`SELECT pg_advisory_xact_lock(hashtext('resora:penilaian-period-admin'))`,
		);
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		const allowed =
			canManagePeriodGovernance(live) ||
			(await canManageManualEvaluation(tx, live, true));
		if (!allowed) fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");

		const [period] = await tx
			.select()
			.from(evaluationPeriods)
			.where(eq(evaluationPeriods.id, data.evaluationPeriodId))
			.for("update");
		if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");
		if (period.status === "FINAL")
			fail("CONFLICT", "EVALUATION_PERIOD_FINALIZED");

		if (data.name && data.name !== period.name) {
			const [duplicate] = await tx
				.select({ id: evaluationPeriods.id })
				.from(evaluationPeriods)
				.where(eq(evaluationPeriods.name, data.name));
			if (duplicate) fail("CONFLICT", "EVALUATION_PERIOD_NAME_EXISTS");
		}

		const nextName = data.name ?? period.name;
		const nextPeriodKind = data.periodKind ?? period.periodKind;
		const nextQuarterNumber =
			data.quarterNumber !== undefined
				? data.quarterNumber
				: period.quarterNumber;
		const nextStartsOn =
			data.startsOn !== undefined ? data.startsOn : period.startsOn;
		const nextEndsOn = data.endsOn !== undefined ? data.endsOn : period.endsOn;
		if (
			(nextStartsOn && !nextEndsOn) ||
			(!nextStartsOn && nextEndsOn) ||
			(nextStartsOn && nextEndsOn && nextStartsOn > nextEndsOn)
		) {
			fail("BAD_REQUEST", "EVALUATION_DATE_RANGE_INVALID");
		}
		const nextSidakMax = data.sidakMaxPoints ?? period.sidakMaxPoints;
		const nextThreshold =
			data.performanceThreshold !== undefined
				? data.performanceThreshold
				: period.performanceThreshold;
		const nextSchedules = data.schedules ?? period.schedules;
		assertPedomanWeights(data.weightsConfig);
		const nextWeights = data.weightsConfig ?? period.weightsConfig;
		const nextRules = data.evaluatorRulesConfig ?? period.evaluatorRulesConfig;

		const [updated] = await tx
			.update(evaluationPeriods)
			.set({
				name: nextName,
				periodKind: nextPeriodKind,
				quarterNumber: nextQuarterNumber,
				startsOn: nextStartsOn,
				endsOn: nextEndsOn,
				sidakMaxPoints: nextSidakMax,
				performanceThreshold: nextThreshold,
				schedules: nextSchedules,
				weightsConfig: nextWeights,
				evaluatorRulesConfig: nextRules,
			})
			.where(eq(evaluationPeriods.id, period.id))
			.returning();

		await tx.insert(evaluationAudits).values({
			evaluationPeriodId: period.id,
			entityType: "PERIOD",
			entityId: period.id,
			actorUserId: identity.userId,
			action: "PERIOD_CONFIG_UPDATED",
			reason: data.reason,
			beforeState: {
				name: period.name,
				periodKind: period.periodKind,
				quarterNumber: period.quarterNumber,
				startsOn: period.startsOn,
				endsOn: period.endsOn,
				sidakMaxPoints: period.sidakMaxPoints,
				performanceThreshold: period.performanceThreshold,
				schedules: period.schedules,
				weightsConfig: period.weightsConfig,
				evaluatorRulesConfig: period.evaluatorRulesConfig,
			},
			afterState: {
				name: nextName,
				periodKind: nextPeriodKind,
				quarterNumber: nextQuarterNumber,
				startsOn: nextStartsOn,
				endsOn: nextEndsOn,
				sidakMaxPoints: nextSidakMax,
				performanceThreshold: nextThreshold,
				schedules: nextSchedules,
				weightsConfig: nextWeights,
				evaluatorRulesConfig: nextRules,
			},
		});

		return updated;
	});
}

export async function setActiveEvaluationPeriod(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof setActiveEvaluationPeriodSchema>,
) {
	if (!canManagePeriodGovernance(identity))
		fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");
	const data = setActiveEvaluationPeriodSchema.parse(input);

	return db.transaction(async (tx) => {
		await tx.execute(
			sql`SELECT pg_advisory_xact_lock(hashtext('resora:penilaian-period-admin'))`,
		);
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		if (!canManagePeriodGovernance(live))
			fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");

		const [target] = await tx
			.select()
			.from(evaluationPeriods)
			.where(eq(evaluationPeriods.id, data.evaluationPeriodId))
			.for("update");
		if (!target) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");
		if (target.isActive) return target;

		await tx
			.update(evaluationPeriods)
			.set({ isActive: false })
			.where(ne(evaluationPeriods.id, target.id));

		const [updated] = await tx
			.update(evaluationPeriods)
			.set({ isActive: true })
			.where(eq(evaluationPeriods.id, target.id))
			.returning();

		await tx.insert(evaluationAudits).values({
			evaluationPeriodId: target.id,
			entityType: "PERIOD",
			entityId: target.id,
			actorUserId: identity.userId,
			action: "PERIOD_ACTIVATED",
			reason: "Periode evaluasi ditetapkan sebagai periode aktif",
			beforeState: { isActive: false },
			afterState: { isActive: true },
		});

		return updated;
	});
}

export async function getPenilaianCapabilities(
	db: Database,
	identity: ActiveIdentity,
) {
	if (!canReadPenilaianModule(identity))
		fail("FORBIDDEN", "EVALUATION_ACCESS_DENIED");

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (!live || !canReadPenilaianModule(live))
				fail("FORBIDDEN", "EVALUATION_ACCESS_DENIED");

			const hasManualGrant = await canManageManualEvaluation(tx, live);
			return {
				canAccessModule: canReadPenilaianModule(live),
				canManageGovernance: canManagePeriodGovernance(live) || hasManualGrant,
				canManageManualEvaluation: hasManualGrant,
				canManageRoutine: canManageRoutineEvaluation(live),
				canViewPreFinal: canViewPreFinalResults(live),
				canViewAllFinal: canViewFinalAllMembers(live),
				canViewComments: canViewCommentsAndEvaluatorIdentity(live),
				canProposePoints: canProposePointTransaction(live),
				canApprovePoints: canApprovePointTransaction(live),
				canEvaluateDepartment:
					isStructuralKadep(live) || isIntiMember(live) || isKadepHco(live),
				isSr: isActiveValidSr(live),
				userId: live.userId,
				departmentCode: live.actor === "SR" ? live.departmentCode : null,
				positionCode: live.actor === "SR" ? live.positionCode : null,
			};
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}
