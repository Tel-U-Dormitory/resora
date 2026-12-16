"use client";

import {
	CMS_DELETE_CONFIRMATION,
	isCmsDeleteConfirmation,
} from "@resora/api/modules/cms/cms.contracts";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogTitle,
} from "@resora/ui/components/dialog";
import { Input } from "@resora/ui/components/input";
import {
	ArrowLeft,
	ArrowRight,
	EyeOff,
	ImagePlus,
	Images,
	Search,
	Send,
	Star,
	Trash2,
} from "lucide-react";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { NavTabs } from "@/components/native/chip-tabs";
import { Button } from "@/components/ui/button";
import { IconAction } from "@/components/ui/icon-action";
import { cn } from "@/lib/utils";
import { CmsMediaPickerSheet } from "./cms-media-picker";
import {
	CMS_MAX_IMAGES,
	type CmsStatus,
	statusBadgeClass,
	statusLabel,
} from "./cms-ui";

export function StatusPill({ status }: { status: CmsStatus }) {
	return (
		<span
			className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-caption ${statusBadgeClass[status]}`}
		>
			{statusLabel(status)}
		</span>
	);
}

const CMS_NAV = [
	{ href: "/cms", label: "Artikel & Prestasi" },
	{ href: "/cms/events", label: "Kegiatan" },
	{ href: "/cms/gallery", label: "Galeri Media" },
	{ href: "/cms/photo-tour", label: "Tur Foto" },
	{ href: "/cms/pages", label: "Informasi" },
	{ href: "/cms/buildings", label: "Gedung" },
	{ href: "/cms/senior-residents", label: "Senior Resident" },
] as const;

/** Section switcher. Hidden on desktop while the side menu shows the same links. */
export function CmsNav() {
	const pathname = usePathname();
	return (
		<div className="min-[1200px]:[.resora-shell[data-menu=open]_&]:hidden">
			<NavTabs
				label="Bagian CMS"
				current={
					CMS_NAV.find(
						(item) =>
							pathname === item.href ||
							(item.href !== "/cms" && pathname.startsWith(`${item.href}/`)),
					)?.href
				}
				items={CMS_NAV}
			/>
		</div>
	);
}

export function SearchField({
	value,
	onChange,
	label,
	placeholder,
	className,
}: {
	value: string;
	onChange: (value: string) => void;
	label: string;
	placeholder: string;
	className?: string;
}) {
	return (
		<div className={cn("relative min-w-0 flex-1", className)}>
			<Search
				size={16}
				aria-hidden="true"
				className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
			/>
			<Input
				type="search"
				aria-label={label}
				placeholder={placeholder}
				maxLength={160}
				value={value}
				className="h-11 pl-9"
				onChange={(event) => onChange(event.target.value)}
			/>
		</div>
	);
}

/** One titled block of an editor form. */
export function EditorCard({
	title,
	description,
	action,
	children,
}: {
	title: string;
	description?: ReactNode;
	action?: ReactNode;
	children: ReactNode;
}) {
	return (
		<section
			aria-label={title}
			className="space-y-4 rounded-xl bg-surface p-4 shadow-[var(--elevation-card)] sm:p-5"
		>
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div className="space-y-0.5">
					<h2 className="text-foreground text-subtitle">{title}</h2>
					{description && (
						<p className="font-normal text-caption text-muted-foreground">
							{description}
						</p>
					)}
				</div>
				{action}
			</div>
			{children}
		</section>
	);
}

/** Helper text on the left, live character count on the right, or the error. */
export function FieldHint({
	id,
	error,
	children,
	length,
	max,
}: {
	id?: string;
	error?: string | null;
	children?: ReactNode;
	length?: number;
	max?: number;
}) {
	return (
		<div className="flex items-start justify-between gap-3 font-normal text-caption">
			<p
				id={id}
				role={error ? "alert" : undefined}
				className={error ? "text-danger" : "text-muted-foreground"}
			>
				{error ?? children}
			</p>
			{max !== undefined && (
				<span className="ml-auto shrink-0 text-muted-foreground tabular-nums">
					{length ?? 0}/{max}
				</span>
			)}
		</div>
	);
}

export function ConfirmDialog({
	open,
	onOpenChange,
	title,
	description,
	confirmLabel,
	loading,
	onConfirm,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	description: ReactNode;
	confirmLabel: string;
	loading?: boolean;
	onConfirm: () => void;
}) {
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent>
				<DialogTitle className="mb-2 text-title">{title}</DialogTitle>
				<DialogDescription className="text-body text-muted-foreground">
					{description}
				</DialogDescription>
				<div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
					<DialogClose render={<Button variant="outline" disabled={loading} />}>
						Batal
					</DialogClose>
					<Button variant="danger" loading={loading} onClick={onConfirm}>
						{confirmLabel}
					</Button>
				</div>
			</DialogContent>
		</Dialog>
	);
}

/** Marks the "Back" entry that UnsavedGuard intercepts. */
const BACK_NAVIGATION = "\0back";

/**
 * Asks before unsaved edits are lost: on reload, on in-app links and on the
 * browser Back button. Back cannot be cancelled, so while the form is dirty one
 * same-URL history entry sits on top; Back pops it and we re-push it.
 */
function UnsavedGuard({ dirty }: { dirty: boolean }) {
	const router = useRouter();
	const [pending, setPending] = useState<string | null>(null);
	const sentinel = useRef(false);
	const leaving = useRef(false);
	useEffect(() => {
		if (!dirty) return;
		leaving.current = false;
		window.history.pushState(window.history.state, "", window.location.href);
		sentinel.current = true;
		const warn = (event: BeforeUnloadEvent) => event.preventDefault();
		const intercept = (event: MouseEvent) => {
			if (event.button !== 0 || event.metaKey || event.ctrlKey) return;
			const link = (event.target as Element).closest?.("a[href]");
			if (!(link instanceof HTMLAnchorElement) || link.target === "_blank")
				return;
			const url = new URL(link.href);
			if (
				url.origin !== window.location.origin ||
				url.pathname === window.location.pathname
			)
				return;
			event.preventDefault();
			setPending(`${url.pathname}${url.search}`);
		};
		const onPopState = () => {
			if (leaving.current) return;
			window.history.pushState(window.history.state, "", window.location.href);
			setPending(BACK_NAVIGATION);
		};
		window.addEventListener("beforeunload", warn);
		window.addEventListener("popstate", onPopState);
		document.addEventListener("click", intercept, true);
		return () => {
			window.removeEventListener("beforeunload", warn);
			window.removeEventListener("popstate", onPopState);
			document.removeEventListener("click", intercept, true);
		};
	}, [dirty]);
	// Saved (not unmounted): drop the extra entry so Back needs one press again.
	useEffect(() => {
		if (dirty || !sentinel.current || leaving.current) return;
		sentinel.current = false;
		leaving.current = true;
		window.history.back();
	}, [dirty]);
	return (
		<ConfirmDialog
			open={pending !== null}
			onOpenChange={(open) => {
				if (!open) setPending(null);
			}}
			title="Tinggalkan tanpa menyimpan?"
			description="Perubahan yang belum disimpan akan hilang."
			confirmLabel="Tinggalkan"
			onConfirm={() => {
				const href = pending;
				setPending(null);
				if (href === BACK_NAVIGATION) {
					leaving.current = true;
					window.history.go(-2);
				} else if (href) {
					router.push(href as Route);
				}
			}}
		/>
	);
}

/**
 * Sticky status and action bar shared by every CMS editor. Published items save
 * straight to the website, so their primary action is saving; everything else
 * leads with publishing.
 */
/**
 * Delete for good. A draft needs one confirmation. A published or withdrawn item
 * needs a second one: the editor must type the phrase before the button unlocks.
 */
function DeleteContentDialog({
	open,
	onOpenChange,
	status,
	subject,
	loading,
	onConfirm,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	status: CmsStatus;
	subject: string;
	loading: boolean;
	onConfirm: (confirmation: string | undefined) => void;
}) {
	const [typed, setTyped] = useState("");
	const draft = status === "DRAFT";
	const published = status === "PUBLISHED";
	const unlocked = draft || isCmsDeleteConfirmation(typed);
	// A cancelled or failed attempt never leaves the phrase pre-filled.
	useEffect(() => {
		if (!open) setTyped("");
	}, [open]);
	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				if (loading) return;
				if (!next) setTyped("");
				onOpenChange(next);
			}}
		>
			<DialogContent>
				<DialogTitle className="mb-2 text-title">
					{draft
						? `Hapus draft ${subject}?`
						: `Hapus ${subject} secara permanen?`}
				</DialogTitle>
				<DialogDescription className="space-y-2 text-body text-muted-foreground">
					{draft ? (
						<span className="block">
							Draft ini belum pernah terbit dan akan dihapus. Tindakan ini tidak
							bisa dibatalkan.
						</span>
					) : (
						<>
							<span className="block">
								{published
									? `Isinya langsung ditarik dari website, lalu ${subject} ini dihapus permanen beserta riwayat perubahannya.`
									: `${subject[0]?.toUpperCase()}${subject.slice(1)} ini sudah ditarik dan akan dihapus permanen beserta riwayat perubahannya.`}{" "}
								Tindakan ini tidak bisa dibatalkan.
							</span>
							<span className="block">
								Foto dan video di Galeri Media tidak ikut terhapus.
							</span>
						</>
					)}
				</DialogDescription>
				{!draft && (
					<div className="mt-4 space-y-1.5">
						<label
							htmlFor="cms-delete-confirmation"
							className="text-foreground text-label"
						>
							Ketik <strong>{CMS_DELETE_CONFIRMATION}</strong> untuk melanjutkan
						</label>
						<Input
							id="cms-delete-confirmation"
							autoComplete="off"
							spellCheck={false}
							value={typed}
							disabled={loading}
							placeholder={CMS_DELETE_CONFIRMATION}
							onChange={(event) => setTyped(event.target.value)}
						/>
					</div>
				)}
				<div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
					<DialogClose render={<Button variant="outline" disabled={loading} />}>
						Batal
					</DialogClose>
					<Button
						variant="danger"
						loading={loading}
						disabled={!unlocked}
						onClick={() => onConfirm(draft ? undefined : typed)}
					>
						{draft ? "Hapus draft" : "Hapus permanen"}
					</Button>
				</div>
			</DialogContent>
		</Dialog>
	);
}

export function CmsPublishBar({
	status,
	dirty,
	busy,
	meta,
	notReadyReason,
	saveLabel,
	saveDisabled,
	saving,
	onSave,
	publishing,
	onPublish,
	unpublishing,
	onUnpublish,
	onDelete,
	deleting,
	subject,
}: {
	status: CmsStatus;
	dirty: boolean;
	busy: boolean;
	meta?: ReactNode;
	/** Why publishing is blocked, shown next to the disabled button. */
	notReadyReason?: string | null;
	saveLabel: string;
	saveDisabled?: boolean;
	saving: boolean;
	onSave: () => void;
	publishing: boolean;
	onPublish: () => void;
	unpublishing: boolean;
	onUnpublish: () => Promise<unknown>;
	/** Present for saved items only. Receives the typed phrase for non-drafts. */
	onDelete?: (confirmation: string | undefined) => Promise<unknown>;
	deleting?: boolean;
	/** Lowercase noun used in the withdraw confirmation, e.g. "kegiatan". */
	subject: string;
}) {
	const [confirming, setConfirming] = useState(false);
	const [deleteOpen, setDeleteOpen] = useState(false);
	const published = status === "PUBLISHED";
	return (
		<div className="sticky bottom-[calc(var(--n-bottom-space)+0.5rem)] z-30 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-border bg-surface p-3 shadow-lg min-[1200px]:bottom-4">
			<div className="min-w-0 space-y-0.5">
				<div className="flex flex-wrap items-center gap-2">
					<StatusPill status={status} />
					<span
						role="status"
						className={cn(
							"text-caption",
							dirty ? "text-warning" : "text-muted-foreground",
						)}
					>
						{dirty ? "Perubahan belum disimpan" : "Tidak ada perubahan"}
					</span>
				</div>
				<p className="font-normal text-caption text-muted-foreground">
					{notReadyReason ??
						meta ??
						(published
							? "Perubahan yang disimpan langsung tampil di website."
							: "Belum tampil di website.")}
				</p>
			</div>
			<div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
				{onDelete && (
					<Button
						variant="ghost"
						className="text-danger"
						leftIcon={<Trash2 size={16} aria-hidden="true" />}
						disabled={busy || deleting}
						onClick={() => setDeleteOpen(true)}
					>
						{status === "DRAFT" ? "Hapus draft" : "Hapus permanen"}
					</Button>
				)}
				{published && (
					<Button
						variant="ghost"
						leftIcon={<EyeOff size={16} aria-hidden="true" />}
						disabled={busy}
						onClick={() => setConfirming(true)}
					>
						Tarik dari website
					</Button>
				)}
				<Button
					variant={published ? "primary" : "outline"}
					loading={saving}
					disabled={busy || saveDisabled}
					onClick={onSave}
				>
					{saveLabel}
				</Button>
				{!published && (
					<Button
						leftIcon={<Send size={16} aria-hidden="true" />}
						loading={publishing}
						disabled={busy || Boolean(notReadyReason)}
						onClick={onPublish}
					>
						{dirty ? "Simpan & terbitkan" : "Terbitkan"}
					</Button>
				)}
			</div>
			<ConfirmDialog
				open={confirming}
				onOpenChange={setConfirming}
				title={`Tarik ${subject} dari website?`}
				description="Isi dan gambarnya berhenti tampil di website. Salinan yang sudah diunduh atau dibagikan orang lain tidak bisa ditarik. Anda dapat menerbitkannya lagi kapan saja."
				confirmLabel="Tarik dari website"
				loading={unpublishing}
				onConfirm={() => {
					// Failures are reported by the mutation's own toast.
					void onUnpublish()
						.catch(() => {})
						.finally(() => setConfirming(false));
				}}
			/>
			{onDelete && (
				<DeleteContentDialog
					open={deleteOpen}
					onOpenChange={setDeleteOpen}
					status={status}
					subject={subject}
					loading={Boolean(deleting)}
					onConfirm={(confirmation) => {
						// Failures are reported by the mutation's own toast.
						void onDelete(confirmation)
							.then(() => setDeleteOpen(false))
							.catch(() => setDeleteOpen(false));
					}}
				/>
			)}
			<UnsavedGuard dirty={dirty} />
		</div>
	);
}

export type CmsEditorImage = {
	mediaId: string;
	altText: string;
	previewUrl: string | null;
};

/** Ordered image attachments; the first one is the cover. */
export function CmsImageField({
	images,
	onChange,
	onFiles,
	uploading,
	uploadPercent,
	busy,
}: {
	images: CmsEditorImage[];
	onChange: (update: (current: CmsEditorImage[]) => CmsEditorImage[]) => void;
	onFiles: (files: FileList | null) => Promise<unknown>;
	uploading: boolean;
	uploadPercent?: number;
	busy: boolean;
}) {
	const fileInput = useRef<HTMLInputElement>(null);
	const [pickerOpen, setPickerOpen] = useState(false);
	const full = images.length >= CMS_MAX_IMAGES;
	const move = (index: number, target: number) =>
		onChange((current) => {
			const next = [...current];
			const [item] = next.splice(index, 1);
			if (!item) return current;
			next.splice(target, 0, item);
			return next;
		});

	return (
		<EditorCard
			title={`Gambar (${images.length}/${CMS_MAX_IMAGES})`}
			description="Gambar pertama menjadi sampul. JPG, PNG, atau WebP maksimal 10 MB; baru publik setelah diterbitkan."
		>
			{images.length > 0 && (
				<ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
					{images.map((item, index) => (
						<li
							key={item.mediaId}
							className="space-y-2 rounded-xl border border-border bg-surface p-2.5"
						>
							<div className="relative overflow-hidden rounded-lg bg-surface-subtle">
								{item.previewUrl ? (
									// Short-lived signed private URL; not optimised or cached by Next.
									// biome-ignore lint/performance/noImgElement: private signed preview
									<img
										loading="lazy"
										decoding="async"
										src={item.previewUrl}
										alt={item.altText || `Gambar ${index + 1}`}
										className="aspect-video w-full object-cover"
									/>
								) : (
									<div className="flex aspect-video items-center justify-center font-normal text-caption text-muted-foreground">
										Pratinjau tidak tersedia
									</div>
								)}
								<span className="absolute top-2 left-2 rounded-md bg-black/65 px-2 py-0.5 text-caption text-white">
									{index === 0 ? "Sampul" : index + 1}
								</span>
							</div>
							<Input
								aria-label={`Teks alternatif gambar ${index + 1}`}
								placeholder="Teks alternatif (deskripsi gambar)"
								maxLength={200}
								value={item.altText}
								onChange={(event) => {
									const altText = event.target.value;
									onChange((current) =>
										current.map((image) =>
											image.mediaId === item.mediaId
												? { ...image, altText }
												: image,
										),
									);
								}}
							/>
							<div className="flex justify-end gap-1">
								{index > 0 && (
									<IconAction
										label={`Jadikan gambar ${index + 1} sampul`}
										tooltip="Jadikan sampul"
										icon={<Star size={15} aria-hidden="true" />}
										onClick={() => move(index, 0)}
									/>
								)}
								<IconAction
									label={`Geser gambar ${index + 1} ke depan`}
									tooltip="Geser ke depan"
									disabled={index === 0}
									icon={<ArrowLeft size={15} aria-hidden="true" />}
									onClick={() => move(index, index - 1)}
								/>
								<IconAction
									label={`Geser gambar ${index + 1} ke belakang`}
									tooltip="Geser ke belakang"
									disabled={index === images.length - 1}
									icon={<ArrowRight size={15} aria-hidden="true" />}
									onClick={() => move(index, index + 1)}
								/>
								<IconAction
									label={`Lepas gambar ${index + 1}`}
									tooltip="Lepas gambar"
									tone="danger"
									icon={<Trash2 size={15} aria-hidden="true" />}
									onClick={() =>
										onChange((current) =>
											current.filter((image) => image.mediaId !== item.mediaId),
										)
									}
								/>
							</div>
						</li>
					))}
				</ul>
			)}
			<input
				ref={fileInput}
				type="file"
				accept="image/jpeg,image/png,image/webp"
				multiple
				className="sr-only"
				tabIndex={-1}
				aria-hidden="true"
				onChange={(event) => {
					const input = event.target;
					void onFiles(input.files).finally(() => {
						input.value = "";
					});
				}}
			/>
			<div className="flex flex-wrap gap-2">
				<Button
					variant="outline"
					leftIcon={<ImagePlus size={16} aria-hidden="true" />}
					loading={uploading}
					disabled={busy || full}
					onClick={() => fileInput.current?.click()}
				>
					{uploading
						? `Mengunggah gambar… ${uploadPercent ?? 0}%`
						: "Unggah gambar"}
				</Button>
				<Button
					variant="outline"
					leftIcon={<Images size={16} aria-hidden="true" />}
					disabled={busy || full}
					onClick={() => setPickerOpen(true)}
				>
					Pilih dari Media CMS
				</Button>
			</div>
			<CmsMediaPickerSheet
				open={pickerOpen}
				onOpenChange={setPickerOpen}
				selectedIds={new Set(images.map((image) => image.mediaId))}
				onSelect={(selected) =>
					onChange((current) =>
						current.length >= CMS_MAX_IMAGES ||
						current.some((image) => image.mediaId === selected.mediaId)
							? current
							: [
									...current,
									{
										mediaId: selected.mediaId,
										altText: "",
										previewUrl: selected.previewUrl,
									},
								],
					)
				}
			/>
		</EditorCard>
	);
}
