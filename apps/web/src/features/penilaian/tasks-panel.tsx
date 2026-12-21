"use client";

import {
	Buildings,
	CalendarCheck,
	CheckCircle,
	ClipboardText,
	FloppyDisk,
	LockSimple,
} from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { Chip } from "@resora/ui/components/chip";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ProgressBar } from "@resora/ui/components/gauge";
import { ListRow } from "@resora/ui/components/list-row";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import { LoadingBar } from "@resora/ui/components/loading-bar";
import { trpc } from "@/utils/trpc";
import { buildDraftKey, loadScoreDraft } from "./draft-storage";
import { ScoreFormSheet, type ScoringTargetContext } from "./score-form-sheet";

type StatusFilter = "ALL" | "PENDING" | "DONE";

const CATEGORY_LABEL: Record<string, string> = {
	EVENT_ANNUAL: "Tahunan",
	EVENT_MONTHLY: "Bulanan",
	EVENT_WEEKLY: "Mingguan",
};

export interface TasksPanelProps {
	evaluationPeriodId: string;
	canEvaluateDepartment: boolean;
	focusedEventId?: string | null;
	/** Dari Beranda: langsung buka lembar anggota departemen pertama. */
	focusDepartment?: boolean;
	onClearFocusedEvent?: () => void;
	/** Semua tugas selesai → tombol "Lihat nilai saya". */
	onAllDone?: () => void;
}

function formatDeadline(value?: string | Date | null): string | null {
	if (!value) return null;
	const date = value instanceof Date ? value : new Date(value);
	if (Number.isNaN(date.getTime())) return null;
	return new Intl.DateTimeFormat("id-ID", {
		day: "numeric",
		month: "short",
		hour: "2-digit",
		minute: "2-digit",
		timeZone: "Asia/Jakarta",
	}).format(date);
}

function submittedAverage(submission: {
	commitment: number;
	teamwork: number;
	attitude: number;
	contribution: number;
}): number {
	return (
		(submission.commitment +
			submission.teamwork +
			submission.attitude +
			submission.contribution) /
		4
	);
}

export function TasksPanel({
	evaluationPeriodId,
	canEvaluateDepartment,
	focusedEventId,
	focusDepartment = false,
	onClearFocusedEvent,
	onAllDone,
}: TasksPanelProps) {
	const [search, setSearch] = React.useState("");
	const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("ALL");
	const [activeTarget, setActiveTarget] =
		React.useState<ScoringTargetContext | null>(null);
	const [draftTick, setDraftTick] = React.useState(0);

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

	const normalizedSearch = search.trim().toLowerCase();

	const hasLocalDraft = React.useCallback(
		(params: {
			kind: "event" | "department";
			scopeId: string;
			targetUserId: string;
		}) => {
			void draftTick;
			return Boolean(
				loadScoreDraft(
					buildDraftKey({
						kind: params.kind,
						periodId: evaluationPeriodId,
						scopeId: params.scopeId,
						targetUserId: params.targetUserId,
					}),
				),
			);
		},
		[draftTick, evaluationPeriodId],
	);

	const rawEventTasks = eventTasksQuery.data ?? [];
	const filteredEventTasks = React.useMemo(() => {
		return rawEventTasks
			.filter((task) => !focusedEventId || task.eventId === focusedEventId)
			.map((task) => {
				const targets = task.targets.filter((target) => {
					const isDone = Boolean(target.submission);
					if (statusFilter === "PENDING" && isDone) return false;
					if (statusFilter === "DONE" && !isDone) return false;
					if (!normalizedSearch) return true;
					const hay = [
						target.name,
						target.nim,
						target.departmentCode,
						target.committeeDivision ?? "",
						target.committeePosition ?? "",
						task.title,
					]
						.join(" ")
						.toLowerCase();
					return hay.includes(normalizedSearch);
				});
				return {
					...task,
					filteredTargets: targets,
					totalCount: task.targets.length,
					doneCount: task.targets.filter((t) => Boolean(t.submission)).length,
				};
			})
			.filter(
				(task) =>
					task.filteredTargets.length > 0 ||
					(!normalizedSearch && statusFilter === "ALL"),
			);
	}, [focusedEventId, normalizedSearch, rawEventTasks, statusFilter]);

	const deptData = deptTasksQuery.data;
	const filteredDeptTargets = React.useMemo(() => {
		if (!deptData) return [];
		return deptData.targets.filter((target) => {
			const isDone = Boolean(target.submission || target.filledByOther);
			if (statusFilter === "PENDING" && isDone) return false;
			if (statusFilter === "DONE" && !isDone) return false;
			if (!normalizedSearch) return true;
			const hay = [
				target.name,
				target.nim,
				target.departmentCode,
				target.positionCode,
				target.buildingName ?? "",
			]
				.join(" ")
				.toLowerCase();
			return hay.includes(normalizedSearch);
		});
	}, [deptData, normalizedSearch, statusFilter]);

	const totalDeptPending =
		deptData?.targets.filter(
			(target) => !target.submission && !target.filledByOther,
		).length ?? 0;

	// --- Mode antrean "Kirim & lanjut" (14-IA §5.1) ---------------------------
	type EventTask = (typeof rawEventTasks)[number];
	const eventTargetContext = React.useCallback(
		(task: EventTask, target: EventTask["targets"][number]) =>
			({
				kind: "event",
				evaluationPeriodId,
				periodEventId: task.periodEventId,
				eventTitle: task.title,
				targetUserId: target.userId,
				targetName: target.name,
				targetNim: target.nim,
				targetSubtitle: [
					target.nim,
					target.departmentCode,
					target.committeeDivision,
					target.committeePosition,
				]
					.filter(Boolean)
					.join(" · "),
			}) satisfies ScoringTargetContext,
		[evaluationPeriodId],
	);
	const deptTargetContext = React.useCallback(
		(
			quarterNumber: number,
			target: NonNullable<typeof deptData>["targets"][number],
		) =>
			({
				kind: "department",
				evaluationPeriodId,
				quarterNumber,
				targetUserId: target.userId,
				targetName: target.name,
				targetNim: target.nim,
				targetSubtitle: [
					target.nim,
					target.departmentCode,
					target.positionCode,
					target.buildingName,
				]
					.filter(Boolean)
					.join(" · "),
			}) satisfies ScoringTargetContext,
		[evaluationPeriodId],
	);

	/** Antrean target yang masih bisa dinilai pada lingkup target aktif. */
	const queueFor = React.useCallback(
		(current: ScoringTargetContext) => {
			if (current.kind === "event") {
				const task = rawEventTasks.find(
					(t) => t.periodEventId === current.periodEventId,
				);
				if (!task) return null;
				const pending = task.canSubmit
					? task.targets.filter((t) => !t.submission)
					: [];
				return {
					total: task.targets.length,
					done: task.targets.length - pending.length,
					pending: pending.map((t) => eventTargetContext(task, t)),
				};
			}
			if (!deptData) return null;
			const pending = deptData.canSubmit
				? deptData.targets.filter((t) => !t.submission && !t.filledByOther)
				: [];
			return {
				total: deptData.targets.length,
				done: deptData.targets.length - pending.length,
				pending: pending.map((t) =>
					deptTargetContext(deptData.quarterNumber, t),
				),
			};
		},
		[deptData, deptTargetContext, eventTargetContext, rawEventTasks],
	);

	const activeQueue = activeTarget ? queueFor(activeTarget) : null;
	const nextTarget =
		activeTarget && activeQueue
			? (activeQueue.pending.find(
					(t) => t.targetUserId !== activeTarget.targetUserId,
				) ?? null)
			: null;
	const queueLabel =
		activeTarget && activeQueue && activeQueue.total > 1
			? `${activeTarget.kind === "event" ? "Rekan" : "Anggota"} ${Math.min(
					activeQueue.done + 1,
					activeQueue.total,
				)} dari ${activeQueue.total}`
			: undefined;

	// Tautan dari Beranda / Detail kegiatan langsung membuka lembar target
	// pertama yang belum dinilai, bukan hanya daftar.
	const autoOpenedRef = React.useRef<string | null>(null);
	React.useEffect(() => {
		const key = focusedEventId
			? `event:${focusedEventId}`
			: focusDepartment
				? "department"
				: null;
		if (!key || autoOpenedRef.current === key) return;
		if (focusedEventId) {
			if (!eventTasksQuery.data) return;
			autoOpenedRef.current = key;
			const task = eventTasksQuery.data.find(
				(t) => t.eventId === focusedEventId,
			);
			const first = task?.canSubmit
				? task.targets.find((t) => !t.submission)
				: undefined;
			if (task && first) setActiveTarget(eventTargetContext(task, first));
			return;
		}
		if (!deptTasksQuery.data) return;
		autoOpenedRef.current = key;
		const dept = deptTasksQuery.data;
		const first = dept.canSubmit
			? dept.targets.find((t) => !t.submission && !t.filledByOther)
			: undefined;
		if (first) setActiveTarget(deptTargetContext(dept.quarterNumber, first));
	}, [
		deptTargetContext,
		deptTasksQuery.data,
		eventTargetContext,
		eventTasksQuery.data,
		focusDepartment,
		focusedEventId,
	]);

	const totalTargets =
		rawEventTasks.reduce((sum, t) => sum + t.targets.length, 0) +
		(deptData?.targets.length ?? 0);
	const totalPending =
		rawEventTasks.reduce(
			(sum, t) => sum + t.targets.filter((x) => !x.submission).length,
			0,
		) + totalDeptPending;

	const [expandedTasks, setExpandedTasks] = React.useState<Set<string>>(
		() => new Set(),
	);
	const [historyOpen, setHistoryOpen] = React.useState(false);
	const [deptExpanded, setDeptExpanded] = React.useState(false);
	const activeFilterCount = statusFilter === "ALL" ? 0 : 1;
	const isLoading =
		eventTasksQuery.isLoading ||
		(canEvaluateDepartment && deptTasksQuery.isLoading);
	const isFiltering = Boolean(normalizedSearch) || statusFilter !== "ALL";
	// Cari & filter hanya berguna bila daftar tertunda panjang (15-Audit-UI §4.1).
	const showSearch = !isLoading && (totalPending > 8 || isFiltering);
	// Semua selesai → kegiatan & departemen dilipat jadi satu "Riwayat".
	const allDone =
		totalTargets > 0 &&
		totalPending === 0 &&
		!focusedEventId &&
		!focusDepartment &&
		!isFiltering;
	const showSections = !allDone || historyOpen;
	const deptCollapsed =
		totalDeptPending === 0 &&
		!isFiltering &&
		!focusDepartment &&
		!deptExpanded &&
		(deptData?.targets.length ?? 0) > 0;

	return (
		<div className="flex flex-col gap-5" data-testid="penilaian-tasks-panel">
			<div className="flex flex-wrap items-center justify-end gap-2 empty:hidden">
				{focusedEventId && onClearFocusedEvent && (
					<Button
						type="button"
						variant="ghost"
						size="sm"
						onClick={onClearFocusedEvent}
					>
						Tampilkan semua kegiatan
					</Button>
				)}
			</div>

			{showSearch && (
				<SearchFilterBar
					value={search}
					onValueChange={setSearch}
					placeholder="Cari nama rekan, NIM, atau kegiatan..."
					ariaLabel="Cari target penilaian"
					filter={{
						title: "Filter status penilaian",
						activeCount: activeFilterCount,
						onReset: () => setStatusFilter("ALL"),
						content: (
							<div className="flex flex-col gap-3">
								<p className="rs-text-label text-[var(--rs-ink)]">
									Status pengisian
								</p>
								<div className="flex flex-wrap gap-2">
									{(
										[
											{ value: "ALL", label: "Semua" },
											{ value: "PENDING", label: "Belum" },
											{ value: "DONE", label: "Sudah" },
										] as const
									).map((option) => (
										<Chip
											key={option.value}
											selected={statusFilter === option.value}
											onClick={() => setStatusFilter(option.value)}
											data-testid={`penilaian-filter-${option.value.toLowerCase()}`}
										>
											{option.label}
										</Chip>
									))}
								</div>
							</div>
						),
					}}
				/>
			)}

			{isLoading ? (
				<Card>
					<CardBody className="flex flex-col gap-3">
						<LoadingBar label="Memuat tugas penilaian" />
						<SkeletonRow />
						<SkeletonRow />
						<SkeletonRow />
					</CardBody>
				</Card>
			) : (
				<>
					{totalTargets > 0 && totalPending === 0 && !focusedEventId && (
						<Card data-testid="penilaian-all-done">
							<CardBody className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
								<div className="flex items-start gap-3">
									<CheckCircle
										size={28}
										weight="fill"
										className="shrink-0 text-[var(--rs-success-ink)]"
										aria-hidden="true"
									/>
									<div>
										<p className="rs-text-item text-[var(--rs-ink)]">
											Semua penilaian sudah kamu isi
										</p>
										<p className="rs-text-support text-[var(--rs-ink-muted)]">
											Terima kasih. Tugas baru muncul otomatis setelah kegiatan
											berikutnya selesai.
										</p>
									</div>
								</div>
								{onAllDone && (
									<Button
										type="button"
										variant="secondary"
										size="sm"
										onClick={onAllDone}
									>
										Lihat nilai saya
									</Button>
								)}
							</CardBody>
						</Card>
					)}
					{allDone && !historyOpen && (
						<Button
							type="button"
							variant="ghost"
							size="sm"
							className="self-start"
							data-testid="penilaian-history-open"
							onClick={() => setHistoryOpen(true)}
						>
							Lihat riwayat penilaian ({rawEventTasks.length} kegiatan
							{deptData ? ` · ${deptData.targets.length} anggota` : ""})
						</Button>
					)}
					{showSections && (
						<section
							aria-label="Penilaian rekan kegiatan"
							className="flex flex-col gap-4"
						>
							<div className="flex items-center justify-between gap-2">
								<h2 className="rs-text-section text-[var(--rs-ink)]">
									Rekan kegiatan
								</h2>
								<span className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
									{filteredEventTasks.length} kegiatan
								</span>
							</div>

							{filteredEventTasks.length === 0 ? (
								<EmptyState
									illustration={<CalendarCheck size={40} />}
									title={
										normalizedSearch || statusFilter !== "ALL"
											? "Tidak ada target yang cocok"
											: "Belum ada tugas penilaian rekan kegiatan"
									}
									description={
										normalizedSearch || statusFilter !== "ALL"
											? "Coba ubah kata kunci pencarian atau pilih status Semua."
											: "Tugas penilaian rekan muncul otomatis setelah kegiatan berkategori selesai."
									}
								/>
							) : (
								<div className="grid @min-[900px]:grid-cols-2 items-start gap-4">
									{filteredEventTasks.map((task) => {
										const pct =
											task.totalCount > 0
												? Math.round((task.doneCount / task.totalCount) * 100)
												: 0;
										const deadlineLabel = formatDeadline(
											task.evaluationClosesAt,
										);
										return (
											<Card
												key={task.periodEventId}
												data-testid={`event-task-card-${task.eventId}`}
											>
												<CardHeader
													title={task.title}
													action={
														<Badge
															tone={
																task.doneCount === task.totalCount &&
																task.totalCount > 0
																	? "success"
																	: task.canSubmit
																		? "warning"
																		: "neutral"
															}
														>
															<span className="rs-tabular">
																{task.doneCount}/{task.totalCount} selesai
															</span>
														</Badge>
													}
												>
													<p className="rs-text-support mt-1 text-[var(--rs-ink-muted)]">
														{[
															CATEGORY_LABEL[task.category],
															task.evaluatorRoleLabel,
															deadlineLabel ? `batas ${deadlineLabel}` : null,
														]
															.filter(Boolean)
															.join(" · ")}
													</p>
												</CardHeader>
												<CardBody className="flex flex-col gap-3 pt-0">
													<ProgressBar
														value={pct}
														ariaLabel={`Progres penilaian ${task.title}`}
													/>

													{!task.eventEnded && (
														<p className="rs-text-meta text-[var(--rs-ink-muted)]">
															Penilaian dibuka otomatis setelah kegiatan
															selesai.
														</p>
													)}

													{task.filteredTargets.length === 0 ? (
														<p className="rs-text-support text-[var(--rs-ink-muted)]">
															Tidak ada target pada filter ini.
														</p>
													) : task.doneCount === task.totalCount &&
														!normalizedSearch &&
														statusFilter === "ALL" &&
														!focusedEventId &&
														!expandedTasks.has(task.periodEventId) ? (
														<Button
															type="button"
															variant="ghost"
															size="sm"
															className="self-start"
															data-testid={`event-task-expand-${task.eventId}`}
															onClick={() =>
																setExpandedTasks((prev) =>
																	new Set(prev).add(task.periodEventId),
																)
															}
														>
															Lihat {task.totalCount} rekan yang sudah dinilai
														</Button>
													) : (
														<div className="flex flex-col divide-y divide-[var(--rs-line)]">
															{task.filteredTargets.map((target) => {
																const submitted = target.submission;
																const hasDraft =
																	!submitted &&
																	hasLocalDraft({
																		kind: "event",
																		scopeId: task.periodEventId,
																		targetUserId: target.userId,
																	});
																const subtitle = [
																	target.nim,
																	target.departmentCode,
																	target.committeeDivision,
																	target.committeePosition,
																]
																	.filter(Boolean)
																	.join(" · ");
																const canScore = task.canSubmit && !submitted;

																return (
																	<ListRow
																		key={target.userId}
																		title={target.name}
																		meta={subtitle}
																		data-testid={`event-target-row-${target.userId}`}
																		trailing={
																			<div className="flex flex-wrap items-center justify-end gap-2">
																				{hasDraft && (
																					<Badge
																						tone="info"
																						icon={
																							<FloppyDisk
																								size={14}
																								weight="fill"
																							/>
																						}
																					>
																						Draf
																					</Badge>
																				)}
																				{submitted ? (
																					<Badge
																						tone="success"
																						data-testid={`event-target-done-${target.userId}`}
																						icon={
																							<CheckCircle
																								size={14}
																								weight="fill"
																							/>
																						}
																					>
																						<span className="rs-tabular">
																							Dinilai ·{" "}
																							{submittedAverage(
																								submitted,
																							).toFixed(1)}
																						</span>
																					</Badge>
																				) : canScore ? (
																					<Button
																						type="button"
																						size="sm"
																						variant="secondary"
																						data-testid={`event-target-score-btn-${target.userId}`}
																						onClick={() =>
																							setActiveTarget({
																								kind: "event",
																								evaluationPeriodId,
																								periodEventId:
																									task.periodEventId,
																								eventTitle: task.title,
																								targetUserId: target.userId,
																								targetName: target.name,
																								targetNim: target.nim,
																								targetSubtitle: subtitle,
																							})
																						}
																					>
																						{hasDraft ? "Lanjutkan" : "Nilai"}
																					</Button>
																				) : (
																					<Badge
																						tone="neutral"
																						icon={
																							<LockSimple
																								size={14}
																								weight="fill"
																							/>
																						}
																					>
																						Belum dibuka
																					</Badge>
																				)}
																			</div>
																		}
																	/>
																);
															})}
														</div>
													)}
												</CardBody>
											</Card>
										);
									})}
								</div>
							)}
						</section>
					)}

					{showSections && canEvaluateDepartment && deptData && (
						<section
							aria-label="Penilaian departemen"
							className="flex flex-col gap-4"
							data-testid="department-tasks-section"
						>
							<div className="flex items-center justify-between gap-2">
								<h2 className="rs-text-section text-[var(--rs-ink)]">
									Penilaian departemen
								</h2>
							</div>

							<Card>
								<CardHeader
									title={`Anggota departemen · Triwulan ${deptData.quarterNumber}`}
									action={
										<Badge
											tone={totalDeptPending === 0 ? "success" : "warning"}
										>
											<span className="rs-tabular">
												{deptData.targets.length - totalDeptPending}/
												{deptData.targets.length} selesai
											</span>
										</Badge>
									}
								>
									<p className="rs-text-support mt-1 text-[var(--rs-ink-muted)]">
										Setiap anggota cukup dinilai satu kali per triwulan oleh
										penilai yang berwenang.
									</p>
								</CardHeader>
								<CardBody className="flex flex-col gap-3 pt-0">
									<ProgressBar
										value={
											deptData.targets.length > 0
												? Math.round(
														((deptData.targets.length - totalDeptPending) /
															deptData.targets.length) *
															100,
													)
												: 0
										}
										ariaLabel="Progres penilaian departemen"
									/>

									{deptCollapsed ? (
										<Button
											type="button"
											variant="ghost"
											size="sm"
											className="self-start"
											data-testid="dept-task-expand"
											onClick={() => setDeptExpanded(true)}
										>
											Lihat {deptData.targets.length} anggota yang sudah dinilai
										</Button>
									) : filteredDeptTargets.length === 0 ? (
										<EmptyState
											illustration={<Buildings size={40} />}
											title="Tidak ada anggota pada filter ini"
											description="Ubah pencarian atau pilih status Semua untuk melihat seluruh anggota."
										/>
									) : (
										<div className="flex flex-col divide-y divide-[var(--rs-line)]">
											{filteredDeptTargets.map((target) => {
												const submitted = target.submission;
												const hasDraft =
													!submitted &&
													!target.filledByOther &&
													hasLocalDraft({
														kind: "department",
														scopeId: `q${deptData.quarterNumber}`,
														targetUserId: target.userId,
													});
												const subtitle = [
													target.nim,
													target.departmentCode,
													target.positionCode,
													target.buildingName,
												]
													.filter(Boolean)
													.join(" · ");
												const canScore =
													deptData.canSubmit &&
													!submitted &&
													!target.filledByOther;

												return (
													<ListRow
														key={target.userId}
														title={target.name}
														meta={subtitle}
														data-testid={`dept-target-row-${target.userId}`}
														trailing={
															<div className="flex flex-wrap items-center justify-end gap-2">
																{hasDraft && (
																	<Badge
																		tone="info"
																		icon={
																			<FloppyDisk size={14} weight="fill" />
																		}
																	>
																		Draf
																	</Badge>
																)}
																{submitted ? (
																	<Badge
																		tone="success"
																		data-testid={`dept-target-done-${target.userId}`}
																		icon={
																			<CheckCircle size={14} weight="fill" />
																		}
																	>
																		<span className="rs-tabular">
																			Dinilai ·{" "}
																			{submittedAverage(submitted).toFixed(1)}
																		</span>
																	</Badge>
																) : target.filledByOther ? (
																	<Badge
																		tone="neutral"
																		icon={
																			<ClipboardText size={14} weight="fill" />
																		}
																	>
																		Sudah diisi penilai lain
																	</Badge>
																) : canScore ? (
																	<Button
																		type="button"
																		size="sm"
																		variant="secondary"
																		data-testid={`dept-target-score-btn-${target.userId}`}
																		onClick={() =>
																			setActiveTarget({
																				kind: "department",
																				evaluationPeriodId,
																				quarterNumber: deptData.quarterNumber,
																				targetUserId: target.userId,
																				targetName: target.name,
																				targetNim: target.nim,
																				targetSubtitle: subtitle,
																			})
																		}
																	>
																		{hasDraft ? "Lanjutkan" : "Nilai"}
																	</Button>
																) : (
																	<Badge
																		tone="neutral"
																		icon={
																			<LockSimple size={14} weight="fill" />
																		}
																	>
																		Terkunci
																	</Badge>
																)}
															</div>
														}
													/>
												);
											})}
										</div>
									)}
								</CardBody>
							</Card>
						</section>
					)}
				</>
			)}

			<ScoreFormSheet
				target={activeTarget}
				queueLabel={queueLabel}
				hasNext={Boolean(nextTarget)}
				onClose={() => {
					setActiveTarget(null);
					setDraftTick((n) => n + 1);
				}}
				onSubmitted={() => {
					setDraftTick((n) => n + 1);
					if (!nextTarget) return false;
					setActiveTarget(nextTarget);
					return true;
				}}
			/>
		</div>
	);
}
