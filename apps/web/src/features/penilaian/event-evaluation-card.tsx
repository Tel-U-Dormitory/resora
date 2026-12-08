"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ListMessage, ListSkeleton, StatusDot } from "@/components/native/list";
import { trpc } from "@/utils/trpc";
import { PenilaianSurface } from "./penilaian-shared";
import {
	type IndicatorDraft,
	TargetEvaluationList,
} from "./penilaian-target-list";
import {
	eventLockMessage,
	formatTargetSubtitle,
	penilaianErrorMessage,
} from "./penilaian-ui";

const categoryLabels: Record<string, string> = {
	ANNUAL: "Event Tahunan (25%)",
	MONTHLY: "Event Bulanan (10%)",
	WEEKLY: "Event Mingguan (10%)",
};

export function EventEvaluationCard({ eventId }: { eventId: string }) {
	const queryClient = useQueryClient();
	const [drafts, setDrafts] = useState<Record<string, IndicatorDraft>>({});

	const taskQuery = useQuery({
		...trpc.penilaian.eventEvaluationTask.queryOptions({ eventId }),
		enabled: Boolean(eventId),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const submitEvent = useMutation({
		...trpc.penilaian.submitEventScore.mutationOptions(),
		onSuccess: () => {
			toast.success("Penilaian rekan event berhasil dikirim.");
			void queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
			});
		},
		onError: (err) => {
			toast.error(penilaianErrorMessage(err));
		},
	});

	if (taskQuery.isLoading) {
		return <ListSkeleton rows={3} label="Memuat tugas penilaian rekan…" />;
	}
	if (taskQuery.error) {
		return (
			<ListMessage
				alert
				title="Tugas penilaian gagal dimuat"
				description={penilaianErrorMessage(taskQuery.error)}
			/>
		);
	}
	if (!taskQuery.data?.isEvaluatable) return null;

	const task = taskQuery.data;
	if (!task.targets.length) return null;

	const doneCount = task.targets.filter((t) => Boolean(t.submission)).length;

	return (
		<PenilaianSurface className="space-y-4">
			<div className="flex flex-wrap items-start justify-between gap-2">
				<div className="min-w-0 space-y-0.5">
					<h3 className="text-foreground text-subtitle">
						Penilaian Rekan Event
					</h3>
					<p className="font-normal text-caption text-text-secondary">
						{categoryLabels[task.category] ?? task.category}
						{task.isMandatory ? " · Wajib" : ""} · {doneCount}/
						{task.targets.length} rekan dinilai
					</p>
				</div>
				{!task.canSubmit && (
					<StatusDot tone={task.eventEnded ? "success" : "neutral"}>
						{task.eventEnded ? "Terkunci (Final)" : "Belum dibuka"}
					</StatusDot>
				)}
			</div>

			<TargetEvaluationList
				idPrefix={`ev-detail-${eventId}`}
				targets={task.targets.map((target) => ({
					userId: target.userId,
					name: target.name,
					nim: target.nim,
					subtitle: formatTargetSubtitle({
						departmentCode: target.departmentCode,
						committeeDivision: target.committeeDivision,
						committeePosition: target.committeePosition,
						fallbackLabel: "Peserta Event",
					}),
					submission: target.submission,
				}))}
				canSubmit={task.canSubmit}
				isPending={submitEvent.isPending}
				drafts={drafts}
				onDraftChange={(userId, next) =>
					setDrafts((prev) => ({
						...prev,
						[userId]: next,
					}))
				}
				onSubmit={(userId, scores) =>
					submitEvent.mutateAsync({
						evaluationPeriodId: task.evaluationPeriodId,
						periodEventId: task.periodEventId,
						targetUserId: userId,
						...scores,
					})
				}
				lockedMessage={eventLockMessage(task)}
				submitLabel="Kirim Nilai Event"
				commentPlaceholder="Catatan kinerja opsional (dilihat HCO & SUPERADMIN)"
				emptyMessage="Tidak ada target penilaian pada event ini."
			/>
		</PenilaianSurface>
	);
}
