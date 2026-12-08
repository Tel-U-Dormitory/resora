"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	EyeOff,
	Globe,
	History,
	ShieldAlert,
	StickyNote,
	TriangleAlert,
} from "lucide-react";
import { type ReactNode, useState } from "react";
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
import { Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { trpc, trpcClient } from "@/utils/trpc";
import { categoryIcon } from "./aspiration-manage-list";
import {
	ASPIRATION_BODY_MAX,
	ASPIRATION_BODY_MIN,
	ASPIRATION_CATEGORY_LABELS,
	ASPIRATION_PUBLICATION_LABELS,
	ASPIRATION_REJECTION_LABELS,
	ASPIRATION_REJECTION_REASONS,
	ASPIRATION_STATUS_LABELS,
	type AspirationRejectionReason,
	type AspirationStatus,
	aspirationErrorMessage,
	categoryTone,
	formatWib,
	historyActionLabel,
	historyDetail,
	isConflict,
	publicationTone,
	statusActionLabel,
	statusTone,
} from "./aspiration-ui";

type Sheet = null | "reject" | "sensitive" | "draft" | "publish" | "withdraw";

export function AspirationManageDetail({
	aspirationId,
}: {
	aspirationId: string;
}) {
	const queryClient = useQueryClient();
	const [sheet, setSheet] = useState<Sheet>(null);
	const [rejectReason, setRejectReason] =
		useState<AspirationRejectionReason>("SPAM");
	const [sensitiveNote, setSensitiveNote] = useState("");
	const [publicTitle, setPublicTitle] = useState("");
	const [publicBody, setPublicBody] = useState("");
	const [withdrawReason, setWithdrawReason] = useState("");
	const [note, setNote] = useState("");

	const detail = useQuery({
		...trpc.aspiration.detail.queryOptions({ aspirationId }),
		meta: { errorHandledLocally: true },
	});
	const data = detail.data;

	async function refresh() {
		await Promise.all([
			queryClient.invalidateQueries({ queryKey: trpc.aspiration.pathKey() }),
			queryClient.invalidateQueries({ queryKey: ["aspiration"] }),
		]);
	}

	function onError(error: unknown) {
		toast.error(aspirationErrorMessage(error));
		if (isConflict(error)) void refresh();
	}

	const mutation = useMutation({
		mutationFn: async (
			action:
				| { kind: "status"; status: AspirationStatus }
				| { kind: "reject" }
				| { kind: "sensitive"; value: boolean }
				| { kind: "draft" }
				| { kind: "discard" }
				| { kind: "publish" }
				| { kind: "withdraw" },
		) => {
			if (!data) throw new Error("not loaded");
			const base = { aspirationId, expectedVersion: data.version };
			switch (action.kind) {
				case "status":
					await trpcClient.aspiration.updateStatus.mutate({
						...base,
						status: action.status,
					});
					return `Status diubah menjadi ${ASPIRATION_STATUS_LABELS[action.status]}.`;
				case "reject":
					await trpcClient.aspiration.updateStatus.mutate({
						...base,
						status: "DITOLAK",
						rejectionReason: rejectReason,
					});
					return "Aspirasi ditolak.";
				case "sensitive":
					await trpcClient.aspiration.setSensitivity.mutate({
						...base,
						isSensitive: action.value,
						note: action.value ? sensitiveNote.trim() || null : null,
					});
					return action.value
						? "Ditandai sensitif. Aspirasi ini tidak bisa dipublikasikan."
						: "Penanda sensitif dilepas.";
				case "draft":
					await trpcClient.aspiration.savePublicDraft.mutate({
						...base,
						publicTitle: publicTitle.trim() || null,
						publicBody: publicBody.trim(),
					});
					return "Teks publikasi disimpan. Pengelola lain perlu memeriksa dan menerbitkannya.";
				case "discard":
					await trpcClient.aspiration.discardPublicDraft.mutate(base);
					return "Pengajuan publikasi dibatalkan.";
				case "publish":
					await trpcClient.aspiration.publish.mutate(base);
					return "Aspirasi diterbitkan ke website.";
				case "withdraw":
					await trpcClient.aspiration.withdraw.mutate({
						...base,
						reason: withdrawReason.trim(),
					});
					return "Aspirasi ditarik dari website.";
			}
		},
		onSuccess: async (message) => {
			toast.success(message);
			setSheet(null);
			await refresh();
		},
		onError,
	});

	const noteMutation = useMutation({
		mutationFn: () =>
			trpcClient.aspiration.addNote.mutate({ aspirationId, body: note.trim() }),
		onSuccess: async () => {
			setNote("");
			toast.success("Catatan internal ditambahkan.");
			await refresh();
		},
		onError,
	});

	if (detail.isPending)
		return (
			<Page title="Detail aspirasi" back="/aspirasi/kelola">
				<ListSkeleton rows={4} label="Memuat aspirasi…" />
			</Page>
		);
	if (detail.isError || !data)
		return (
			<Page title="Detail aspirasi" back="/aspirasi/kelola">
				<ListMessage
					alert
					tone="danger"
					icon={<TriangleAlert aria-hidden="true" />}
					title="Aspirasi tidak dapat dimuat"
					description={aspirationErrorMessage(detail.error)}
					action={
						<Button variant="outline" onClick={() => void detail.refetch()}>
							Coba lagi
						</Button>
					}
				/>
			</Page>
		);

	const busy = mutation.isPending;
	const blockedReason = data.isSensitive
		? "Aspirasi sensitif ditangani internal dan tidak bisa dipublikasikan."
		: data.status === "DITOLAK"
			? "Aspirasi yang ditolak tidak bisa dipublikasikan."
			: null;
	const forward = data.allowedTransitions.filter((code) => code !== "DITOLAK");
	const canReject = data.allowedTransitions.includes("DITOLAK");
	const draftValid =
		publicBody.trim().length >= ASPIRATION_BODY_MIN &&
		publicBody.trim().length <= ASPIRATION_BODY_MAX &&
		(publicTitle.trim().length === 0 || publicTitle.trim().length >= 3);

	function openDraft() {
		if (!data) return;
		setPublicTitle(data.publicTitle ?? "");
		setPublicBody(data.publicBody ?? data.body);
		setSheet("draft");
	}

	return (
		<Page
			title={data.referenceCode}
			subtitle={`Masuk ${formatWib(data.submittedAt)}`}
			back="/aspirasi/kelola"
		>
			{/* Mobile order: isi → tindak lanjut → publikasi → catatan → riwayat. ≥1024px: aksi di kolom kanan. */}
			<div className="grid w-full max-w-6xl gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_auto_1fr] lg:gap-6 min-[1200px]:max-w-none min-[1200px]:grid-cols-[minmax(0,1fr)_24rem]">
				<div className="flex min-w-0 flex-col gap-4 lg:col-start-1">
					<section className="space-y-3 rounded-2xl bg-surface p-4 shadow-[var(--elevation-card)]">
						<div className="flex flex-wrap items-center justify-between gap-2">
							<span
								className="n-row-leading !size-auto !rounded-full gap-1.5 px-2.5 py-1 text-caption [&_svg]:size-3.5"
								data-tone={categoryTone[data.category]}
							>
								{categoryIcon[data.category]}
								{ASPIRATION_CATEGORY_LABELS[data.category]}
							</span>
							<StatusDot tone={statusTone[data.status]}>
								{ASPIRATION_STATUS_LABELS[data.status]}
							</StatusDot>
						</div>
						<p className="whitespace-pre-wrap break-words text-body text-foreground">
							{data.body}
						</p>
						<DetailList
							items={[
								{
									label: "Tujuan",
									value: data.targetBuildingName ?? "Seluruh asrama",
								},
								{ label: "Diperbarui", value: formatWib(data.updatedAt) },
							]}
						/>
						<p className="flex items-center gap-1.5 font-normal text-caption text-text-secondary">
							<EyeOff size={13} aria-hidden="true" />
							Identitas pengirim tidak disimpan oleh sistem.
						</p>
					</section>

					{data.isSensitive && (
						<p
							role="status"
							className="flex gap-2 rounded-xl bg-[var(--danger-tint)] px-3 py-2.5 text-body text-foreground"
						>
							<ShieldAlert
								size={18}
								aria-hidden="true"
								className="mt-0.5 shrink-0 text-danger"
							/>
							<span>
								<strong>Sensitif — hanya penanganan internal.</strong>
								{data.sensitiveNote ? ` ${data.sensitiveNote}` : ""}
							</span>
						</p>
					)}
					{data.status === "DITOLAK" && data.rejectionReason && (
						<p className="rounded-xl bg-surface-subtle px-3 py-2.5 text-body text-text-secondary">
							Ditolak:{" "}
							{ASPIRATION_REJECTION_LABELS[
								data.rejectionReason as AspirationRejectionReason
							] ?? data.rejectionReason}
						</p>
					)}
				</div>

				<div className="flex min-w-0 flex-col gap-5 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:self-start">
					<section aria-labelledby="asp-followup" className="space-y-2">
						<SectionLabel id="asp-followup">Tindak lanjut</SectionLabel>
						<div className="flex flex-wrap gap-2">
							{forward.map((code, index) => (
								<Button
									key={code}
									size="lg"
									variant={index === 0 ? "primary" : "outline"}
									className="flex-1 basis-[calc(50%-0.25rem)]"
									disabled={busy}
									onClick={() =>
										mutation.mutate({ kind: "status", status: code })
									}
								>
									{statusActionLabel[code]}
								</Button>
							))}
							{canReject && (
								<Button
									size="lg"
									variant="outline"
									className="flex-1 basis-[calc(50%-0.25rem)] text-danger"
									disabled={busy || data.publicationStatus === "PUBLISHED"}
									onClick={() => setSheet("reject")}
								>
									{statusActionLabel.DITOLAK}
								</Button>
							)}
						</div>
						<ListGroup label="Penanganan sensitif">
							<ListRow
								leading={<ShieldAlert />}
								tone="danger"
								title="Tandai sensitif"
								supporting="Konflik, kesehatan, atau data pribadi — tidak dipublikasikan"
								pressed={data.isSensitive}
								disabled={
									busy ||
									(!data.isSensitive && data.publicationStatus === "PUBLISHED")
								}
								onClick={() => {
									if (data.isSensitive)
										mutation.mutate({ kind: "sensitive", value: false });
									else {
										setSensitiveNote("");
										setSheet("sensitive");
									}
								}}
							/>
						</ListGroup>
						{!data.isSensitive && data.publicationStatus === "PUBLISHED" && (
							<p className="font-normal text-caption text-text-secondary">
								Tarik dari website dulu sebelum menolak atau menandai sensitif.
							</p>
						)}
					</section>

					<section aria-labelledby="asp-publication" className="space-y-2">
						<SectionLabel id="asp-publication">Publikasi website</SectionLabel>
						<div className="space-y-3 rounded-2xl bg-surface p-4 shadow-[var(--elevation-card)]">
							<div className="flex items-center justify-between gap-2">
								<StatusDot tone={publicationTone[data.publicationStatus]}>
									{ASPIRATION_PUBLICATION_LABELS[data.publicationStatus]}
								</StatusDot>
								{data.publishedAt && data.publicationStatus === "PUBLISHED" && (
									<span className="font-normal text-caption text-text-secondary">
										{formatWib(data.publishedAt)}
										{data.publishedByName ? ` · ${data.publishedByName}` : ""}
									</span>
								)}
							</div>
							{data.publicBody ? (
								<div className="rounded-xl bg-surface-subtle p-3">
									{data.publicTitle && (
										<p className="text-foreground text-subtitle">
											{data.publicTitle}
										</p>
									)}
									<p className="whitespace-pre-wrap break-words text-body text-foreground">
										{data.publicBody}
									</p>
									{data.publicDraftByName && (
										<p className="mt-2 font-normal text-caption text-text-secondary">
											Disiapkan oleh {data.publicDraftByName}
										</p>
									)}
								</div>
							) : (
								<p className="text-body text-text-secondary">
									Belum diajukan. Publikasi adalah langkah terpisah: tulis versi
									aman tanpa data pribadi, lalu terbitkan.
								</p>
							)}
							{data.publicationStatus === "WITHDRAWN" &&
								data.withdrawalReason && (
									<p className="font-normal text-caption text-text-secondary">
										Ditarik: {data.withdrawalReason}
									</p>
								)}
							{blockedReason && data.publicationStatus !== "PUBLISHED" ? (
								<p className="font-normal text-caption text-text-secondary">
									{blockedReason}
								</p>
							) : (
								<div className="flex flex-wrap gap-2">
									{(data.publicationStatus === "CANDIDATE" ||
										data.publicationStatus === "WITHDRAWN") && (
										<Button
											size="lg"
											className="flex-1"
											leftIcon={<Globe size={16} aria-hidden="true" />}
											disabled={busy || data.preparedByViewer}
											aria-describedby={
												data.preparedByViewer ? "asp-four-eyes" : undefined
											}
											onClick={() => setSheet("publish")}
										>
											Terbitkan
										</Button>
									)}
									{data.publicationStatus !== "PUBLISHED" && (
										<Button
											size="lg"
											variant={
												data.publicationStatus === "NONE"
													? "primary"
													: "outline"
											}
											className="flex-1"
											disabled={busy}
											onClick={openDraft}
										>
											{data.publicationStatus === "NONE"
												? "Ajukan publikasi"
												: "Sunting teks"}
										</Button>
									)}
									{data.preparedByViewer &&
										data.publicationStatus !== "PUBLISHED" && (
											<p
												id="asp-four-eyes"
												className="w-full font-normal text-caption text-text-secondary"
											>
												Kamu yang menyiapkan teks ini. Penerbitan harus
												dilakukan pengelola lain agar ada pemeriksaan kedua.
											</p>
										)}
									{data.publicationStatus === "PUBLISHED" && (
										<p className="w-full font-normal text-caption text-text-secondary">
											Untuk mengoreksi teks, tarik dari website dulu, sunting,
											lalu minta pengelola lain menerbitkan ulang.
										</p>
									)}
									{data.publicationStatus === "PUBLISHED" && (
										<Button
											size="lg"
											variant="outline"
											className="flex-1 text-danger"
											disabled={busy}
											onClick={() => {
												setWithdrawReason("");
												setSheet("withdraw");
											}}
										>
											Tarik dari website
										</Button>
									)}
									{(data.publicationStatus === "CANDIDATE" ||
										data.publicationStatus === "WITHDRAWN") && (
										<Button
											variant="ghost"
											size="lg"
											className="w-full"
											disabled={busy}
											onClick={() => mutation.mutate({ kind: "discard" })}
										>
											Batalkan pengajuan
										</Button>
									)}
								</div>
							)}
						</div>
					</section>
				</div>

				<section
					aria-labelledby="asp-notes"
					className="min-w-0 space-y-2 lg:col-start-1"
				>
					<SectionLabel id="asp-notes">Catatan internal</SectionLabel>
					{data.notes.length > 0 && (
						<ListGroup label="Catatan internal">
							{data.notes.map((item) => (
								<ListRow
									key={item.id}
									leading={<StickyNote />}
									tone="neutral"
									title={
										<span className="whitespace-pre-wrap font-normal">
											{item.body}
										</span>
									}
									supporting={`${item.authorName ?? "Pengelola"} · ${formatWib(item.createdAt)}`}
								/>
							))}
						</ListGroup>
					)}
					<form
						className="space-y-2"
						onSubmit={(event) => {
							event.preventDefault();
							if (note.trim()) noteMutation.mutate();
						}}
					>
						<Label htmlFor="asp-note" className="sr-only">
							Catatan internal baru
						</Label>
						<Textarea
							id="asp-note"
							rows={3}
							maxLength={1000}
							value={note}
							onChange={(event) => setNote(event.target.value)}
							placeholder="Tulis catatan tindak lanjut (tidak tampil ke publik)…"
						/>
						<Button
							type="submit"
							variant="outline"
							size="lg"
							fullWidth
							loading={noteMutation.isPending}
							disabled={!note.trim()}
						>
							Tambah catatan
						</Button>
					</form>
				</section>

				<section
					aria-labelledby="asp-history"
					className="min-w-0 space-y-2 lg:col-start-1"
				>
					<SectionLabel id="asp-history">Riwayat</SectionLabel>
					<ListGroup label="Riwayat moderasi">
						{data.history.map((entry) => {
							const extra = historyDetail(entry);
							return (
								<ListRow
									key={entry.id}
									leading={<History />}
									tone="neutral"
									title={historyActionLabel[entry.action] ?? entry.action}
									supporting={[
										extra,
										entry.action === "SUBMITTED"
											? "Pengirim anonim"
											: (entry.actorName ?? "Pengelola"),
										formatWib(entry.createdAt),
									]
										.filter(Boolean)
										.join(" · ")}
								/>
							);
						})}
					</ListGroup>
				</section>
			</div>

			<BottomSheet
				open={sheet === "reject"}
				onOpenChange={(open) => !open && setSheet(null)}
				title="Tolak aspirasi"
				description="Aspirasi yang ditolak tidak dipublikasikan. Keputusan bisa dibatalkan dengan mengembalikannya ke Ditinjau."
				footer={
					<Button
						variant="danger"
						size="lg"
						fullWidth
						loading={busy}
						onClick={() => mutation.mutate({ kind: "reject" })}
					>
						Tolak aspirasi
					</Button>
				}
			>
				<fieldset className="space-y-2">
					<legend className="mb-2 text-subtitle">Alasan</legend>
					{ASPIRATION_REJECTION_REASONS.map((code) => (
						<label
							key={code}
							className={cn(
								"flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3",
								rejectReason === code
									? "border-primary bg-[var(--primary-tint)]"
									: "border-border",
							)}
						>
							<input
								type="radio"
								name="asp-reject-reason"
								value={code}
								checked={rejectReason === code}
								onChange={() => setRejectReason(code)}
								className="size-4 accent-[var(--primary)]"
							/>
							<span className="text-body">
								{ASPIRATION_REJECTION_LABELS[code]}
							</span>
						</label>
					))}
				</fieldset>
			</BottomSheet>

			<BottomSheet
				open={sheet === "sensitive"}
				onOpenChange={(open) => !open && setSheet(null)}
				title="Tandai sensitif"
				description="Aspirasi sensitif hanya ditangani internal dan tidak bisa dipublikasikan."
				footer={
					<Button
						size="lg"
						fullWidth
						loading={busy}
						onClick={() => mutation.mutate({ kind: "sensitive", value: true })}
					>
						Tandai sensitif
					</Button>
				}
			>
				<SheetField label="Catatan (opsional)" id="asp-sensitive-note">
					<Input
						id="asp-sensitive-note"
						maxLength={300}
						value={sensitiveNote}
						onChange={(event) => setSensitiveNote(event.target.value)}
						placeholder="Mis. menyangkut kesehatan"
						className="h-11"
					/>
				</SheetField>
			</BottomSheet>

			<BottomSheet
				open={sheet === "draft"}
				onOpenChange={(open) => !open && setSheet(null)}
				title="Siapkan teks publikasi"
				description="Ringkas dan hapus nama, NIM, nomor kamar, nomor HP, atau detail yang bisa membuka identitas siapa pun."
				footer={
					<Button
						size="lg"
						fullWidth
						loading={busy}
						disabled={!draftValid}
						onClick={() => mutation.mutate({ kind: "draft" })}
					>
						Simpan sebagai calon publikasi
					</Button>
				}
			>
				<div className="space-y-4">
					<SheetField label="Judul publik (opsional)" id="asp-public-title">
						<Input
							id="asp-public-title"
							maxLength={120}
							value={publicTitle}
							onChange={(event) => setPublicTitle(event.target.value)}
							className="h-11"
						/>
					</SheetField>
					<SheetField
						label={`Teks publik (${publicBody.length}/${ASPIRATION_BODY_MAX})`}
						id="asp-public-body"
					>
						<Textarea
							id="asp-public-body"
							rows={7}
							maxLength={ASPIRATION_BODY_MAX}
							value={publicBody}
							onChange={(event) => setPublicBody(event.target.value)}
						/>
					</SheetField>
				</div>
			</BottomSheet>

			<BottomSheet
				open={sheet === "publish"}
				onOpenChange={(open) => !open && setSheet(null)}
				title="Terbitkan ke website?"
				description="Hanya teks publik di bawah yang tampil. Isi asli, tujuan, catatan, dan riwayat tetap internal."
				footer={
					<Button
						size="lg"
						fullWidth
						loading={busy}
						onClick={() => mutation.mutate({ kind: "publish" })}
					>
						Terbitkan
					</Button>
				}
			>
				<div className="rounded-xl bg-surface-subtle p-3">
					{data.publicTitle && (
						<p className="text-subtitle">{data.publicTitle}</p>
					)}
					<p className="whitespace-pre-wrap text-body">{data.publicBody}</p>
				</div>
			</BottomSheet>

			<BottomSheet
				open={sheet === "withdraw"}
				onOpenChange={(open) => !open && setSheet(null)}
				title="Tarik dari website"
				description="Aspirasi hilang dari website dalam sekitar 1–2 menit (cache)."
				footer={
					<Button
						variant="danger"
						size="lg"
						fullWidth
						loading={busy}
						disabled={withdrawReason.trim().length < 3}
						onClick={() => mutation.mutate({ kind: "withdraw" })}
					>
						Tarik dari website
					</Button>
				}
			>
				<SheetField label="Alasan penarikan" id="asp-withdraw-reason">
					<Input
						id="asp-withdraw-reason"
						maxLength={300}
						value={withdrawReason}
						onChange={(event) => setWithdrawReason(event.target.value)}
						placeholder="Mis. koreksi privasi"
						className="h-11"
					/>
				</SheetField>
			</BottomSheet>
		</Page>
	);
}

function SheetField({
	label,
	id,
	children,
}: {
	label: string;
	id: string;
	children: ReactNode;
}) {
	return (
		<div className="space-y-1.5">
			<Label htmlFor={id} className="font-normal text-caption">
				{label}
			</Label>
			{children}
		</div>
	);
}
