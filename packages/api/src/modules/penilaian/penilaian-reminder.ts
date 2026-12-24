import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import { evaluationPeriods } from "@resora/db/schema/penilaian";
import { and, eq } from "drizzle-orm";
import { jakartaDate } from "../../utils/date";
import { getPenilaianCapabilities } from "./penilaian-periods.service";
import {
	listMyDepartmentEvaluationTasks,
	listMyEventEvaluationTasks,
} from "./penilaian-scoring.service";

/** Penilaian yang belum diisi pengguna pada periode berjalan, dengan tenggat terdekatnya. */
export async function readPendingEvaluations(
	db: Database,
	me: ActiveIdentity,
	now: Date,
) {
	if (me.actor !== "SR") return null;
	const [period] = await db
		.select({ id: evaluationPeriods.id, endsOn: evaluationPeriods.endsOn })
		.from(evaluationPeriods)
		.where(
			and(
				eq(evaluationPeriods.isActive, true),
				eq(evaluationPeriods.status, "OPEN"),
			),
		)
		.limit(1);
	if (!period) return null;
	const input = { evaluationPeriodId: period.id };
	const can = await getPenilaianCapabilities(db, me);
	const events = can.isSr
		? (await listMyEventEvaluationTasks(db, me, input)).filter(
				(task) =>
					task.canSubmit && task.targets.some((target) => !target.submission),
			)
		: [];
	const department = can.canEvaluateDepartment
		? await listMyDepartmentEvaluationTasks(db, me, input)
		: null;
	const departmentPending = Boolean(
		department?.canSubmit &&
			department.targets.some(
				(target) => !target.submission && !target.filledByOther,
			),
	);
	const total = events.length + Number(departmentPending);
	if (!total) return null;
	const today = jakartaDate(now);
	const deadline = [
		period.endsOn,
		...events.map(
			(task) =>
				task.evaluationClosesAt &&
				jakartaDate(new Date(task.evaluationClosesAt)),
		),
	]
		.filter((date) => typeof date === "string")
		.filter((date) => date >= today)
		.sort()[0];
	return { total, deadline: deadline ?? null };
}
