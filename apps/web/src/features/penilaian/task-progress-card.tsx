"use client";

import { useQuery } from "@tanstack/react-query";
import { trpc } from "@/utils/trpc";

/** Hitung tugas penilaian rekan (kegiatan + departemen) untuk satu periode. */
export function useTaskProgress(
	evaluationPeriodId: string,
	canEvaluateDepartment: boolean,
) {
	const eventTasksQuery = useQuery({
		...trpc.penilaian.myEventTasks.queryOptions({ evaluationPeriodId }),
		enabled: Boolean(evaluationPeriodId),
		retry: false,
	});
	const deptTasksQuery = useQuery({
		...trpc.penilaian.myDepartmentTasks.queryOptions({ evaluationPeriodId }),
		enabled: Boolean(evaluationPeriodId) && canEvaluateDepartment,
		retry: false,
	});

	let total = 0;
	let done = 0;
	for (const task of eventTasksQuery.data ?? []) {
		total += task.targets.length;
		done += task.targets.filter((t) => Boolean(t.submission)).length;
	}
	if (canEvaluateDepartment) {
		for (const target of deptTasksQuery.data?.targets ?? []) {
			total += 1;
			if (target.submission || target.filledByOther) done += 1;
		}
	}
	return {
		total,
		done,
		pending: total - done,
		isLoading:
			eventTasksQuery.isLoading ||
			(canEvaluateDepartment && deptTasksQuery.isLoading),
	};
}
