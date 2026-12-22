"use client";

import { ChatCircleText, Eye, EyeSlash } from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { Dialog } from "@resora/ui/components/dialog";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import { TextAreaField } from "@resora/ui/components/field";
import { ListPreview } from "@resora/ui/components/list-preview";
import { LoadingBar } from "@resora/ui/components/loading-bar";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import { Segmented } from "@resora/ui/components/segmented";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";
import { kelolaErrorMessage } from "./kelola-errors";

type Status = "VISIBLE" | "HIDDEN";

interface CommentRow {
	id: string;
	sourceKind: "EVENT_SCORE" | "DEPARTMENT_SCORE" | "GFORM_RESPONSE";
	targetName: string;
}

/** Moderasi komentar (Pedoman §9.1): spam, hinaan, atau data pribadi. */
export function CommentsPanel({
	evaluationPeriodId,
}: {
	evaluationPeriodId: string;
}) {
	const queryClient = useQueryClient();
	const [status, setStatus] = React.useState<Status>("VISIBLE");
	const [search, setSearch] = React.useState("");
	const [selected, setSelected] = React.useState<CommentRow | null>(null);
	const [reason, setReason] = React.useState("");

	const commentsQuery = useQuery({
		...trpc.penilaian.listCommentsForModeration.queryOptions({
			evaluationPeriodId,
		}),
		retry: false,
	});
	const moderateMutation = useMutation(
		trpc.penilaian.moderateComment.mutationOptions(),
	);

	const all = commentsQuery.data ?? [];
	const query = search.trim().toLowerCase();
	const rows = all.filter(
		(row) =>
			row.status === status &&
			(!query ||
				`${row.targetName} ${row.authorLabel} ${row.comment}`
					.toLowerCase()
					.includes(query)),
	);
	const hiding = status === "VISIBLE";

	async function handleModerate() {
		if (!selected) return;
		try {
			await moderateMutation.mutateAsync({
				evaluationPeriodId,
				sourceKind: selected.sourceKind,
				recordId: selected.id,
				status: hiding ? "HIDDEN" : "VISIBLE",
				reason: reason.trim(),
			});
			setSelected(null);
			notify.success(
				hiding ? "Komentar disembunyikan." : "Komentar ditampilkan kembali.",
			);
			await queryClient.invalidateQueries({ queryKey: [["penilaian"]] });
		} catch (error) {
			notify.error(kelolaErrorMessage(error));
		}
	}

	if (commentsQuery.isError)
		return (
			<ErrorState
				title="Komentar gagal dimuat"
				retrying={commentsQuery.isFetching}
				onRetry={() => void commentsQuery.refetch()}
			/>
		);

	return (
		<div className="flex flex-col gap-4" data-testid="kelola-comments-panel">
			<Segmented<Status>
				ariaLabel="Status komentar"
				value={status}
				onValueChange={(value) => setStatus(value)}
				options={[
					{ value: "VISIBLE", label: "Tampil", testId: "comments-visible" },
					{
						value: "HIDDEN",
						label: "Disembunyikan",
						testId: "comments-hidden",
					},
				]}
			/>
			<SearchFilterBar
				value={search}
				onValueChange={setSearch}
				ariaLabel="Cari komentar"
				placeholder="Cari nama SR atau isi komentar..."
			/>
			{commentsQuery.isLoading ? (
				<Card>
					<CardBody className="flex flex-col gap-3">
						<LoadingBar label="Memuat komentar" />
						<SkeletonRow />
						<SkeletonRow />
					</CardBody>
				</Card>
			) : rows.length === 0 ? (
				<EmptyState
					illustration={<ChatCircleText size={36} />}
					title={
						query
							? "Tidak ada komentar yang cocok"
							: hiding
								? "Belum ada komentar"
								: "Belum ada komentar yang disembunyikan"
					}
					description={
						query
							? "Ubah kata kunci pencarian."
							: hiding
								? "Komentar dari penilaian kegiatan, departemen, dan formulir akan muncul di sini."
								: "Komentar yang kamu sembunyikan bisa ditampilkan lagi dari sini."
					}
				/>
			) : (
				<Card as="section" aria-label="Daftar komentar">
					<CardHeader title="Komentar penilaian">
						<p className="rs-text-support mt-1 text-[var(--rs-ink-muted)]">
							Sembunyikan spam, hinaan, atau data pribadi. Kritik yang wajar
							tetap ditampilkan. Komentar tentang dirimu tidak tampil di sini.
						</p>
					</CardHeader>
					<CardBody className="pt-0">
						<ListPreview
							key={`${status}-${query}`}
							items={rows}
							limit={10}
							getKey={(row) => `${row.sourceKind}-${row.id}`}
							renderItem={(row) => (
								<div
									className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between"
									data-testid={`comment-row-${row.id}`}
								>
									<div className="min-w-0">
										<div className="flex flex-wrap items-center gap-2">
											<p className="rs-text-item text-[var(--rs-ink)]">
												Untuk {row.targetName}
											</p>
											<Badge tone="neutral">{row.sourceLabel}</Badge>
										</div>
										<p className="rs-text-support mt-1 break-words text-[var(--rs-ink)]">
											{row.comment}
										</p>
										<p className="rs-text-caption mt-1 text-[var(--rs-ink-muted)]">
											Dari {row.authorLabel}
											{row.status === "HIDDEN" && row.moderationReason
												? ` · Alasan: ${row.moderationReason}`
												: ""}
										</p>
									</div>
									<Button
										type="button"
										size="sm"
										variant="secondary"
										className="shrink-0 self-start"
										leadingIcon={
											hiding ? <EyeSlash size={16} /> : <Eye size={16} />
										}
										data-testid={`comment-moderate-${row.id}`}
										onClick={() => {
											setReason("");
											setSelected(row);
										}}
									>
										{hiding ? "Sembunyikan" : "Tampilkan"}
									</Button>
								</div>
							)}
						/>
					</CardBody>
				</Card>
			)}

			<Dialog
				open={Boolean(selected)}
				onOpenChange={(open) => {
					if (!open && !moderateMutation.isPending) setSelected(null);
				}}
				title={
					hiding ? "Sembunyikan komentar ini?" : "Tampilkan lagi komentar ini?"
				}
				description={
					hiding
						? `${selected?.targetName ?? "SR"} tidak akan melihat komentar ini. Nilainya tidak berubah.`
						: `${selected?.targetName ?? "SR"} akan melihat komentar ini tanpa nama penulis.`
				}
				confirmLabel={hiding ? "Sembunyikan" : "Tampilkan"}
				confirmLoading={moderateMutation.isPending}
				closeDisabled={moderateMutation.isPending}
				confirmDisabled={reason.trim().length < 3}
				onConfirm={() => void handleModerate()}
			>
				<TextAreaField
					id="moderation-reason"
					label="Alasan (wajib, min. 3 karakter)"
					rows={2}
					value={reason}
					onChange={(e) => setReason(e.target.value)}
					placeholder={
						hiding ? "Contoh: memuat nomor telepon." : "Contoh: salah sembunyi."
					}
				/>
			</Dialog>
		</div>
	);
}
