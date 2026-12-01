"use client";

import { DateTimePicker } from "@resora/ui/components/date-time-picker";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogTitle,
} from "@resora/ui/components/dialog";
import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Textarea } from "@resora/ui/components/textarea";
import { useQuery } from "@tanstack/react-query";
import {
	Archive,
	Calendar,
	Clock,
	ExternalLink,
	Pencil,
	User,
	X,
} from "lucide-react";
import { type RefObject, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { queryClient, trpc, trpcClient } from "@/utils/trpc";
import {
	formatEventTime,
	toWibDateTimeInput,
} from "../../components/event-feedback";
import {
	type Broadcast,
	type BroadcastAction,
	type BroadcastFields,
	broadcastError,
	broadcastInput,
	broadcastNeedsRefresh,
	safeBroadcastLink,
} from "./broadcast-ui";

export function BroadcastBody({ item }: { item: Broadcast }) {
	const link = safeBroadcastLink(item.linkUrl);
	return (
		<div className="min-w-0 space-y-4">
			<div className="rounded-xl border border-border bg-surface p-3.5 sm:p-4">
				<p className="whitespace-pre-wrap break-words text-foreground text-sm leading-relaxed [overflow-wrap:anywhere] sm:text-[15px]">
					{item.content}
				</p>
			</div>
			<dl className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-surface-subtle/50 p-3.5 text-xs sm:grid-cols-2">
				<div className="space-y-0.5 sm:col-span-2">
					<dt className="flex items-center gap-1.5 font-medium text-muted-foreground">
						<User size={12} aria-hidden="true" />
						<span>Pengirim</span>
					</dt>
					<dd className="break-words font-semibold text-foreground text-sm">
						Oleh {item.creatorName}
					</dd>
				</div>
				<div className="space-y-0.5">
					<dt className="flex items-center gap-1.5 font-medium text-muted-foreground">
						<Calendar size={12} aria-hidden="true" />
						<span>Diterbitkan</span>
					</dt>
					<dd className="font-medium text-foreground tabular-nums">
						{formatEventTime(item.publishedAt)}
					</dd>
				</div>
				<div className="space-y-0.5">
					<dt className="flex items-center gap-1.5 font-medium text-muted-foreground">
						<Clock size={12} aria-hidden="true" />
						<span>Berlaku hingga</span>
					</dt>
					<dd className="font-medium text-foreground tabular-nums">
						{formatEventTime(item.expiresAt)}
					</dd>
				</div>
				{item.archivedAt && (
					<div className="space-y-0.5 sm:col-span-2">
						<dt className="flex items-center gap-1.5 font-medium text-muted-foreground">
							<Archive size={12} aria-hidden="true" />
							<span>Diarsipkan</span>
						</dt>
						<dd className="font-medium text-foreground tabular-nums">
							{formatEventTime(item.archivedAt)}
						</dd>
					</div>
				)}
			</dl>
			{link && (
				<a
					href={link}
					target="_blank"
					rel="noopener noreferrer"
					className="focus-ring flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3.5 py-2.5 font-semibold text-primary text-sm transition-colors hover:border-border-control hover:bg-surface-subtle"
				>
					<span>Buka informasi tambahan</span>
					<ExternalLink size={15} aria-hidden="true" />
				</a>
			)}
		</div>
	);
}

export function BroadcastForm({
	action,
	initial,
	current,
	submitting,
	onClose,
}: {
	action: BroadcastAction;
	initial: Broadcast | null;
	current: Broadcast | null;
	submitting: RefObject<boolean>;
	onClose: () => void;
}) {
	const [fields, setFields] = useState<BroadcastFields>({
		title: initial?.title ?? "",
		content: initial?.content ?? "",
		linkUrl: initial?.linkUrl ?? "",
		expiry: initial ? toWibDateTimeInput(initial.expiresAt, true) : "",
	});
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const archive = action.kind === "archive";
	const permitted =
		action.kind === "create" ||
		(current?.status === "ACTIVE" &&
			(archive ? current.canArchive : current.canEdit));
	return (
		<form
			className="flex min-h-0 flex-1 flex-col"
			onSubmit={async (event) => {
				event.preventDefault();
				if (submitting.current || !permitted) return;
				submitting.current = true;
				setBusy(true);
				setError("");
				try {
					if (action.kind === "archive")
						await trpcClient.broadcast.archive.mutate({
							broadcastId: action.id,
						});
					else {
						const input = broadcastInput(fields, initial?.expiresAt);
						if (action.kind === "create")
							await trpcClient.broadcast.create.mutate(input);
						else if (action.kind === "edit")
							await trpcClient.broadcast.update.mutate({
								broadcastId: action.id,
								...input,
							});
					}
				} catch (failure) {
					setError(broadcastError(failure));
					if (broadcastNeedsRefresh(failure))
						await queryClient
							.invalidateQueries({ queryKey: trpc.broadcast.pathKey() })
							.catch(() => undefined);
					submitting.current = false;
					setBusy(false);
					return;
				}
				// Refresh failure must not turn a completed write into a reported mutation failure.
				await queryClient
					.invalidateQueries({ queryKey: trpc.broadcast.pathKey() })
					.catch(() => undefined);
				toast.success(
					archive
						? "Pengumuman berhasil diarsipkan."
						: action.kind === "create"
							? "Pengumuman berhasil diterbitkan."
							: "Perubahan pengumuman berhasil disimpan.",
				);
				onClose();
			}}
		>
			<div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
				{!archive && (
					<fieldset disabled={busy || !permitted} className="min-w-0 space-y-4">
						<div className="space-y-1.5">
							<Label htmlFor="broadcast-title">Judul</Label>
							<Input
								id="broadcast-title"
								value={fields.title}
								onChange={(e) =>
									setFields({ ...fields, title: e.target.value })
								}
								required
								maxLength={150}
								pattern=".*\S.*"
							/>
						</div>
						<div className="space-y-1.5">
							<Label htmlFor="broadcast-content">Isi pengumuman</Label>
							<Textarea
								id="broadcast-content"
								value={fields.content}
								onChange={(e) =>
									setFields({ ...fields, content: e.target.value })
								}
								required
								maxLength={5000}
								rows={4}
							/>
						</div>
						<div className="space-y-1.5">
							<Label htmlFor="broadcast-link">Link informasi (opsional)</Label>
							<Input
								id="broadcast-link"
								type="url"
								value={fields.linkUrl}
								onChange={(e) =>
									setFields({ ...fields, linkUrl: e.target.value })
								}
								maxLength={2048}
								placeholder="https://"
							/>
						</div>
						<div className="space-y-1.5">
							<Label htmlFor="broadcast-expiry">
								Berlaku hingga (WIB, opsional)
							</Label>
							<DateTimePicker
								id="broadcast-expiry"
								label="Berlaku hingga (WIB)"
								seconds
								value={fields.expiry}
								onChange={(expiry) => setFields({ ...fields, expiry })}
								disabled={busy || !permitted}
								aria-describedby="broadcast-expiry-hint"
							/>
							<p
								id="broadcast-expiry-hint"
								className="text-muted-foreground text-xs leading-relaxed"
							>
								Pengumuman berlaku maksimal 7 hari sejak diterbitkan.{" "}
								{initial
									? "Perubahan isi tidak mengulang masa berlaku. Kosongkan waktu untuk mempertahankan expiry saat ini."
									: "Kosongkan untuk menggunakan masa berlaku 7 hari."}
							</p>
							{initial && (
								<p className="text-muted-foreground text-xs">
									Publikasi pertama: {formatEventTime(initial.publishedAt)}
								</p>
							)}
						</div>
					</fieldset>
				)}
				{!permitted && (
					<p role="alert" className="text-destructive text-sm">
						Pengumuman tidak lagi dapat dikelola. Tutup dialog dan periksa
						status atau akses kamu.
					</p>
				)}
				{error && (
					<p role="alert" className="text-destructive text-sm">
						{error}
					</p>
				)}
			</div>
			<div className="flex shrink-0 flex-wrap justify-end gap-2 border-border border-t bg-popover px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom,0px))]">
				<Button
					type="button"
					variant="outline"
					disabled={busy}
					onClick={onClose}
				>
					Batal
				</Button>
				<Button type="submit" disabled={busy || !permitted} loading={busy}>
					{busy
						? "Memproses…"
						: archive
							? "Arsipkan Pengumuman"
							: initial
								? "Simpan Perubahan"
								: "Terbitkan Pengumuman"}
				</Button>
			</div>
		</form>
	);
}

export function BroadcastDialog({
	action,
	onClose,
	onAction,
	readOnly = false,
}: {
	action: BroadcastAction;
	onClose: () => void;
	onAction: (action: BroadcastAction) => void;
	readOnly?: boolean;
}) {
	const submitting = useRef(false);
	const titleRef = useRef<HTMLHeadingElement>(null);
	const [initial, setInitial] = useState<Broadcast | null>(null);
	const query = useQuery({
		...trpc.broadcast.detail.queryOptions({
			broadcastId: action.kind === "create" ? "" : action.id,
		}),
		enabled: action.kind !== "create",
		staleTime: 0,
		refetchOnMount: "always",
		meta: { errorHandledLocally: true },
	});
	useEffect(() => {
		// Initialize an editor only from a successful fetch after opening, not stale cached data.
		if (!initial && query.isSuccess && query.isFetchedAfterMount)
			setInitial(query.data);
	}, [initial, query.data, query.isSuccess, query.isFetchedAfterMount]);
	const current = query.isError ? null : (query.data ?? null);
	const title =
		action.kind === "create"
			? "Buat Pengumuman"
			: action.kind === "edit"
				? "Edit Pengumuman"
				: action.kind === "archive"
					? "Arsipkan Pengumuman"
					: (current?.title ?? "Detail Pengumuman");
	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open && !submitting.current) onClose();
			}}
		>
			<DialogContent
				className="resora-admin-dialog resora-broadcast-dialog flex max-h-[88dvh] flex-col overflow-hidden p-0"
				initialFocus={titleRef}
			>
				<div className="flex shrink-0 items-start justify-between gap-3 border-border border-b px-5 py-4">
					<div className="min-w-0 space-y-1.5">
						{action.kind === "detail" &&
							current &&
							query.isFetchedAfterMount && (
								<div className="flex flex-wrap items-center gap-2">
									<span
										className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-semibold text-[11px] ${
											current.status === "ACTIVE"
												? "border-success/25 bg-[var(--success-tint)] text-success"
												: "border-border bg-surface-subtle text-muted-foreground"
										}`}
									>
										<span
											className={`size-1.5 rounded-full ${
												current.status === "ACTIVE"
													? "bg-success"
													: "bg-muted-foreground"
											}`}
											aria-hidden="true"
										/>
										{current.status === "ACTIVE"
											? "Aktif"
											: current.archivedAt
												? "Diarsipkan"
												: "Kedaluwarsa"}
									</span>
									<span className="truncate font-medium text-muted-foreground text-xs">
										Zona waktu WIB
									</span>
								</div>
							)}
						<DialogTitle
							ref={titleRef}
							tabIndex={-1}
							className="break-words font-bold text-lg leading-snug outline-none [overflow-wrap:break-word] sm:text-xl"
						>
							{title}
						</DialogTitle>
						{action.kind !== "detail" && (
							<DialogDescription className="break-words text-muted-foreground text-xs sm:text-sm">
								{action.kind === "archive"
									? `Arsipkan pengumuman “${initial?.title ?? "…"}”? Pengumuman akan hilang dari daftar aktif dan tetap tersedia dalam riwayat. Tindakan ini tidak dapat dibatalkan.`
									: "Tulis pengumuman teks biasa untuk seluruh Senior Resident."}
							</DialogDescription>
						)}
					</div>
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						data-resora-icon-action=""
						aria-label="Tutup dialog pengumuman"
						disabled={submitting.current}
						onClick={onClose}
						className="shrink-0 rounded-lg text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
					>
						<X size={16} aria-hidden="true" />
					</Button>
				</div>
				{action.kind !== "create" &&
					(query.fetchStatus === "paused" ||
						query.isError ||
						!query.isFetchedAfterMount ||
						query.isPending ||
						(action.kind === "detail" &&
							current &&
							query.isFetchedAfterMount)) && (
						<div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
							{query.fetchStatus === "paused" && (
								<p role="status">
									Koneksi terputus. Informasi yang sudah dimuat bisa belum
									terbaru.
								</p>
							)}
							{query.isError ? (
								<div role="alert" className="space-y-2">
									<p>{broadcastError(query.error)}</p>
									<Button
										variant="outline"
										onClick={() => void query.refetch()}
									>
										Coba kembali
									</Button>
								</div>
							) : !query.isFetchedAfterMount || query.isPending ? (
								<p role="status">Memuat pengumuman…</p>
							) : null}
							{action.kind === "detail" &&
								current &&
								query.isFetchedAfterMount && <BroadcastBody item={current} />}
						</div>
					)}
				{action.kind === "detail" &&
					current &&
					query.isFetchedAfterMount &&
					!readOnly &&
					current.status === "ACTIVE" &&
					(current.canEdit || current.canArchive) && (
						<div className="grid shrink-0 grid-cols-2 gap-2.5 border-border border-t bg-popover px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom,0px))] sm:flex sm:justify-end">
							{current.canEdit && (
								<Button
									variant="outline"
									leftIcon={<Pencil size={14} aria-hidden="true" />}
									onClick={() => onAction({ kind: "edit", id: current.id })}
								>
									Edit
								</Button>
							)}
							{current.canArchive && (
								<Button
									variant="outline"
									className="border-danger/30 text-danger hover:border-danger/50 hover:bg-[var(--danger-tint)] hover:text-danger"
									leftIcon={<Archive size={14} aria-hidden="true" />}
									onClick={() => onAction({ kind: "archive", id: current.id })}
								>
									Arsipkan
								</Button>
							)}
						</div>
					)}
				{action.kind !== "create" &&
					(action.kind === "detail"
						? !current || !query.isFetchedAfterMount
						: !initial) && (
						<div className="flex shrink-0 justify-end border-border border-t bg-popover px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom,0px))]">
							<Button variant="outline" onClick={onClose}>
								Tutup
							</Button>
						</div>
					)}
				{action.kind !== "detail" && (action.kind === "create" || initial) && (
					<BroadcastForm
						action={action}
						initial={initial}
						current={current}
						submitting={submitting}
						onClose={onClose}
					/>
				)}
			</DialogContent>
		</Dialog>
	);
}
