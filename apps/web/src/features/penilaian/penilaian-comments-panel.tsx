"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Input } from "@resora/ui/components/input";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, MessageSquareQuote } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
	ListMessage,
	ListSkeleton,
	LoadMore,
	StatusDot,
} from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { trpc } from "@/utils/trpc";
import {
	FieldGroup,
	FilterPills,
	PenilaianSection,
	PenilaianStack,
	PenilaianSurface,
} from "./penilaian-shared";
import { penilaianErrorMessage } from "./penilaian-ui";

const MOBILE_PAGE_SIZE = 10;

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
	const [visibleCount, setVisibleCount] = useState(MOBILE_PAGE_SIZE);
	const [moderatingId, setModeratingId] = useState<string | null>(null);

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

	const comments = commentsQuery.data ?? [];
	const moderating = comments.find((item) => item.id === moderatingId);
	const submitModeration = (
		item: (typeof comments)[number],
		onSuccess?: () => void,
	) =>
		moderate.mutate(
			{
				evaluationPeriodId,
				sourceKind: item.sourceKind,
				recordId: item.id,
				status: item.status === "VISIBLE" ? "HIDDEN" : "VISIBLE",
				reason: (reasonById[item.id] ?? "").trim(),
			},
			{ onSuccess },
		);

	return (
		<PenilaianStack>
			<PenilaianSection
				title="Moderasi Komentar Anonim"
				description="Sesuai Pedoman §9, komentar yang berstatus Tampil akan diperlihatkan secara anonim (tanpa identitas penilai) kepada SR target."
			>
				<FilterPills
					label="Filter status moderasi komentar"
					value={statusFilter}
					onChange={(next) => {
						setStatusFilter(next);
						setVisibleCount(MOBILE_PAGE_SIZE);
					}}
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
				) : comments.length === 0 ? (
					<ListMessage
						icon={<MessageSquareQuote aria-hidden="true" />}
						title="Belum ada komentar pada periode ini"
						description="Komentar dari penilaian event, departemen, maupun GForm/Spreadsheet akan tampil di sini."
					/>
				) : (
					<div className="space-y-2 md:space-y-3">
						{comments.map((item, index) => {
							const nextStatus =
								item.status === "VISIBLE" ? "HIDDEN" : "VISIBLE";
							const reason = reasonById[item.id] ?? "";
							return (
								<PenilaianSurface
									key={`${item.sourceKind}-${item.id}`}
									className={cn(
										"max-md:py-3",
										index >= visibleCount && "max-md:hidden",
									)}
								>
									<div className="flex flex-col gap-1 md:gap-2.5">
										<div className="flex items-start justify-between gap-2 md:hidden">
											<div className="min-w-0">
												<p className="font-semibold text-foreground text-label [overflow-wrap:anywhere]">
													Untuk: {item.targetName}
												</p>
												<p className="text-caption text-text-secondary">
													{item.sourceLabel} · Pemberi: {item.authorLabel} ·{" "}
													<span
														className={cn(
															"font-semibold",
															item.status === "VISIBLE"
																? "text-success"
																: "text-warning",
														)}
													>
														{item.status === "VISIBLE"
															? "Tampil"
															: "Disembunyikan"}
													</span>
												</p>
											</div>
											<Button
												type="button"
												size="sm"
												variant="ghost"
												className="-mt-1.5 -mr-2 min-h-11 shrink-0"
												aria-label={`${nextStatus === "HIDDEN" ? "Sembunyikan" : "Tampilkan kembali"} komentar untuk ${item.targetName}`}
												leftIcon={
													nextStatus === "HIDDEN" ? (
														<EyeOff className="size-3.5" aria-hidden="true" />
													) : (
														<Eye className="size-3.5" aria-hidden="true" />
													)
												}
												onClick={() => setModeratingId(item.id)}
											>
												{nextStatus === "HIDDEN" ? "Sembunyikan" : "Tampilkan"}
											</Button>
										</div>
										<div className="hidden flex-wrap items-center justify-between gap-2 md:flex">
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

										<blockquote className="rounded-xl text-foreground text-label md:bg-muted/40 md:px-3.5 md:py-2.5 md:text-body">
											“{item.comment}”
										</blockquote>

										{item.moderationReason && (
											<p className="text-caption text-muted-foreground">
												Catatan moderasi terakhir: {item.moderationReason}
											</p>
										)}

										<div className="hidden flex-wrap items-center gap-2 md:flex">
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
												onClick={() => submitModeration(item)}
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
						{comments.length > visibleCount && (
							<div className="md:hidden">
								<LoadMore
									label={`Tampilkan lagi (${comments.length - visibleCount} komentar)`}
									onClick={() =>
										setVisibleCount((count) => count + MOBILE_PAGE_SIZE)
									}
								/>
							</div>
						)}
					</div>
				)}
			</PenilaianSection>

			<BottomSheet
				open={Boolean(moderating)}
				onOpenChange={(open) => {
					if (!open) setModeratingId(null);
				}}
				title={
					moderating?.status === "HIDDEN"
						? "Tampilkan Kembali Komentar"
						: "Sembunyikan Komentar"
				}
				description={moderating ? `Untuk: ${moderating.targetName}` : undefined}
				footer={
					moderating ? (
						<Button
							type="button"
							size="lg"
							fullWidth
							disabled={(reasonById[moderating.id] ?? "").trim().length < 3}
							loading={moderate.isPending}
							onClick={() =>
								submitModeration(moderating, () => setModeratingId(null))
							}
						>
							{moderating.status === "HIDDEN"
								? "Tampilkan Kembali"
								: "Sembunyikan"}
						</Button>
					) : undefined
				}
			>
				{moderating && (
					<div className="space-y-4">
						<blockquote className="rounded-xl bg-surface-subtle px-3.5 py-2.5 text-body text-foreground">
							“{moderating.comment}”
						</blockquote>
						<FieldGroup
							htmlFor="moderation-reason"
							label="Alasan (wajib)"
							hint="Minimal 3 karakter. Tercatat sebagai catatan moderasi."
						>
							<Input
								id="moderation-reason"
								value={reasonById[moderating.id] ?? ""}
								onChange={(event) =>
									setReasonById((prev) => ({
										...prev,
										[moderating.id]: event.target.value,
									}))
								}
							/>
						</FieldGroup>
					</div>
				)}
			</BottomSheet>
		</PenilaianStack>
	);
}
