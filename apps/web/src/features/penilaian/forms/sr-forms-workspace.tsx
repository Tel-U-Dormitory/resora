"use client";

import { Input } from "@resora/ui/components/input";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardCheck, ClipboardList, Search } from "lucide-react";
import { useState } from "react";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
	StatusDot,
} from "@/components/native/list";
import { Page, PageBanner } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import { penilaianErrorMessage } from "../penilaian-ui";
import { FormFillSection } from "./form-fill-section";
import {
	formatBuildingLabel,
	formatFormDateTime,
	formatRemainingTime,
} from "./forms-ui";

export function SrFormsWorkspace() {
	const queryClient = useQueryClient();
	const [selectedFormId, setSelectedFormId] = useState<string | null>(null);
	const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
	const [highlightedTargetId, setHighlightedTargetId] = useState<string | null>(
		null,
	);
	const [answers, setAnswers] = useState<Record<string, number | string>>({});
	const [targetQuery, setTargetQuery] = useState("");
	const [feedback, setFeedback] = useState("");
	const [submitError, setSubmitError] = useState("");

	const openFormsQuery = useQuery({
		...trpc.penilaian.forms.myOpenForms.queryOptions(),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const taskQuery = useQuery({
		...trpc.penilaian.forms.myTask.queryOptions({
			formId: selectedFormId ?? "00000000-0000-0000-0000-000000000000",
		}),
		enabled: Boolean(selectedFormId),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const submitMutation = useMutation({
		...trpc.penilaian.forms.submit.mutationOptions(),
		onSuccess: () => {
			setSubmitError("");
			const currentTargets = taskQuery.data?.targets ?? [];
			const nextTarget = currentTargets.find(
				(t) => !t.done && t.userId !== selectedTargetId,
			);
			const ratedName =
				currentTargets.find((t) => t.userId === selectedTargetId)?.name ?? "SR";
			setFeedback(`Penilaian untuk ${ratedName} terkirim.`);
			setHighlightedTargetId(nextTarget?.userId ?? null);
			setSelectedTargetId(null);
			setAnswers({});
			void queryClient.invalidateQueries();
		},
		onError: (err) => {
			setSubmitError(penilaianErrorMessage(err));
		},
	});

	const selectedTarget = taskQuery.data?.targets.find(
		(t) => t.userId === selectedTargetId,
	);

	// ── Screen 3: Fill form for a single target SR ──
	if (selectedFormId && selectedTargetId && taskQuery.data && selectedTarget) {
		const metaParts = [
			formatBuildingLabel(
				selectedTarget.buildingName,
				selectedTarget.buildingCode,
			),
			selectedTarget.departmentName,
		].filter(Boolean);

		return (
			<Page
				title="Isi Penilaian"
				subtitle={taskQuery.data.title}
				onBack={() => {
					setSelectedTargetId(null);
					setAnswers({});
					setSubmitError("");
				}}
			>
				<FormFillSection
					targetName={selectedTarget.name}
					targetMeta={metaParts.join(" · ") || undefined}
					formDescription={taskQuery.data.description}
					questions={taskQuery.data.questions}
					answers={answers}
					onChangeAnswers={setAnswers}
					isSubmitting={submitMutation.isPending}
					serverError={submitError}
					onSubmit={() => {
						setSubmitError("");
						submitMutation.mutate({
							formId: selectedFormId,
							targetUserId: selectedTargetId,
							answers,
						});
					}}
				/>
			</Page>
		);
	}

	// ── Screen 2: Target list for selected form ──
	if (selectedFormId) {
		const task = taskQuery.data;
		const targets = task?.targets ?? [];
		const doneCount = targets.filter((t) => t.done).length;
		// Unrated targets first, then a name filter for long building/department lists.
		const query = targetQuery.trim().toLowerCase();
		const visibleTargets = [...targets]
			.sort((a, b) => Number(a.done) - Number(b.done))
			.filter((t) => !query || t.name.toLowerCase().includes(query));

		return (
			<Page
				title={task?.title ?? "Formulir Penilaian"}
				subtitle={
					task
						? `${doneCount} dari ${targets.length} SR dinilai · Tutup ${formatFormDateTime(task.closesAt)}`
						: undefined
				}
				toolbar={
					targets.length > 10 ? (
						<div className="relative">
							<Search
								aria-hidden="true"
								className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-secondary"
							/>
							<Input
								type="search"
								value={targetQuery}
								onChange={(event) => setTargetQuery(event.target.value)}
								placeholder="Cari nama SR"
								aria-label="Cari nama SR"
								className="min-h-11 pl-9"
							/>
						</div>
					) : undefined
				}
				onBack={() => {
					setTargetQuery("");
					setSelectedFormId(null);
					setSelectedTargetId(null);
					setHighlightedTargetId(null);
					setFeedback("");
					setSubmitError("");
				}}
				banner={
					task && !task.open ? (
						<PageBanner tone="warning">
							Formulir ini sudah ditutup atau periode telah difinalisasi.
						</PageBanner>
					) : undefined
				}
			>
				{feedback && (
					<p
						role="status"
						className="rounded-xl border border-border bg-[var(--success-tint)] px-4 py-3 font-medium text-sm text-success"
					>
						{feedback}
					</p>
				)}

				{taskQuery.isLoading ? (
					<ListSkeleton rows={5} label="Memuat daftar target SR…" />
				) : taskQuery.error ? (
					<ListMessage
						alert
						title="Gagal memuat formulir"
						description={penilaianErrorMessage(taskQuery.error)}
						action={
							<Button
								variant="outline"
								onClick={() => void taskQuery.refetch()}
							>
								Coba lagi
							</Button>
						}
					/>
				) : !targets.length ? (
					<ListMessage
						icon={<ClipboardList aria-hidden="true" />}
						title="Tidak ada target"
						description="Belum ada SR yang masuk cakupan formulir ini."
					/>
				) : (
					<>
						<SectionLabel>
							Daftar target ({doneCount}/{targets.length})
						</SectionLabel>
						{!visibleTargets.length && (
							<ListMessage
								icon={<Search aria-hidden="true" />}
								title="Nama tidak ditemukan"
								description="Periksa ejaan atau hapus kata pencarian."
							/>
						)}
						<ListGroup label="Target penilaian SR">
							{visibleTargets.map((target) => {
								const isNext = highlightedTargetId === target.userId;
								const supporting = [
									formatBuildingLabel(target.buildingName, target.buildingCode),
									target.departmentName,
									isNext && !target.done ? "Berikutnya" : null,
								]
									.filter(Boolean)
									.join(" · ");

								return (
									<ListRow
										key={target.userId}
										title={target.name}
										supporting={supporting || undefined}
										tone={target.done ? "success" : "primary"}
										onClick={
											target.done || !task?.open
												? undefined
												: () => {
														setFeedback("");
														setSubmitError("");
														setAnswers({});
														setSelectedTargetId(target.userId);
													}
										}
										trailing={
											target.done ? (
												<StatusDot tone="success">Sudah</StatusDot>
											) : task?.open ? (
												<span className="rounded-lg bg-[var(--primary-tint)] px-2.5 py-1 font-semibold text-[var(--primary-text)] text-xs">
													Nilai
												</span>
											) : (
												<StatusDot tone="neutral">Belum</StatusDot>
											)
										}
									/>
								);
							})}
						</ListGroup>
					</>
				)}
			</Page>
		);
	}

	// ── Screen 1: Open SR forms list ──
	const openForms = openFormsQuery.data ?? [];

	return (
		<Page
			title="Isi Formulir Penilaian"
			subtitle="Nilai rekan Senior Resident pada formulir yang sedang dibuka."
			back="/penilaian"
		>
			{openFormsQuery.isLoading ? (
				<ListSkeleton rows={3} label="Memuat daftar formulir terbuka…" />
			) : openFormsQuery.error ? (
				<ListMessage
					alert
					title="Gagal memuat formulir"
					description={penilaianErrorMessage(openFormsQuery.error)}
					action={
						<Button
							variant="outline"
							onClick={() => void openFormsQuery.refetch()}
						>
							Coba lagi
						</Button>
					}
				/>
			) : !openForms.length ? (
				<ListMessage
					icon={<ClipboardCheck aria-hidden="true" />}
					title="Belum ada formulir terbuka"
					description="Saat ini tidak ada formulir penilaian aktif untukmu."
				/>
			) : (
				<>
					<SectionLabel>Formulir aktif ({openForms.length})</SectionLabel>
					<ListGroup label="Formulir penilaian terbuka">
						{openForms.map((form) => {
							const allDone = form.doneCount >= form.targetCount;
							return (
								<ListRow
									key={form.id}
									leading={<ClipboardCheck aria-hidden="true" />}
									tone={allDone ? "success" : "primary"}
									title={form.title}
									supporting={`${form.doneCount} dari ${form.targetCount} SR dinilai · ${formatRemainingTime(form.closesAt)}`}
									// Progress is already in the supporting line; keep the title's width.
									trailing={
										allDone ? (
											<StatusDot tone="success">Selesai</StatusDot>
										) : undefined
									}
									chevron
									onClick={() => {
										setFeedback("");
										setSubmitError("");
										setSelectedFormId(form.id);
									}}
								/>
							);
						})}
					</ListGroup>
				</>
			)}
		</Page>
	);
}
