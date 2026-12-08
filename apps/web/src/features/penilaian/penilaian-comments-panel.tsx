"use client";

import { Input } from "@resora/ui/components/input";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, MessageSquareQuote } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ListMessage, ListSkeleton, StatusDot } from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import {
	FilterPills,
	PenilaianSection,
	PenilaianStack,
	PenilaianSurface,
} from "./penilaian-shared";
import { penilaianErrorMessage } from "./penilaian-ui";

export function PenilaianCommentsModerationPanel({
	evaluationPeriodId,
}: {
	evaluationPeriodId: string;
}) {
	const queryClient = useQueryClient();
	const [statusFilter, setStatusFilter] = useState<
		"ALL" | "VISIBLE" | "HIDDEN"
	>("ALL");
	const [reasonById, setReasonById] = useState<Record<string, string>>({});

	const commentsQuery = useQuery({
		...trpc.penilaian.listCommentsForModeration.queryOptions({
			evaluationPeriodId,
			status: statusFilter === "ALL" ? undefined : statusFilter,
		}),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const moderate = useMutation({
		...trpc.penilaian.moderateComment.mutationOptions(),
		onSuccess: () => {
			toast.success("Status moderasi komentar diperbarui.");
			void queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	return (
		<PenilaianStack>
			<PenilaianSection
				title="Moderasi Komentar Anonim"
				description="Sesuai Pedoman §9, komentar yang berstatus Tampil akan diperlihatkan secara anonim (tanpa identitas penilai) kepada SR target."
			>
				<FilterPills
					label="Filter status moderasi komentar"
					value={statusFilter}
					onChange={setStatusFilter}
					options={[
						{ value: "ALL", label: "Semua" },
						{ value: "VISIBLE", label: "Tampil ke SR" },
						{ value: "HIDDEN", label: "Disembunyikan" },
					]}
				/>

				{commentsQuery.isLoading ? (
					<ListSkeleton rows={4} label="Memuat komentar anonim…" />
				) : commentsQuery.error ? (
					<ListMessage
						tone="danger"
						title="Gagal memuat komentar"
						description={penilaianErrorMessage(commentsQuery.error)}
					/>
				) : (commentsQuery.data?.length ?? 0) === 0 ? (
					<ListMessage
						icon={<MessageSquareQuote aria-hidden="true" />}
						title="Belum ada komentar pada periode ini"
						description="Komentar dari penilaian event, departemen, maupun GForm/Spreadsheet akan tampil di sini."
					/>
				) : (
					<div className="space-y-3">
						{(commentsQuery.data ?? []).map((item) => {
							const nextStatus =
								item.status === "VISIBLE" ? "HIDDEN" : "VISIBLE";
							const reason = reasonById[item.id] ?? "";
							return (
								<PenilaianSurface key={`${item.sourceKind}-${item.id}`}>
									<div className="space-y-2.5">
										<div className="flex flex-wrap items-center justify-between gap-2">
											<div className="flex flex-wrap items-center gap-2">
												<span className="font-semibold text-body text-foreground">
													Untuk: {item.targetName}
												</span>
												<StatusDot tone="info">{item.sourceLabel}</StatusDot>
												<StatusDot
													tone={
														item.status === "VISIBLE" ? "success" : "warning"
													}
												>
													{item.status === "VISIBLE"
														? "Tampil"
														: "Disembunyikan"}
												</StatusDot>
											</div>
											<span className="text-caption text-muted-foreground">
												Pemberi: {item.authorLabel}
											</span>
										</div>

										<blockquote className="rounded-xl bg-muted/40 px-3.5 py-2.5 text-body text-foreground">
											“{item.comment}”
										</blockquote>

										{item.moderationReason && (
											<p className="text-caption text-muted-foreground">
												Catatan moderasi terakhir: {item.moderationReason}
											</p>
										)}

										<div className="flex flex-wrap items-center gap-2">
											<Input
												className="min-w-[220px] flex-1"
												placeholder={
													nextStatus === "HIDDEN"
														? "Alasan menyembunyikan komentar (wajib)…"
														: "Alasan menampilkan kembali (wajib)…"
												}
												value={reason}
												onChange={(e) =>
													setReasonById((prev) => ({
														...prev,
														[item.id]: e.target.value,
													}))
												}
											/>
											<Button
												type="button"
												size="sm"
												variant={nextStatus === "HIDDEN" ? "outline" : "tonal"}
												disabled={reason.trim().length < 3}
												loading={
													moderate.isPending &&
													moderate.variables?.recordId === item.id
												}
												leftIcon={
													nextStatus === "HIDDEN" ? (
														<EyeOff className="size-3.5" aria-hidden="true" />
													) : (
														<Eye className="size-3.5" aria-hidden="true" />
													)
												}
												onClick={() =>
													moderate.mutate({
														evaluationPeriodId,
														sourceKind: item.sourceKind,
														recordId: item.id,
														status: nextStatus,
														reason: reason.trim(),
													})
												}
											>
												{nextStatus === "HIDDEN"
													? "Sembunyikan"
													: "Tampilkan Kembali"}
											</Button>
										</div>
									</div>
								</PenilaianSurface>
							);
						})}
					</div>
				)}
			</PenilaianSection>
		</PenilaianStack>
	);
}
