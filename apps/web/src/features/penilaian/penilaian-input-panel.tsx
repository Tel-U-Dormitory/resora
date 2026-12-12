"use client";

import { Select } from "@resora/ui/components/select";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	ArrowLeft,
	CalendarClock,
	CalendarDays,
	ClipboardCheck,
	ClipboardEdit,
	Eye,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	StatusDot,
} from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import {
	DataCard,
	FilterPills,
	PenilaianCallout,
	PenilaianStack,
} from "./penilaian-shared";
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
	ANNUAL: "Tahunan (25%)",
	MONTHLY: "Bulanan (10%)",
	WEEKLY: "Mingguan (10%)",
};

export function PenilaianInputPanel({
	evaluationPeriodId,
	canEvaluateDepartment,
	isKadepHco = false,
}: {
	evaluationPeriodId: string;
	canEvaluateDepartment: boolean;
	isKadepHco?: boolean;
}) {
	const queryClient = useQueryClient();
	const [taskArea, setTaskArea] = useState<"events" | "department">("events");
	const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
	const [quarterNumber, setQuarterNumber] = useState<number>(1);
	const [deptFilter, setDeptFilter] = useState<string>(
		isKadepHco ? "HCO" : "ALL",
	);
	const [eventDrafts, setEventDrafts] = useState<
		Record<string, IndicatorDraft>
	>({});
	const [deptDrafts, setDeptDrafts] = useState<Record<string, IndicatorDraft>>(
		{},
	);

	const openForms = useQuery({
		...trpc.penilaian.forms.myOpenForms.queryOptions(),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const eventTasks = useQuery({
		...trpc.penilaian.myEventTasks.queryOptions({ evaluationPeriodId }),
		enabled: Boolean(evaluationPeriodId),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const departmentTasks = useQuery({
		...trpc.penilaian.myDepartmentTasks.queryOptions({
			evaluationPeriodId,
			quarterNumber,
		}),
		enabled: Boolean(evaluationPeriodId) && canEvaluateDepartment,
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const submitEvent = useMutation({
		...trpc.penilaian.submitEventScore.mutationOptions(),
		onSuccess: () => {
			toast.success("Penilaian event berhasil dikirim.");
			void queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const submitDepartment = useMutation({
		...trpc.penilaian.submitDepartmentScore.mutationOptions(),
		onSuccess: () => {
			toast.success("Penilaian departemen berhasil dikirim.");
			void queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const tasks = eventTasks.data ?? [];
	const selectedTask =
		tasks.find((t) => t.periodEventId === selectedEventId) ?? null;

	// Pedoman §4.1: one department evaluation per SR — targets already filled by
	// another evaluator (e.g. KADEP HCO as substitute) are not shown again.
	const allDeptTargets = departmentTasks.data?.targets ?? [];
	const deptTargets = allDeptTargets.filter((t) => !t.filledByOther);
	const filledByOtherCount = allDeptTargets.length - deptTargets.length;
	const quarterLocked = departmentTasks.data?.quarterLocked ?? false;
	const availableDeptCodes = useMemo(() => {
		const codes = [...new Set(deptTargets.map((t) => t.departmentCode))].sort(
			(a, b) => a.localeCompare(b),
		);
		return codes;
	}, [deptTargets]);

	// Keep filter valid if HCO isn't present in this dataset
	const effectiveDeptFilter =
		deptFilter !== "ALL" && availableDeptCodes.includes(deptFilter)
			? deptFilter
			: "ALL";

	const filteredDeptTargets = deptTargets.filter(
		(t) =>
			effectiveDeptFilter === "ALL" || t.departmentCode === effectiveDeptFilter,
	);

	const pendingEventCount = tasks.reduce(
		(acc, t) => acc + t.targets.filter((target) => !target.submission).length,
		0,
	);
	const primaryDeptPending = deptTargets.filter(
		(t) =>
			!t.submission &&
			(!isKadepHco ||
				!availableDeptCodes.includes("HCO") ||
				t.departmentCode === "HCO"),
	).length;

	// Focused screen when drilling into a single event
	if (selectedTask) {
		const doneCount = selectedTask.targets.filter((t) =>
			Boolean(t.submission),
		).length;
		const draftsByTarget: Record<string, IndicatorDraft> = {};
		for (const t of selectedTask.targets) {
			const d = eventDrafts[`${selectedTask.periodEventId}:${t.userId}`];
			if (d) draftsByTarget[t.userId] = d;
		}
		const lockMsg = eventLockMessage(selectedTask);

		return (
			<PenilaianStack>
				<div className="flex items-center justify-between gap-2">
					<Button
						type="button"
						variant="ghost"
						size="sm"
						leftIcon={<ArrowLeft className="size-4" aria-hidden="true" />}
						onClick={() => setSelectedEventId(null)}
					>
						Kembali ke Daftar Event
					</Button>
					<StatusDot
						tone={
							doneCount >= selectedTask.targets.length
								? "success"
								: selectedTask.canSubmit
									? "warning"
									: "neutral"
						}
					>
						{doneCount}/{selectedTask.targets.length} selesai
					</StatusDot>
				</div>

				{!selectedTask.canSubmit && lockMsg && (
					<PenilaianCallout tone="warning">{lockMsg}</PenilaianCallout>
				)}

				<DataCard
					title={selectedTask.title}
					description={`${categoryLabels[selectedTask.category] ?? selectedTask.category}${selectedTask.isMandatory ? " · Wajib" : ""}${selectedTask.evaluatorRoleLabel ? ` · Peran Anda: ${selectedTask.evaluatorRoleLabel}` : ""} · Skala 0–100`}
				>
					<TargetEvaluationList
						embedded
						idPrefix={`evt-${selectedTask.periodEventId}`}
						targets={selectedTask.targets.map((target) => ({
							userId: target.userId,
							name: target.name,
							nim: target.nim ?? "",
							subtitle: formatTargetSubtitle({
								departmentCode: target.departmentCode,
								committeeDivision: target.committeeDivision,
								committeePosition: target.committeePosition,
								fallbackLabel: "Peserta Event",
							}),
							submission: target.submission,
						}))}
						canSubmit={selectedTask.canSubmit}
						isPending={submitEvent.isPending}
						drafts={draftsByTarget}
						onDraftChange={(userId, next) =>
							setEventDrafts((prev) => ({
								...prev,
								[`${selectedTask.periodEventId}:${userId}`]: next,
							}))
						}
						onSubmit={(userId, scores) =>
							submitEvent.mutateAsync({
								evaluationPeriodId,
								periodEventId: selectedTask.periodEventId,
								targetUserId: userId,
								...scores,
							})
						}
						lockedMessage={lockMsg}
						submitLabel="Kirim Nilai Event"
						commentPlaceholder="Catatan kinerja opsional (dilihat HCO & SUPERADMIN)"
						emptyMessage="Tidak ada target rekan pada event ini."
					/>
				</DataCard>
			</PenilaianStack>
		);
	}

	return (
		<PenilaianStack>
			{/* Open custom forms callout banner */}
			{(openForms.data?.length ?? 0) > 0 && (
				<PenilaianCallout
					tone="primary"
					title={`${openForms.data?.length} Formulir Penilaian Terbuka`}
					action={
						<Link href="/penilaian/isi">
							<Button
								type="button"
								size="sm"
								leftIcon={
									<ClipboardCheck className="size-4" aria-hidden="true" />
								}
							>
								Isi Formulir
							</Button>
						</Link>
					}
				>
					Ada formulir penilaian rekan SR yang sedang dibuka dan menunggu diisi.
				</PenilaianCallout>
			)}

			{/* Clean task area switch (never stack 5 events directly on top of 82 people) */}
			{canEvaluateDepartment && (
				<div>
					<FilterPills
						label="Pilih jenis tugas menilai"
						value={taskArea}
						onChange={setTaskArea}
						options={[
							{
								value: "events",
								label: `Rekan Event (${tasks.length}${pendingEventCount > 0 ? ` · ${pendingEventCount} sisa` : ""})`,
							},
							{
								value: "department",
								label: `Departemen (${primaryDeptPending > 0 ? `${primaryDeptPending} belum` : "Selesai"})`,
							},
						]}
					/>
				</div>
			)}

			{taskArea === "events" && (
				<DataCard
					title="Penilaian Rekan Event"
					tip="Pilih event yang sudah selesai untuk menilai rekan satu kepanitiaan/kegiatan dengan skala 0–100 pada 4 indikator."
				>
					{eventTasks.isLoading ? (
						<div className="p-4 sm:p-5">
							<ListSkeleton rows={3} label="Memuat daftar tugas event…" />
						</div>
					) : eventTasks.error ? (
						<div className="p-4 sm:p-5">
							<ListMessage
								alert
								title="Gagal memuat tugas event"
								description={penilaianErrorMessage(eventTasks.error)}
							/>
						</div>
					) : tasks.length === 0 ? (
						<div className="p-4 sm:p-5">
							<ListMessage
								icon={<CalendarDays aria-hidden="true" />}
								title="Belum ada tugas penilaian event"
								description="Event SR yang kamu ikuti pada periode ini akan muncul di sini."
							/>
						</div>
					) : (
						<>
							<div className="px-4 pb-4 md:hidden">
								<ListGroup label="Daftar event yang perlu dinilai">
									{tasks.map((task) => {
										const doneCount = task.targets.filter((t) =>
											Boolean(t.submission),
										).length;
										const remaining = Math.max(
											0,
											task.targets.length - doneCount,
										);
										const allDone = task.targets.length > 0 && remaining === 0;

										return (
											<ListRow
												key={task.periodEventId}
												leading={<CalendarDays aria-hidden="true" />}
												tone={
													allDone
														? "success"
														: task.canSubmit
															? "primary"
															: "neutral"
												}
												title={task.title}
												supporting={`${categoryLabels[task.category] ?? task.category}${task.isMandatory ? " · Wajib" : ""} · ${doneCount}/${task.targets.length} rekan`}
												trailing={
													!task.eventEnded ? (
														<StatusDot tone="neutral">Belum dibuka</StatusDot>
													) : allDone ? (
														<StatusDot tone="success">Selesai</StatusDot>
													) : !task.canSubmit ? (
														<StatusDot tone="neutral">Terkunci</StatusDot>
													) : (
														<StatusDot tone="warning">
															Sisa {remaining}
														</StatusDot>
													)
												}
												chevron
												onClick={() => setSelectedEventId(task.periodEventId)}
											/>
										);
									})}
								</ListGroup>
							</div>

							<div className="hidden overflow-x-auto border-border border-t md:block">
								<table className="w-full text-left text-body">
									<thead>
										<tr className="border-border border-b bg-surface-subtle/50 text-caption text-text-secondary">
											<th className="px-5 py-3 font-semibold">Event</th>
											<th className="px-3 py-3 font-semibold">Kategori</th>
											<th className="px-3 py-3 text-right font-semibold">
												Progres
											</th>
											<th className="px-3 py-3 font-semibold">Status</th>
											<th className="px-5 py-3 text-right font-semibold">
												Aksi
											</th>
										</tr>
									</thead>
									<tbody className="divide-y divide-border">
										{tasks.map((task) => {
											const doneCount = task.targets.filter((t) =>
												Boolean(t.submission),
											).length;
											const remaining = Math.max(
												0,
												task.targets.length - doneCount,
											);
											const allDone =
												task.targets.length > 0 && remaining === 0;
											return (
												<tr
													key={task.periodEventId}
													className="transition-colors hover:bg-surface-hover"
												>
													<td className="px-5 py-3 font-semibold text-foreground">
														{task.title}
													</td>
													<td className="px-3 py-3 font-normal text-caption text-text-secondary">
														{categoryLabels[task.category] ?? task.category}
														{task.isMandatory ? " · Wajib" : ""}
													</td>
													<td className="px-3 py-3 text-right font-normal text-caption text-text-secondary tabular-nums">
														{doneCount} / {task.targets.length} rekan
													</td>
													<td className="px-3 py-3">
														{!task.eventEnded ? (
															<StatusDot tone="neutral">Belum dibuka</StatusDot>
														) : allDone ? (
															<StatusDot tone="success">Selesai</StatusDot>
														) : !task.canSubmit ? (
															<StatusDot tone="neutral">Terkunci</StatusDot>
														) : (
															<StatusDot tone="warning">
																Sisa {remaining}
															</StatusDot>
														)}
													</td>
													<td className="px-5 py-3 text-right">
														<Button
															type="button"
															size="sm"
															variant={
																!task.eventEnded || allDone || !task.canSubmit
																	? "outline"
																	: "tonal"
															}
															leftIcon={
																!task.eventEnded ? (
																	<CalendarClock
																		className="size-3.5"
																		aria-hidden="true"
																	/>
																) : allDone || !task.canSubmit ? (
																	<Eye
																		className="size-3.5"
																		aria-hidden="true"
																	/>
																) : (
																	<ClipboardEdit
																		className="size-3.5"
																		aria-hidden="true"
																	/>
																)
															}
															onClick={() =>
																setSelectedEventId(task.periodEventId)
															}
														>
															{!task.eventEnded
																? "Lihat Jadwal"
																: allDone || !task.canSubmit
																	? "Lihat Nilai"
																	: "Nilai Rekan"}
														</Button>
													</td>
												</tr>
											);
										})}
									</tbody>
								</table>
							</div>
						</>
					)}
				</DataCard>
			)}

			{canEvaluateDepartment && taskArea === "department" && (
				<DataCard
					title="Penilaian Departemen (25%)"
					tip={
						isKadepHco && availableDeptCodes.length > 1
							? "Anggota dinilai Kadep terkait, Kadep oleh Inti, dan Inti oleh rekan Inti. Default menampilkan anggota HCO (tugas utama); ganti filter departemen jika perlu menilai departemen lain sebagai pengelola."
							: "Anggota dinilai Kadep terkait, Kadep oleh Inti, dan Inti oleh rekan Inti."
					}
					actions={
						<div className="flex flex-wrap items-center gap-2">
							{availableDeptCodes.length > 1 && (
								<Select
									aria-label="Filter departemen target"
									className="h-9 w-44"
									value={effectiveDeptFilter}
									onChange={(e) => setDeptFilter(e.target.value)}
								>
									<option value="ALL">Semua Dept ({deptTargets.length})</option>
									{availableDeptCodes.map((code) => (
										<option key={code} value={code}>
											{code}
											{isKadepHco && code === "HCO" ? " (Utama)" : ""}
										</option>
									))}
								</Select>
							)}
							{quarterLocked ? (
								<StatusDot tone="neutral">
									Triwulan {departmentTasks.data?.quarterNumber ?? 1}
								</StatusDot>
							) : (
								<Select
									aria-label="Pilih triwulan"
									className="h-9 w-36"
									value={String(quarterNumber)}
									onChange={(event) =>
										setQuarterNumber(Number(event.target.value))
									}
								>
									{[1, 2, 3, 4].map((q) => (
										<option key={q} value={q}>
											Triwulan {q}
										</option>
									))}
								</Select>
							)}
						</div>
					}
				>
					{departmentTasks.isLoading ? (
						<div className="p-4 sm:p-5">
							<ListSkeleton
								rows={4}
								label="Memuat daftar anggota departemen…"
							/>
						</div>
					) : departmentTasks.error ? (
						<div className="p-4 sm:p-5">
							<ListMessage
								alert
								title="Gagal memuat penilaian departemen"
								description={penilaianErrorMessage(departmentTasks.error)}
							/>
						</div>
					) : (
						<>
							{filledByOtherCount > 0 && (
								<div className="px-4 pt-4 sm:px-5">
									<PenilaianCallout tone="info">
										{filledByOtherCount} anggota sudah dinilai oleh penilai lain
										pada triwulan ini, sehingga tidak ditampilkan lagi.
									</PenilaianCallout>
								</div>
							)}
							<TargetEvaluationList
								embedded
								idPrefix={`dept-${quarterNumber}-${effectiveDeptFilter}`}
								targets={filteredDeptTargets.map((target) => ({
									userId: target.userId,
									name: target.name,
									nim: target.nim ?? "",
									subtitle: `${target.departmentCode} · ${target.positionCode} · ${target.buildingName}`,
									submission: target.submission,
								}))}
								canSubmit={Boolean(departmentTasks.data?.canSubmit)}
								isPending={submitDepartment.isPending}
								drafts={Object.fromEntries(
									filteredDeptTargets.flatMap((target) => {
										const d = deptDrafts[`${quarterNumber}:${target.userId}`];
										return d ? [[target.userId, d]] : [];
									}),
								)}
								onDraftChange={(userId, next) =>
									setDeptDrafts((prev) => ({
										...prev,
										[`${quarterNumber}:${userId}`]: next,
									}))
								}
								onSubmit={(userId, scores) =>
									submitDepartment.mutateAsync({
										evaluationPeriodId,
										quarterNumber:
											departmentTasks.data?.quarterNumber ?? quarterNumber,
										targetUserId: userId,
										...scores,
									})
								}
								lockedMessage="Periode sudah final atau sedang direvisi HCO. Nilai tidak dapat dikirim."
								submitLabel="Kirim Nilai Departemen"
								commentPlaceholder="Catatan evaluasi departemen opsional"
								emptyMessage="Tidak ada target penilaian departemen yang menjadi kewenanganmu pada periode ini."
							/>
						</>
					)}
				</DataCard>
			)}
		</PenilaianStack>
	);
}
