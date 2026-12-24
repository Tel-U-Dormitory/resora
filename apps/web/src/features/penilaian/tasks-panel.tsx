"use client";

import {
	Buildings,
	CalendarCheck,
	CaretDown,
	CheckCircle,
	ClipboardText,
	FloppyDisk,
	Hourglass,
	LockSimple,
} from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody } from "@resora/ui/components/card";
import { Chip } from "@resora/ui/components/chip";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import { ProgressBar } from "@resora/ui/components/gauge";
import { ListRow } from "@resora/ui/components/list-row";
import { LoadingBar } from "@resora/ui/components/loading-bar";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { cn } from "@resora/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import {
	buildDraftKey,
	loadScoreDraft,
} from "@/features/penilaian/draft-storage";
import { ScoreFormSheet } from "@/features/penilaian/score-form-sheet";
import { trpc } from "@/utils/trpc";
import type { ScoringTargetContext } from "./score-form-sheet";

type StatusFilter = "ALL" | "PENDING" | "DONE";

export interface TasksPanelProps {
	evaluationPeriodId: string;
	canEvaluateDepartment: boolean;
	focusedEventId?: string | null;
	/** Dari Beranda: langsung buka lembar anggota departemen pertama. */
	focusDepartment?: boolean;
	onClearFocusedEvent?: () => void;
	/** Semua tugas selesai → tombol "Lihat nilai saya". */
	onAllDone?: () => void;
	/** Tugas lain (mis. formulir) yang ditampilkan tepat di bawah ringkasan. */
	extra?: React.ReactNode;
}

interface TargetVM {
	userId: string;
	name: string;
	subtitle: string;
	average: number | null;
	filledByOther: boolean;
	hasDraft: boolean;
	canScore: boolean;
	lockedLabel: string;
	ctx: ScoringTargetContext;
}

interface TaskVM {
	id: string;
	kind: "event" | "department";
	testKey: string;
	title: string;
	meta: string;
	deadline: Date | null;
	canSubmit: boolean;
	waitingNote: string | null;
	done: number;
	total: number;
	targets: TargetVM[];
}

type Group = "action" | "waiting" | "done";

const CATEGORY_LABEL: Record<string, string> = {
	EVENT_ANNUAL: "Tahunan",
	EVENT_MONTHLY: "Bulanan",
	EVENT_WEEKLY: "Mingguan",
};

function toDate(value?: string | Date | null): Date | null {
	if (!value) return null;
	const date = value instanceof Date ? value : new Date(value);
	return Number.isNaN(date.getTime()) ? null : date;
}

const WIB = "Asia/Jakarta";

function dayKey(date: Date): string {
	return new Intl.DateTimeFormat("en-CA", { timeZone: WIB }).format(date);
}

/** "hari ini 16.00", "besok 09.00", "24 Des 16.00". */
function deadlineText(date: Date): string {
	const time = new Intl.DateTimeFormat("id-ID", {
		hour: "2-digit",
		minute: "2-digit",
		timeZone: WIB,
	}).format(date);
	const now = new Date();
	if (dayKey(date) === dayKey(now)) return `hari ini ${time}`;
	if (dayKey(date) === dayKey(new Date(now.getTime() + 86_400_000)))
		return `besok ${time}`;
	const day = new Intl.DateTimeFormat("id-ID", {
		day: "numeric",
		month: "short",
		timeZone: WIB,
	}).format(date);
	return `${day} ${time}`;
}

/** Batas dalam <48 jam dianggap mendesak. */
function isUrgent(date: Date | null): boolean {
	if (!date) return false;
	const ms = date.getTime() - Date.now();
	return ms > 0 && ms < 48 * 3_600_000;
}

function submittedAverage(submission: {
	commitment: number;
	teamwork: number;
	communication: number;
	contribution: number;
}): number {
	return (
		(submission.commitment +
			submission.teamwork +
			submission.communication +
			submission.contribution) /
		4
	);
}

function GroupHeading({ group, count }: { group: Group; count: number }) {
	const config = {
		action: {
			label: "Perlu dinilai",
			icon: <ClipboardText size={16} weight="fill" aria-hidden="true" />,
			color: "text-[var(--rs-nav-active-fg)]",
		},
		waiting: {
			label: "Belum dibuka",
			icon: <Hourglass size={16} weight="fill" aria-hidden="true" />,
			color: "text-[var(--rs-ink-muted)]",
		},
		done: {
			label: "Selesai",
			icon: <CheckCircle size={16} weight="fill" aria-hidden="true" />,
			color: "text-[var(--rs-success-ink)]",
		},
	}[group];
	return (
		<h3 className={cn("flex items-center gap-2", config.color)}>
			{config.icon}
			<span className="rs-text-eyebrow">{config.label}</span>
			<span className="rs-text-label rs-tabular">{count}</span>
			<span
				aria-hidden="true"
				className="h-1 flex-1 rounded-rs-full bg-current opacity-30"
			/>
		</h3>
	);
}

export function TasksPanel({
	evaluationPeriodId,
	canEvaluateDepartment,
	focusedEventId,
	focusDepartment = false,
	onClearFocusedEvent,
	onAllDone,
	extra,
}: TasksPanelProps) {
	const [search, setSearch] = React.useState("");
	const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("ALL");
	const [activeTarget, setActiveTarget] =
		React.useState<ScoringTargetContext | null>(null);
	const [draftTick, setDraftTick] = React.useState(0);
	const [toggled, setToggled] = React.useState<Set<string>>(() => new Set());
	const [historyOpen, setHistoryOpen] = React.useState(false);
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
	const isFiltering = Boolean(normalizedSearch) || statusFilter !== "ALL";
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
	const deptData = deptTasksQuery.data;
	// --- Normalisasi ke view-model tunggal ------------------------------------
	/** Semua target (tanpa filter) agar antrean "Kirim & lanjut" tetap utuh. */
	const allTasks = React.useMemo<TaskVM[]>(() => {
		const eventVMs = rawEventTasks
			.filter((task) => !focusedEventId || task.eventId === focusedEventId)
			.map<TaskVM>((task) => {
				const targets = task.targets.map<TargetVM>((target) => {
					const subtitle = [
						target.nim,
						target.departmentCode,
						target.committeeDivision,
						target.committeePosition,
					]
						.filter(Boolean)
						.join(" · ");
					const submitted = Boolean(target.submission);
					return {
						userId: target.userId,
						name: target.name,
						subtitle,
						average: target.submission
							? submittedAverage(target.submission)
							: null,
						filledByOther: false,
						hasDraft:
							!submitted &&
							hasLocalDraft({
								kind: "event",
								scopeId: task.periodEventId,
								targetUserId: target.userId,
							}),
						canScore: task.canSubmit && !submitted,
						lockedLabel: "Belum dibuka",
						ctx: {
							kind: "event",
							evaluationPeriodId,
							periodEventId: task.periodEventId,
							eventTitle: task.title,
							targetUserId: target.userId,
							targetName: target.name,
							targetNim: target.nim,
							targetSubtitle: subtitle,
						},
					};
				});
				return {
					id: task.periodEventId,
					kind: "event",
					testKey: task.eventId,
					title: task.title,
					meta: [CATEGORY_LABEL[task.category], task.evaluatorRoleLabel]
						.filter(Boolean)
						.join(" · "),
					deadline: toDate(task.evaluationClosesAt),
					canSubmit: task.canSubmit,
					waitingNote: task.eventEnded
						? null
						: "Dibuka otomatis setelah kegiatan selesai.",
					done: targets.filter((t) => t.average !== null).length,
					total: targets.length,
					targets,
				};
			});
		if (!canEvaluateDepartment || !deptData || focusedEventId) return eventVMs;
		const deptTargets = deptData.targets.map<TargetVM>((target) => {
			const subtitle = [
				target.nim,
				target.departmentCode,
				target.positionCode,
				target.buildingName,
			]
				.filter(Boolean)
				.join(" · ");
			const submitted = Boolean(target.submission);
			return {
				userId: target.userId,
				name: target.name,
				subtitle,
				average: target.submission ? submittedAverage(target.submission) : null,
				filledByOther: !submitted && Boolean(target.filledByOther),
				hasDraft:
					!submitted &&
					!target.filledByOther &&
					hasLocalDraft({
						kind: "department",
						scopeId: `q${deptData.quarterNumber}`,
						targetUserId: target.userId,
					}),
				canScore: deptData.canSubmit && !submitted && !target.filledByOther,
				lockedLabel: "Terkunci",
				ctx: {
					kind: "department",
					evaluationPeriodId,
					quarterNumber: deptData.quarterNumber,
					targetUserId: target.userId,
					targetName: target.name,
					targetNim: target.nim,
					targetSubtitle: subtitle,
				},
			};
		});
		const deptVM: TaskVM = {
			id: "department",
			kind: "department",
			testKey: "department",
			title: `Anggota departemen · Triwulan ${deptData.quarterNumber}`,
			meta: "Satu kali per anggota per triwulan",
			deadline: null,
			canSubmit: deptData.canSubmit,
			waitingNote: null,
			done: deptTargets.filter((t) => t.average !== null || t.filledByOther)
				.length,
			total: deptTargets.length,
			targets: deptTargets,
		};
		return [...eventVMs, deptVM];
	}, [
		canEvaluateDepartment,
		deptData,
		evaluationPeriodId,
		focusedEventId,
		hasLocalDraft,
		rawEventTasks,
	]);
	const pendingOf = (task: TaskVM) => task.total - task.done;
	const totalAll = allTasks.reduce((sum, t) => sum + t.total, 0);
	const doneAll = allTasks.reduce((sum, t) => sum + t.done, 0);
	const pendingAll = totalAll - doneAll;
	const pct = totalAll > 0 ? Math.round((doneAll / totalAll) * 100) : 0;
	/** Urutan kerja: batas terdekat dulu, tanpa batas terakhir, departemen paling akhir. */
	const byUrgency = (a: TaskVM, b: TaskVM) => {
		if (a.kind !== b.kind) return a.kind === "event" ? -1 : 1;
		const ad = a.deadline?.getTime() ?? Number.POSITIVE_INFINITY;
		const bd = b.deadline?.getTime() ?? Number.POSITIVE_INFINITY;
		return ad - bd;
	};
	const visibleTasks = React.useMemo(() => {
		return allTasks
			.map((task) => {
				const targets = task.targets.filter((target) => {
					const isDone = target.average !== null || target.filledByOther;
					if (statusFilter === "PENDING" && isDone) return false;
					if (statusFilter === "DONE" && !isDone) return false;
					if (!normalizedSearch) return true;
					return `${target.name} ${target.subtitle} ${task.title}`
						.toLowerCase()
						.includes(normalizedSearch);
				});
				return { ...task, targets };
			})
			.filter((task) => task.targets.length > 0 || !isFiltering)
			.sort(byUrgency);
	}, [allTasks, isFiltering, normalizedSearch, statusFilter]);
	const groupOf = (task: TaskVM): Group => {
		if (task.total > 0 && pendingOf(task) === 0) return "done";
		return task.canSubmit ? "action" : "waiting";
	};
	const groups: Record<Group, TaskVM[]> = {
		action: visibleTasks.filter((t) => groupOf(t) === "action"),
		waiting: visibleTasks.filter((t) => groupOf(t) === "waiting"),
		done: visibleTasks.filter((t) => groupOf(t) === "done"),
	};
	// --- Antrean "Kirim & lanjut" --------------------------------
	const taskOfContext = React.useCallback(
		(current: ScoringTargetContext) =>
			allTasks.find((task) =>
				current.kind === "event"
					? task.kind === "event" && task.id === current.periodEventId
					: task.kind === "department",
			),
		[allTasks],
	);
	const queueFor = React.useCallback(
		(current: ScoringTargetContext) => {
			const task = taskOfContext(current);
			if (!task) return null;
			const pending = task.canSubmit
				? task.targets.filter((t) => t.canScore)
				: [];
			return {
				total: task.total,
				done: task.total - pending.length,
				pending: pending.map((t) => t.ctx),
			};
		},
		[taskOfContext],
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
			? `${activeTarget.kind === "event" ? "Rekan" : "Anggota"} ${Math.min(activeQueue.done + 1, activeQueue.total)} dari ${activeQueue.total}`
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
			const task = allTasks.find((t) => t.kind === "event");
			const first = task?.canSubmit
				? task.targets.find((t) => t.canScore)
				: undefined;
			if (first) setActiveTarget(first.ctx);
			return;
		}
		if (!deptTasksQuery.data) return;
		autoOpenedRef.current = key;
		const dept = allTasks.find((t) => t.kind === "department");
		const first = dept?.canSubmit
			? dept.targets.find((t) => t.canScore)
			: undefined;
		if (first) setActiveTarget(first.ctx);
	}, [
		allTasks,
		deptTasksQuery.data,
		eventTasksQuery.data,
		focusDepartment,
		focusedEventId,
	]);
	/** Target pertama yang bisa dinilai menurut urutan urgensi. */
	const nextAction = React.useMemo(() => {
		for (const task of [...allTasks].sort(byUrgency)) {
			if (!task.canSubmit) continue;
			const target = task.targets.find((t) => t.canScore);
			if (target) return { task, target };
		}
		return null;
	}, [allTasks]);
	const nearestDeadline = React.useMemo(() => {
		const dates = allTasks
			.filter((t) => t.canSubmit && pendingOf(t) > 0 && t.deadline)
			.flatMap((t) => t.deadline ?? [])
			.sort((a, b) => a.getTime() - b.getTime());
		return dates[0] ?? null;
	}, [allTasks]);
	const isLoading =
		eventTasksQuery.isLoading ||
		(canEvaluateDepartment && deptTasksQuery.isLoading);
	const isError =
		eventTasksQuery.isError ||
		(canEvaluateDepartment && deptTasksQuery.isError);
	const allDone = totalAll > 0 && pendingAll === 0 && !focusedEventId;
	// Cari & filter hanya berguna bila daftar tertunda panjang (15-Audit-UI §4.1).
	const showSearch = !isLoading && (pendingAll > 8 || isFiltering);
	const activeFilterCount = statusFilter === "ALL" ? 0 : 1;
	/**
	 * Baris tugas terbuka bila: sedang mencari/memfilter, atau masih ada yang
	 * perlu dinilai dan jumlah tugas aktif sedikit. Pengguna bisa membalik.
	 */
	const defaultOpen = (task: TaskVM) =>
		isFiltering ||
		Boolean(focusedEventId) ||
		(groupOf(task) === "action" && groups.action.length <= 2);
	const isOpen = (task: TaskVM) => defaultOpen(task) !== toggled.has(task.id);
	const toggle = (id: string) =>
		setToggled((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	function renderTarget(task: TaskVM, target: TargetVM) {
		const prefix = task.kind === "event" ? "event" : "dept";
		return (
			<ListRow
				key={target.userId}
				title={target.name}
				meta={target.subtitle}
				data-testid={`${prefix}-target-row-${target.userId}`}
				trailing={
					<div className="flex flex-wrap items-center justify-end gap-2">
						{target.hasDraft && (
							<Badge tone="info" icon={<FloppyDisk size={14} weight="fill" />}>
								Draf
							</Badge>
						)}
						{target.average !== null ? (
							<Badge
								tone="success"
								data-testid={`${prefix}-target-done-${target.userId}`}
								icon={<CheckCircle size={14} weight="fill" />}
							>
								<span className="rs-tabular">
									{"Dinilai · "}
									{target.average.toFixed(1)}
								</span>
							</Badge>
						) : target.filledByOther ? (
							<Badge
								tone="neutral"
								icon={<ClipboardText size={14} weight="fill" />}
							>
								Sudah diisi penilai lain
							</Badge>
						) : target.canScore ? (
							<Button
								type="button"
								size="sm"
								variant="secondary"
								data-testid={`${prefix}-target-score-btn-${target.userId}`}
								onClick={() => setActiveTarget(target.ctx)}
							>
								{target.hasDraft ? "Lanjutkan" : "Nilai"}
							</Button>
						) : (
							<Badge
								tone="neutral"
								icon={<LockSimple size={14} weight="fill" />}
							>
								{target.lockedLabel}
							</Badge>
						)}
					</div>
				}
			/>
		);
	}
	function renderTask(task: TaskVM, group: Group) {
		const open = isOpen(task);
		const pending = pendingOf(task);
		const taskPct =
			task.total > 0 ? Math.round((task.done / task.total) * 100) : 0;
		const urgent = group === "action" && isUrgent(task.deadline);
		const first = task.targets.find((t) => t.canScore);
		const testId =
			task.kind === "event"
				? `event-task-card-${task.testKey}`
				: "department-tasks-section";
		const expandTestId =
			group === "done"
				? task.kind === "event"
					? `event-task-expand-${task.testKey}`
					: "dept-task-expand"
				: undefined;
		return (
			<li
				key={task.id}
				className="flex flex-col border-[var(--rs-line)] border-t py-3 first:border-t-0 first:pt-0 last:pb-0"
				data-testid={testId}
			>
				<div className="flex items-start gap-3">
					<div className="min-w-0 flex-1">
						<p className="rs-text-item text-[var(--rs-ink)]">{task.title}</p>
						<p className="rs-text-meta rs-tabular mt-0.5 text-[var(--rs-ink-muted)]">
							{[task.meta, task.waitingNote].filter(Boolean).join(" · ")}
							{task.deadline && group !== "done" && (
								<>
									{task.meta ? " · " : ""}
									<span
										className={cn(urgent && "text-[var(--rs-warning-ink)]")}
									>
										{urgent ? (
											<strong>
												{"Batas "}
												{deadlineText(task.deadline)}
											</strong>
										) : (
											<>
												{"Batas "}
												{deadlineText(task.deadline)}
											</>
										)}
									</span>
								</>
							)}
						</p>
						<div className="mt-2 flex items-center gap-3">
							<ProgressBar
								value={taskPct}
								ariaLabel={`Progres penilaian ${task.title}`}
								className="flex-1"
							/>
							<span className="rs-text-meta rs-tabular shrink-0 text-[var(--rs-ink-muted)]">
								{task.done}/{task.total}
							</span>
						</div>
					</div>
					<div className="flex shrink-0 items-center gap-1">
						{group === "action" && first && (
							<Button
								type="button"
								size="sm"
								variant="secondary"
								data-testid={`task-start-${task.testKey}`}
								onClick={() => setActiveTarget(first.ctx)}
							>
								{pending === task.total ? "Mulai" : `Nilai ${pending}`}
							</Button>
						)}
						{group === "waiting" && (
							<Badge
								tone="neutral"
								icon={<LockSimple size={14} weight="fill" />}
							>
								Belum dibuka
							</Badge>
						)}
						<button
							type="button"
							aria-expanded={open}
							aria-label={`${open ? "Sembunyikan" : "Tampilkan"} daftar ${task.title}`}
							data-testid={expandTestId}
							onClick={() => toggle(task.id)}
							className="grid size-11 place-items-center rounded-rs-full text-[var(--rs-ink-muted)] transition-colors duration-[var(--rs-dur-instant)] hover:bg-[var(--rs-surface-2)] active:scale-[0.97]"
						>
							<CaretDown
								size={18}
								className={cn(
									"transition-transform duration-[var(--rs-dur-fast)]",
									open && "rotate-180",
								)}
								aria-hidden="true"
							/>
						</button>
					</div>
				</div>
				{open && (
					<div className="mt-1 flex flex-col">
						{task.targets.length === 0 ? (
							<p className="rs-text-support py-2 text-[var(--rs-ink-muted)]">
								Nggak ada siapa-siapa di filter ini.
							</p>
						) : (
							task.targets.map((target) => renderTarget(task, target))
						)}
					</div>
				)}
			</li>
		);
	}
	function renderGroup(group: Group) {
		const tasks = groups[group];
		if (tasks.length === 0) return null;
		// Selesai dilipat sampai diminta (riwayat mudah ditemukan, tidak menumpuk).
		if (group === "done" && !historyOpen && !isFiltering && !focusedEventId) {
			return (
				<div className="flex flex-col gap-3">
					<GroupHeading group="done" count={tasks.length} />
					<Button
						type="button"
						variant="ghost"
						size="sm"
						className="self-start"
						data-testid="penilaian-history-open"
						onClick={() => setHistoryOpen(true)}
					>
						Lihat riwayat penilaian ({tasks.length}
						{" tugas selesai)"}
					</Button>
				</div>
			);
		}
		return (
			<section
				aria-label={
					group === "action"
						? "Perlu dinilai"
						: group === "waiting"
							? "Belum dibuka"
							: "Riwayat penilaian"
				}
				className="flex flex-col gap-3"
			>
				<GroupHeading group={group} count={tasks.length} />
				<Card>
					<CardBody>
						<ul className="flex flex-col">
							{tasks.map((task) => renderTask(task, group))}
						</ul>
					</CardBody>
				</Card>
			</section>
		);
	}
	return (
		<div className="k-situs-meja" data-testid="penilaian-tasks-panel">
			<aside className="k-situs-samping k-samping-dulu @container">
				{!isLoading && !isError && totalAll > 0 && (
					<Card
						as="section"
						aria-label="Progres penilaian rekan"
						wash={allDone ? undefined : "amber"}
						data-testid={allDone ? "penilaian-all-done" : undefined}
					>
						<CardBody className="flex flex-col gap-3">
							<div className="flex @min-[560px]:flex-row flex-col @min-[560px]:items-center @min-[560px]:gap-5 gap-3">
								<div className="flex min-w-0 flex-1 items-start gap-3">
									{allDone && (
										<CheckCircle
											size={28}
											weight="fill"
											className="shrink-0 text-[var(--rs-success-ink)]"
											aria-hidden="true"
										/>
									)}
									<div className="min-w-0 flex-1">
										<p className="rs-text-card-title rs-tabular text-[var(--rs-ink)]">
											{allDone
												? "Semua sudah dinilai. Juara!"
												: `${doneAll} dari ${totalAll} penilaian selesai`}
										</p>
										{!allDone && (
											<p
												className="rs-text-support rs-tabular mt-0.5 text-[var(--rs-ink-muted)]"
												data-testid="penilaian-pending-summary"
											>
												{`${pendingLabel(pendingAll)} belum diisi${
													nearestDeadline
														? ` · batas terdekat ${deadlineText(nearestDeadline)}`
														: ""
												}`}
											</p>
										)}
									</div>
								</div>
								{allDone
									? onAllDone && (
											<Button
												type="button"
												variant="secondary"
												size="sm"
												onClick={onAllDone}
											>
												Lihat nilai saya
											</Button>
										)
									: nextAction && (
											<Button
												type="button"
												variant="primary"
												size="sm"
												data-testid="task-start-next"
												onClick={() => setActiveTarget(nextAction.target.ctx)}
											>
												{doneAll === 0 ? "Mulai menilai" : "Lanjut menilai"}
											</Button>
										)}
							</div>
							<div className="flex items-center gap-3">
								<ProgressBar
									value={pct}
									ariaLabel="Persentase penilaian rekan yang sudah diisi"
									className="flex-1"
								/>
								<span className="rs-text-meta rs-tabular shrink-0 text-[var(--rs-ink-muted)]">
									{pct}%
								</span>
							</div>
						</CardBody>
					</Card>
				)}
				{extra}
			</aside>
			<div className="k-daftar">
				{focusedEventId && onClearFocusedEvent && (
					<Button
						type="button"
						variant="ghost"
						size="sm"
						className="self-start"
						onClick={onClearFocusedEvent}
					>
						Tampilkan semua kegiatan
					</Button>
				)}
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
				) : isError ? (
					<ErrorState
						title="Tugas penilaiannya belum mau muncul"
						retrying={eventTasksQuery.isFetching || deptTasksQuery.isFetching}
						onRetry={() => {
							void eventTasksQuery.refetch();
							if (canEvaluateDepartment) void deptTasksQuery.refetch();
						}}
					/>
				) : visibleTasks.length === 0 ? (
					<EmptyState
						illustration={
							canEvaluateDepartment && isFiltering ? (
								<Buildings size={40} />
							) : (
								<CalendarCheck size={40} />
							)
						}
						title={
							isFiltering
								? "Hmm, nggak ada yang cocok"
								: "Belum ada yang perlu dinilai"
						}
						description={
							isFiltering
								? "Coba kata kunci lain, atau pilih status Semua."
								: "Tugasnya muncul sendiri setelah kegiatan selesai. Nikmati dulu waktu luangmu."
						}
					/>
				) : (
					<>
						{renderGroup("action")}
						{renderGroup("waiting")}
						{renderGroup("done")}
					</>
				)}
			</div>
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

function pendingLabel(count: number): string {
	return `${count} penilaian`;
}
