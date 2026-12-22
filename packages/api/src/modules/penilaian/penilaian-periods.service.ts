import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import {
	DEFAULT_EVALUATION_RULES_CONFIG,
	DEFAULT_EVALUATION_WEIGHTS_CONFIG,
	evaluationAttendanceFallbacks,
	evaluationAudits,
	evaluationPeriods,
} from "@resora/db/schema/penilaian";
import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";
import type { z } from "zod";
import {
	canManageEvaluationSetup,
	canManageManualEvaluation,
	getLiveOperationalIdentity,
	readActiveSrPeriod,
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
	invalidateAllPeriodRecapCache,
	invalidatePeriodRecapCache,
} from "./penilaian-cache";
import {
	canManagePeriodGovernance,
	canManageRoutineEvaluation,
	canOpenEvaluationRevision,
	canReadPenilaianModule,
	canViewCommentsAndEvaluatorIdentity,
	canViewFinalAllMembers,
	canViewPreFinalResults,
	isActiveValidSr,
	isCustomEvaluationWeights,
	isIntiMember,
	isKadepHco,
	isStructuralKadep,
	jakartaTodayIso,
	splitSrPeriodIntoQuarters,
} from "./penilaian-policy";
import { autoLockLastDay } from "./penilaian-schedule";

function fail(
	code: "FORBIDDEN" | "NOT_FOUND" | "BAD_REQUEST" | "CONFLICT",
	message: string,
): never {
	throw new TRPCError({ code, message });
}

function buildQuarterSchedules(startsOn: string, endsOn: string) {
	return evaluationSchedulesSchema.parse({
		annualEvent: {
			startsOn,
			endsOn,
			cadenceNote: "Evaluasi setiap 3 bulan",
		},
		monthlyEvent: {
			startsOn,
			endsOn,
			cadenceNote: "Evaluasi setiap 3 bulan",
		},
		weeklyEvent: {
			startsOn,
			endsOn,
			cadenceNote: "Evaluasi setiap 2 minggu",
		},
		department: {
			startsOn,
			endsOn,
			cadenceNote: "Evaluasi setiap 3 bulan",
		},
		gform: {
			startsOn,
			endsOn,
			cadenceNote: "Evaluasi setiap 3 bulan",
		},
		external: {
			startsOn,
			endsOn,
			cadenceNote: "Mengikuti jadwal triwulan (opsional)",
		},
	});
}

/**
 * A-9: Idempotent automatic active period derivation.
 * If no evaluation period is active, derives 4 quarterly periods from the active
 * SR tenure period (sr_periods) and activates the quarter covering today (WIB),
 * audited as SYSTEM (actorUserId = null).
 */
export async function ensureActiveEvaluationPeriod(
	db: Database,
	options?: { today?: string },
) {
	const existingActive = await db.transaction(
		async (tx) => {
			const [active] = await tx
				.select()
				.from(evaluationPeriods)
				.where(eq(evaluationPeriods.isActive, true))
				.limit(1);
			return active ?? null;
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
	if (existingActive) return existingActive;

	const today = options?.today ?? jakartaTodayIso();

	return db.transaction(async (tx) => {
		await tx.execute(
			sql`SELECT pg_advisory_xact_lock(hashtext('resora:penilaian-period-admin'))`,
		);
		const [active] = await tx
			.select()
			.from(evaluationPeriods)
			.where(eq(evaluationPeriods.isActive, true))
			.limit(1);
		if (active) return active;

		const srPeriod = await readActiveSrPeriod(tx, today);
		if (!srPeriod) return null;

		const existingForSr = await tx
			.select()
			.from(evaluationPeriods)
			.where(eq(evaluationPeriods.srPeriodId, srPeriod.id))
			.orderBy(
				asc(evaluationPeriods.quarterNumber),
				asc(evaluationPeriods.startsOn),
				asc(evaluationPeriods.createdAt),
			);

		if (existingForSr.length > 0) {
			const covering =
				existingForSr.find(
					(p) =>
						p.startsOn !== null &&
						p.endsOn !== null &&
						p.startsOn <= today &&
						today <= p.endsOn,
				) ?? existingForSr[0]!;
			const [activated] = await tx
				.update(evaluationPeriods)
				.set({ isActive: true })
				.where(eq(evaluationPeriods.id, covering.id))
				.returning();
			if (activated) {
				await tx.insert(evaluationAudits).values({
					evaluationPeriodId: activated.id,
					entityType: "PERIOD",
					entityId: activated.id,
					actorUserId: null,
					action: "PERIOD_AUTO_ACTIVATED",
					reason: `Aktivasi otomatis periode evaluasi oleh SYSTEM (${activated.name})`,
					beforeState: { isActive: false },
					afterState: {
						actor: "SYSTEM",
						isActive: true,
						today,
						configVersion: activated.configVersion,
					},
				});
			}
			return activated ?? covering;
		}

		const plan = splitSrPeriodIntoQuarters(
			srPeriod.startsOn,
			srPeriod.endsOn,
			srPeriod.name,
		);
		const coveringIndex = plan.findIndex(
			(q) => q.startsOn <= today && today <= q.endsOn,
		);
		const activeIndex = coveringIndex >= 0 ? coveringIndex : 0;

		const existingByName = new Set(
			(
				await tx
					.select({ name: evaluationPeriods.name })
					.from(evaluationPeriods)
					.where(
						inArray(
							evaluationPeriods.name,
							plan.map((q) => q.name),
						),
					)
			).map((r) => r.name),
		);

		let activePeriod: typeof evaluationPeriods.$inferSelect | null = null;
		for (let i = 0; i < plan.length; i++) {
			const q = plan[i]!;
			if (existingByName.has(q.name)) continue;
			const isActive = i === activeIndex;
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
					configVersion: 1,
					isActive,
					schedules: buildQuarterSchedules(q.startsOn, q.endsOn),
					weightsConfig: DEFAULT_EVALUATION_WEIGHTS_CONFIG,
					evaluatorRulesConfig: DEFAULT_EVALUATION_RULES_CONFIG,
					sidakMaxPoints: 10,
					performanceThreshold: null,
					createdByUserId: null,
				})
				.returning();
			if (!created) continue;
			if (isActive) activePeriod = created;
			await tx.insert(evaluationAudits).values({
				evaluationPeriodId: created.id,
				entityType: "PERIOD",
				entityId: created.id,
				actorUserId: null,
				action: "PERIOD_AUTO_GENERATED",
				reason: `Pembuatan otomatis periode triwulan oleh SYSTEM (${q.name})`,
				beforeState: null,
				afterState: {
					actor: "SYSTEM",
					srPeriodId: created.srPeriodId,
					name: created.name,
					quarterNumber: created.quarterNumber,
					startsOn: created.startsOn,
					endsOn: created.endsOn,
					isActive: created.isActive,
					configVersion: created.configVersion,
					weightsConfig: created.weightsConfig,
				},
			});
		}

		return activePeriod;
	});
}

export async function listSrTenureOptions(
	db: Database,
	identity: ActiveIdentity,
) {
	if (
		!canManageRoutineEvaluation(identity) &&
		!(await canManageEvaluationSetup(db, identity))
	)
		fail("FORBIDDEN", "HCO_REQUIRED");
	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			const allowed =
				canManageRoutineEvaluation(live) ||
				(await canManageEvaluationSetup(tx, live));
			if (!allowed) fail("FORBIDDEN", "HCO_REQUIRED");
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

	const readRows = () =>
		db.transaction(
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
						configVersion: evaluationPeriods.configVersion,
						isActive: evaluationPeriods.isActive,
						schedules: evaluationPeriods.schedules,
						lockSchedule: evaluationPeriods.lockSchedule,
						finalizedByUserId: evaluationPeriods.finalizedByUserId,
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
				return { canSeePreFinal, rows, tenures: await readScoringPeriods(tx) };
			},
			{ isolationLevel: "repeatable read", accessMode: "read only" },
		);

	let result = await readRows();
	if (!result.rows.some((row) => row.isActive)) {
		const ensured = await ensureActiveEvaluationPeriod(db);
		if (ensured) {
			result = await readRows();
		}
	}

	const tenureById = new Map(result.tenures.map((t) => [t.periodId, t]));
	const rows = result.rows.map((row) => ({
		...row,
		// Older periods may lack dates; they then span their whole SR tenure.
		startsOn: row.startsOn ?? tenureById.get(row.srPeriodId)?.startsOn ?? null,
		endsOn: row.endsOn ?? tenureById.get(row.srPeriodId)?.endsOn ?? null,
	}));
	return rows.map(({ finalizedByUserId, ...row }) => ({
		...row,
		/** Last day evaluators can still submit; null when locking is manual. */
		autoLockLastDay: autoLockLastDay(row),
		lockedBySystem: row.status === "FINAL" && finalizedByUserId === null,
		configVersion: row.configVersion ?? 1,
		isFinalized: row.status === "FINAL",
		isLocked: row.status === "FINAL",
		isCustomWeights: isCustomEvaluationWeights(row.weightsConfig),
		// Hide internal REVISING state from non-HCO/Inti/KADEP roles.
		visibleStatus:
			result.canSeePreFinal || row.status === "FINAL"
				? row.status
				: ("BELUM_FINAL" as const),
	}));
}

export async function createEvaluationPeriod(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof createEvaluationPeriodSchema>,
) {
	if (
		!canManagePeriodGovernance(identity) &&
		!(await canManageEvaluationSetup(db, identity)) &&
		!(await canManageManualEvaluation(db, identity))
	)
		fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");
	const data = createEvaluationPeriodSchema.parse(input);
	const schedules = evaluationSchedulesSchema.parse(data.schedules ?? {});

	const created = await db.transaction(async (tx) => {
		await tx.execute(
			sql`SELECT pg_advisory_xact_lock(hashtext('resora:penilaian-period-admin'))`,
		);
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		const allowed =
			canManagePeriodGovernance(live) ||
			(await canManageEvaluationSetup(tx, live, true)) ||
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
		const weightsConfig =
			data.weightsConfig ?? DEFAULT_EVALUATION_WEIGHTS_CONFIG;
		const evaluatorRulesConfig =
			data.evaluatorRulesConfig ?? DEFAULT_EVALUATION_RULES_CONFIG;

		const [row] = await tx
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
				configVersion: 1,
				isActive: data.isActive,
				schedules,
				weightsConfig,
				evaluatorRulesConfig,
				sidakMaxPoints: data.sidakMaxPoints,
				performanceThreshold: data.performanceThreshold,
				createdByUserId: identity.userId,
			})
			.returning();
		if (!row)
			throw new TRPCError({
				code: "INTERNAL_SERVER_ERROR",
				message: "EVALUATION_PERIOD_CREATE_FAILED",
			});

		await tx.insert(evaluationAudits).values({
			evaluationPeriodId: row.id,
			entityType: "PERIOD",
			entityId: row.id,
			actorUserId: identity.userId,
			action: "PERIOD_CREATED",
			reason: "Pembuatan periode evaluasi SR baru",
			beforeState: null,
			afterState: {
				srPeriodId: row.srPeriodId,
				name: row.name,
				periodKind: row.periodKind,
				quarterNumber: row.quarterNumber,
				startsOn: row.startsOn,
				endsOn: row.endsOn,
				isActive: row.isActive,
				configVersion: row.configVersion ?? 1,
				weightsConfig: row.weightsConfig,
				sidakMaxPoints: row.sidakMaxPoints,
				performanceThreshold: row.performanceThreshold,
			},
		});

		return row;
	});
	invalidateAllPeriodRecapCache();
	return created;
}

export async function generateQuarterlyPeriods(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof generateQuarterlyPeriodsSchema>,
) {
	if (
		!canManagePeriodGovernance(identity) &&
		!(await canManageEvaluationSetup(db, identity)) &&
		!(await canManageManualEvaluation(db, identity))
	)
		fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");
	const data = generateQuarterlyPeriodsSchema.parse(input);

	const result = await db.transaction(async (tx) => {
		await tx.execute(
			sql`SELECT pg_advisory_xact_lock(hashtext('resora:penilaian-period-admin'))`,
		);
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		const allowed =
			canManagePeriodGovernance(live) ||
			(await canManageEvaluationSetup(tx, live, true)) ||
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

		const weightsConfig =
			data.weightsConfig ?? DEFAULT_EVALUATION_WEIGHTS_CONFIG;
		const evaluatorRulesConfig =
			data.evaluatorRulesConfig ?? DEFAULT_EVALUATION_RULES_CONFIG;
		const createdRows = [];

		for (let i = 0; i < plan.length; i++) {
			const q = plan[i]!;
			const schedules = buildQuarterSchedules(q.startsOn, q.endsOn);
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
					configVersion: 1,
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
					configVersion: created.configVersion ?? 1,
					weightsConfig: created.weightsConfig,
				},
			});
		}

		return { createdCount: createdRows.length, periods: createdRows };
	});
	invalidateAllPeriodRecapCache();
	return result;
}

export async function updateEvaluationPeriodConfig(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof updateEvaluationPeriodConfigSchema>,
) {
	if (
		!canManagePeriodGovernance(identity) &&
		!(await canManageEvaluationSetup(db, identity)) &&
		!(await canManageManualEvaluation(db, identity))
	)
		fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");
	const data = updateEvaluationPeriodConfigSchema.parse(input);

	const updated = await db.transaction(async (tx) => {
		await tx.execute(
			sql`SELECT pg_advisory_xact_lock(hashtext('resora:penilaian-period-admin'))`,
		);
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		const allowed =
			canManagePeriodGovernance(live) ||
			(await canManageEvaluationSetup(tx, live, true)) ||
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
		const nextLockSchedule = data.lockSchedule ?? period.lockSchedule;
		const nextWeights = data.weightsConfig ?? period.weightsConfig;
		const nextRules = data.evaluatorRulesConfig ?? period.evaluatorRulesConfig;
		const prevConfigVersion = period.configVersion ?? 1;
		const nextConfigVersion = prevConfigVersion + 1;

		const [row] = await tx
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
				lockSchedule: nextLockSchedule,
				weightsConfig: nextWeights,
				evaluatorRulesConfig: nextRules,
				configVersion: nextConfigVersion,
			})
			.where(eq(evaluationPeriods.id, period.id))
			.returning();

		// Fallback Sidak rows store their points, so rescale them to the new maximum.
		if (nextSidakMax !== period.sidakMaxPoints)
			await tx
				.update(evaluationAttendanceFallbacks)
				.set({
					earnedPoints: sql`round((${evaluationAttendanceFallbacks.earnedPoints} / ${evaluationAttendanceFallbacks.maxPoints} * ${nextSidakMax}::double precision)::numeric, 6)`,
					maxPoints: nextSidakMax,
				})
				.where(
					and(
						eq(evaluationAttendanceFallbacks.evaluationPeriodId, period.id),
						eq(evaluationAttendanceFallbacks.activityType, "SIDAK"),
					),
				);

		await tx.insert(evaluationAudits).values({
			evaluationPeriodId: period.id,
			entityType: "PERIOD",
			entityId: period.id,
			actorUserId: identity.userId,
			action: "PERIOD_CONFIG_UPDATED",
			reason: data.reason,
			beforeState: {
				configVersion: prevConfigVersion,
				name: period.name,
				periodKind: period.periodKind,
				quarterNumber: period.quarterNumber,
				startsOn: period.startsOn,
				endsOn: period.endsOn,
				sidakMaxPoints: period.sidakMaxPoints,
				performanceThreshold: period.performanceThreshold,
				schedules: period.schedules,
				lockSchedule: period.lockSchedule,
				weightsConfig: period.weightsConfig,
				evaluatorRulesConfig: period.evaluatorRulesConfig,
			},
			afterState: {
				configVersion: nextConfigVersion,
				name: nextName,
				periodKind: nextPeriodKind,
				quarterNumber: nextQuarterNumber,
				startsOn: nextStartsOn,
				endsOn: nextEndsOn,
				sidakMaxPoints: nextSidakMax,
				performanceThreshold: nextThreshold,
				schedules: nextSchedules,
				lockSchedule: nextLockSchedule,
				weightsConfig: nextWeights,
				evaluatorRulesConfig: nextRules,
			},
		});

		return row;
	});
	invalidatePeriodRecapCache(data.evaluationPeriodId);
	return updated;
}

export async function setActiveEvaluationPeriod(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof setActiveEvaluationPeriodSchema>,
) {
	if (
		!canManagePeriodGovernance(identity) &&
		!(await canManageEvaluationSetup(db, identity))
	)
		fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");
	const data = setActiveEvaluationPeriodSchema.parse(input);

	const updated = await db.transaction(async (tx) => {
		await tx.execute(
			sql`SELECT pg_advisory_xact_lock(hashtext('resora:penilaian-period-admin'))`,
		);
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		const allowed =
			canManagePeriodGovernance(live) ||
			(await canManageEvaluationSetup(tx, live, true));
		if (!allowed) fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");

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

		const [row] = await tx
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

		return row;
	});
	invalidateAllPeriodRecapCache();
	return updated;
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

			const [hasSetupGrant, hasManualGrant] = await Promise.all([
				canManageEvaluationSetup(tx, live),
				canManageManualEvaluation(tx, live),
			]);
			return {
				canAccessModule: canReadPenilaianModule(live),
				canManageGovernance:
					canManagePeriodGovernance(live, hasSetupGrant) || hasManualGrant,
				canManageEvaluationSetup: hasSetupGrant,
				canManageManualEvaluation: hasManualGrant,
				canManageRoutine: canManageRoutineEvaluation(live),
				canViewPreFinal: canViewPreFinalResults(live),
				canViewAllFinal: canViewFinalAllMembers(live),
				canViewComments: canViewCommentsAndEvaluatorIdentity(live),
				canOpenRevision: canOpenEvaluationRevision(live),
				canDelegateSetup: canOpenEvaluationRevision(live),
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
