"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	Check,
	ClipboardCheck,
	History,
	Info,
	Megaphone,
	MessageCircle,
	PencilLine,
	SendHorizontal,
	Trash2,
	TriangleAlert,
} from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import {
	DetailList,
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
	StatusDot,
} from "@/components/native/list";
import { AppBarAction, Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { trpc, trpcClient } from "@/utils/trpc";
import { Avatar, DailyLogPost } from "./daily-log-post";
import {
	DAILY_LOG_ACTIVITY_LABELS,
	DAILY_LOG_CONTEXT_LABELS,
	DAILY_LOG_REVIEW_LABELS,
	DAILY_LOG_REVIEW_TARGETS,
	dailyLogErrorMessage,
	formatActivityDate,
	formatWib,
	historyActionLabel,
	historyDetail,
	relativeTime,
	reviewTone,
} from "./daily-log-ui";

export function DailyLogDetail({ logId }: { logId: string }) {
	const router = useRouter();
	const queryClient = useQueryClient();
	const [note, setNote] = useState("");
	const [confirmDelete, setConfirmDelete] = useState(false);
	const [sheet, setSheet] = useState<"review" | "info" | "history" | null>(
		null,
	);
	const detail = useQuery({
		...trpc.dailyLog.detail.queryOptions({ logId }),
		meta: { errorHandledLocally: true },
	});

	const refresh = () =>
		Promise.all([
			queryClient.invalidateQueries({ queryKey: trpc.dailyLog.pathKey() }),
			queryClient.invalidateQueries({ queryKey: ["dailyLog"] }),
		]);
	const onError = (error: unknown) => {
		toast.error(dailyLogErrorMessage(error));
		void refresh();
	};

	const review = useMutation({
		mutationFn: (reviewStatus: (typeof DAILY_LOG_REVIEW_TARGETS)[number]) =>
			trpcClient.dailyLog.review.mutate({
				logId,
				expectedVersion: detail.data?.version ?? 0,
				reviewStatus,
			}),
		onSuccess: async (_, status) => {
			await refresh();
			toast.success(`Ditandai: ${DAILY_LOG_REVIEW_LABELS[status]}.`);
		},
		onError,
	});
	const candidate = useMutation({
		mutationFn: (next: boolean) =>
			trpcClient.dailyLog.setCandidate.mutate({
				logId,
				expectedVersion: detail.data?.version ?? 0,
				candidate: next,
			}),
		onSuccess: async (_, next) => {
			await refresh();
			toast.success(
				next
					? "Ditandai layak menjadi bahan publikasi."
					: "Penanda layak publikasi dilepas.",
			);
		},
		onError,
	});
	const addNote = useMutation({
		mutationFn: () =>
			trpcClient.dailyLog.addNote.mutate({ logId, body: note.trim() }),
		onSuccess: async () => {
			setNote("");
			await refresh();
			toast.success("Catatan tindak lanjut ditambahkan.");
		},
		onError,
	});
	const remove = useMutation({
		mutationFn: () =>
			trpcClient.dailyLog.deleteDraft.mutate({
				logId,
				expectedVersion: detail.data?.version ?? 0,
			}),
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: ["dailyLog"] });
			toast.success("Draf dihapus.");
			router.replace("/berita-acara");
		},
		onError,
	});

	if (detail.isPending)
		return (
			<Page title="Berita acara" back="/berita-acara">
				<ListSkeleton rows={4} label="Memuat laporan…" />
			</Page>
		);
	if (detail.isError)
		return (
			<Page title="Berita acara" back="/berita-acara">
				<ListMessage
					alert
					tone="danger"
					icon={<TriangleAlert aria-hidden="true" />}
					title="Laporan tidak dapat dibuka"
					description={dailyLogErrorMessage(detail.error)}
					action={
						<Button variant="outline" onClick={() => void detail.refetch()}>
							Coba lagi
						</Button>
					}
				/>
			</Page>
		);

	const item = detail.data;
	const busy = review.isPending || candidate.isPending || remove.isPending;

	return (
		<Page
			title={item.status === "DRAFT" ? "Draf berita acara" : "Berita acara"}
			back="/berita-acara"
			actions={
				item.canEdit ? (
					<AppBarAction
						label={item.status === "DRAFT" ? "Sunting draf" : "Koreksi laporan"}
						icon={<PencilLine aria-hidden="true" />}
						href={`/berita-acara/tulis?id=${item.id}` as Route}
					/>
				) : undefined
			}
		>
			<div className="grid w-full max-w-[64rem] gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-x-8 min-[1200px]:max-w-none">
				<div className="grid gap-5 lg:col-start-1">
					<div className="bal-feed">
						<DailyLogPost item={item} expanded footer={<span />} />
					</div>

					{item.status === "DRAFT" && (
						<div className="grid gap-2 rounded-2xl bg-[var(--warning-tint)] p-3">
							<p className="text-[var(--warning)] text-body">
								Draf ini belum terkirim dan hanya terlihat olehmu.
							</p>
							<div className="grid grid-cols-2 gap-2">
								<Button
									variant="outline"
									className="h-11"
									disabled={busy}
									onClick={() => setConfirmDelete(true)}
								>
									<Trash2 aria-hidden="true" />
									Hapus draf
								</Button>
								<Button
									className="h-11"
									onClick={() =>
										router.push(`/berita-acara/tulis?id=${item.id}` as Route)
									}
								>
									Lanjutkan
								</Button>
							</div>
						</div>
					)}
				</div>

				{item.status === "SUBMITTED" && (
					<ListGroup
						label="Status dan informasi laporan"
						className="lg:col-start-2 lg:row-span-2 lg:row-start-1"
					>
						<ListRow
							leading={<ClipboardCheck />}
							tone={
								item.reviewStatus ? reviewTone[item.reviewStatus] : "neutral"
							}
							title="Status review"
							supporting={
								item.reviewStatus
									? `${DAILY_LOG_REVIEW_LABELS[item.reviewStatus]}${item.reviewedBy ? ` · ${item.reviewedBy}` : ""}`
									: "Belum direview"
							}
							onClick={item.canReview ? () => setSheet("review") : undefined}
							chevron={item.canReview}
						/>
						<ListRow
							leading={<Info />}
							tone="info"
							title="Informasi laporan"
							supporting={`${DAILY_LOG_ACTIVITY_LABELS[item.activityType]} · ${formatActivityDate(item.activityDate)}`}
							onClick={() => setSheet("info")}
							chevron
						/>
						{item.showsInternal && item.history.length > 0 && (
							<ListRow
								leading={<History />}
								title="Riwayat perubahan"
								supporting={`${item.history.length} perubahan`}
								onClick={() => setSheet("history")}
								chevron
							/>
						)}
						{item.canMarkCandidate && !item.isRestricted && (
							<ListRow
								leading={<Megaphone />}
								tone={item.publicationCandidate ? "accent" : "neutral"}
								title="Layak jadi bahan publikasi"
								supporting="Penanda untuk tim Media"
								pressed={item.publicationCandidate}
								disabled={busy}
								onClick={() => candidate.mutate(!item.publicationCandidate)}
							/>
						)}
					</ListGroup>
				)}

				{item.showsInternal && item.status === "SUBMITTED" && (
					<section
						aria-labelledby="log-notes"
						className="grid gap-2 lg:col-start-1"
					>
						<SectionLabel id="log-notes">
							Catatan tindak lanjut ({item.notes.length})
						</SectionLabel>
						<div className="bal-feed">
							{item.notes.length ? (
								<div className="bal-thread">
									{item.notes.map((entry) => (
										<article key={entry.id} className="bal-reply">
											<Avatar
												size="sm"
												name={entry.authorName}
												userId={entry.authorName}
											/>
											<div className="min-w-0">
												<p className="bal-head">
													<span className="bal-name">{entry.authorName}</span>
													<span className="bal-handle">
														· {relativeTime(entry.createdAt)}
													</span>
												</p>
												<p className="bal-body">{entry.body}</p>
											</div>
										</article>
									))}
								</div>
							) : (
								<p className="flex items-center gap-2 px-4 py-4 text-body text-text-secondary">
									<MessageCircle size={16} aria-hidden="true" />
									Belum ada catatan dari pengawas.
								</p>
							)}
							{item.canNote && (
								<form
									className="flex items-end gap-2 border-border border-t p-3"
									onSubmit={(event) => {
										event.preventDefault();
										if (note.trim()) addNote.mutate();
									}}
								>
									<label htmlFor="log-note-input" className="sr-only">
										Tulis catatan tindak lanjut
									</label>
									<Textarea
										id="log-note-input"
										rows={1}
										maxLength={1000}
										placeholder="Tulis catatan tindak lanjut…"
										value={note}
										onChange={(event) => setNote(event.target.value)}
										className="min-h-11 flex-1 resize-none"
									/>
									<Button
										type="submit"
										size="icon"
										className="size-11 shrink-0"
										aria-label="Kirim catatan"
										disabled={!note.trim() || addNote.isPending}
									>
										<SendHorizontal aria-hidden="true" />
									</Button>
								</form>
							)}
						</div>
					</section>
				)}
			</div>

			<BottomSheet
				open={sheet === "review"}
				onOpenChange={(open) => setSheet(open ? "review" : null)}
				title="Status review"
				description="Pilih hasil tinjauan pengawas untuk laporan ini."
			>
				<ListGroup label="Pilihan status review">
					{DAILY_LOG_REVIEW_TARGETS.map((code) => (
						<ListRow
							key={code}
							leading={<ClipboardCheck />}
							tone={reviewTone[code]}
							title={DAILY_LOG_REVIEW_LABELS[code]}
							trailing={
								item.reviewStatus === code ? (
									<Check className="size-5 text-primary" aria-label="Dipilih" />
								) : undefined
							}
							disabled={busy}
							onClick={() => {
								review.mutate(code);
								setSheet(null);
							}}
						/>
					))}
				</ListGroup>
			</BottomSheet>

			<BottomSheet
				open={sheet === "info"}
				onOpenChange={(open) => setSheet(open ? "info" : null)}
				title="Informasi laporan"
			>
				<DetailList
					items={[
						{
							label: "Status review",
							value: item.reviewStatus ? (
								<StatusDot tone={reviewTone[item.reviewStatus]}>
									{DAILY_LOG_REVIEW_LABELS[item.reviewStatus]}
								</StatusDot>
							) : (
								"—"
							),
						},
						{
							label: "Direview oleh",
							value: item.reviewedBy
								? `${item.reviewedBy}, ${formatWib(item.reviewedAt)}`
								: "—",
						},
						{
							label: "Konteks",
							value: `${DAILY_LOG_CONTEXT_LABELS[item.context.type]} · ${item.context.label}`,
						},
						{
							label: "Jenis",
							value: DAILY_LOG_ACTIVITY_LABELS[item.activityType],
						},
						{
							label: "Tanggal aktivitas",
							value: formatActivityDate(item.activityDate),
						},
						{ label: "Dikirim", value: formatWib(item.submittedAt) },
						...(item.correctedAt
							? [
									{
										label: "Koreksi terakhir",
										value: formatWib(item.correctedAt),
									},
								]
							: []),
						{
							label: "Akses",
							value: item.isRestricted ? "Terbatas (pengawas)" : "Internal SR",
						},
					]}
				/>
			</BottomSheet>

			<BottomSheet
				open={sheet === "history"}
				onOpenChange={(open) => setSheet(open ? "history" : null)}
				title="Riwayat perubahan"
			>
				<ListGroup label="Riwayat perubahan">
					{item.history.map((entry) => {
						const lines = historyDetail(entry);
						return (
							<ListRow
								key={entry.id}
								leading={<History />}
								title={historyActionLabel[entry.action] ?? entry.action}
								overline={`${entry.actorName} · ${formatWib(entry.createdAt)}`}
								supporting={
									lines.length ? (
										<span className="grid gap-0.5">
											{lines.map((line) => (
												<span key={line}>{line}</span>
											))}
										</span>
									) : undefined
								}
							/>
						);
					})}
				</ListGroup>
			</BottomSheet>

			<BottomSheet
				open={confirmDelete}
				onOpenChange={setConfirmDelete}
				title="Hapus draf?"
				description="Draf dan foto yang terlampir akan dihapus permanen. Tindakan ini tidak dapat dibatalkan."
				footer={
					<div className="grid grid-cols-2 gap-2">
						<Button
							variant="outline"
							className="h-12"
							onClick={() => setConfirmDelete(false)}
						>
							Batal
						</Button>
						<Button
							variant="danger"
							className="h-12"
							disabled={remove.isPending}
							onClick={() => remove.mutate()}
						>
							{remove.isPending ? "Menghapus…" : "Hapus draf"}
						</Button>
					</div>
				}
			>
				<span />
			</BottomSheet>
		</Page>
	);
}
