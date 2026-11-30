"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Checkbox } from "@resora/ui/components/checkbox";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	CircleCheckBig,
	EyeOff,
	Globe,
	Heart,
	Inbox,
	Lightbulb,
	ListChecks,
	MessageSquareWarning,
	ShieldCheck,
	TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { type ReactNode, useId, useState } from "react";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
} from "@/components/native/list";
import { AppBarAction, Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { trpc, trpcClient } from "@/utils/trpc";
import {
	ASPIRATION_BODY_MAX,
	ASPIRATION_BODY_MIN,
	ASPIRATION_CATEGORIES,
	ASPIRATION_CATEGORY_LABELS,
	type AspirationCategory,
	aspirationErrorMessage,
	categoryHint,
} from "./aspiration-ui";

const categoryIcon: Record<AspirationCategory, ReactNode> = {
	SARAN: <Lightbulb aria-hidden="true" />,
	KRITIK: <MessageSquareWarning aria-hidden="true" />,
	APRESIASI: <Heart aria-hidden="true" />,
	KELUHAN: <TriangleAlert aria-hidden="true" />,
};

const GENERAL = "GENERAL";

export function AspirationSubmit({ canManage }: { canManage: boolean }) {
	const queryClient = useQueryClient();
	const bodyId = useId();
	const targetId = useId();
	const ackId = useId();
	const [category, setCategory] = useState<AspirationCategory | null>(null);
	const [target, setTarget] = useState<string>(GENERAL);
	const [body, setBody] = useState("");
	const [acknowledged, setAcknowledged] = useState(false);
	const [policyOpen, setPolicyOpen] = useState(false);
	const [showErrors, setShowErrors] = useState(false);
	const [sent, setSent] = useState<{ remainingToday: number } | null>(null);

	const context = useQuery({
		...trpc.aspiration.submissionContext.queryOptions(),
		meta: { errorHandledLocally: true },
	});

	const submit = useMutation({
		mutationFn: () =>
			trpcClient.aspiration.submit.mutate({
				category: category as AspirationCategory,
				body: body.trim(),
				targetBuildingId: target === GENERAL ? null : target,
				acknowledgedPolicy: true,
			}),
		onSuccess: (result) => {
			setSent({ remainingToday: result.remainingToday });
			setCategory(null);
			setTarget(GENERAL);
			setBody("");
			setAcknowledged(false);
			setShowErrors(false);
			void queryClient.invalidateQueries({
				queryKey: trpc.aspiration.submissionContext.queryKey(),
			});
			window.scrollTo({ top: 0 });
		},
	});

	const trimmed = body.trim().length;
	const errors = {
		category: !category ? "Pilih jenis aspirasi." : null,
		body:
			trimmed < ASPIRATION_BODY_MIN
				? `Tulis minimal ${ASPIRATION_BODY_MIN} karakter.`
				: null,
		ack: !acknowledged ? "Centang untuk menyatakan kamu sudah membaca." : null,
	};
	const remaining = context.data?.remainingToday;
	const quotaExhausted = remaining === 0;

	function onSubmit(event: React.FormEvent) {
		event.preventDefault();
		if (errors.category || errors.body || errors.ack) {
			setShowErrors(true);
			const first = errors.category
				? "aspiration-category"
				: errors.body
					? bodyId
					: ackId;
			document.getElementById(first)?.focus();
			return;
		}
		submit.mutate();
	}

	const actions = canManage ? (
		<AppBarAction
			label="Kelola aspirasi masuk"
			icon={<Inbox aria-hidden="true" />}
			href="/aspirasi/kelola"
		/>
	) : undefined;

	if (sent)
		return (
			<Page title="Aspirasi Anonim" actions={actions}>
				<div
					role="status"
					className="mx-auto flex w-full max-w-lg flex-col items-center gap-3 rounded-2xl bg-surface px-5 py-8 text-center shadow-[0_0_0_1px_var(--border)] sm:px-8 sm:py-10"
				>
					<span className="flex size-14 items-center justify-center rounded-full bg-[var(--success-tint)] text-success">
						<CircleCheckBig size={28} aria-hidden="true" />
					</span>
					<h2 className="font-bold text-foreground text-lg">
						Aspirasi kamu sudah diterima
					</h2>
					<p className="max-w-sm text-muted-foreground text-sm">
						Pengelola aspirasi akan membacanya tanpa mengetahui siapa
						pengirimnya. Karena anonim, kamu tidak akan menerima kabar tindak
						lanjut secara pribadi.
					</p>
					<p className="text-muted-foreground text-xs">
						Sisa kiriman hari ini: {sent.remainingToday}
					</p>
					<div className="mt-2 flex w-full max-w-sm flex-col gap-2">
						{sent.remainingToday > 0 && (
							<Button size="lg" fullWidth onClick={() => setSent(null)}>
								Kirim aspirasi lain
							</Button>
						)}
						<Link
							href="/dashboard"
							className="focus-ring inline-flex h-11 items-center justify-center rounded-xl border border-border bg-surface px-5 font-semibold text-foreground text-sm hover:bg-surface-subtle"
						>
							Kembali ke Beranda
						</Link>
					</div>
				</div>
			</Page>
		);

	return (
		<Page
			title="Aspirasi Anonim"
			subtitle="Sampaikan saran, kritik, apresiasi, atau keluhan"
			actions={actions}
		>
			{/* Mobile: privacy summary above the form. ≥1024px: form left, summary as a sticky side panel. */}
			<div className="grid w-full max-w-5xl gap-5 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start lg:gap-6 min-[1200px]:max-w-none min-[1200px]:grid-cols-[minmax(0,1fr)_20rem]">
				<section
					aria-labelledby="aspiration-privacy"
					className="rounded-2xl bg-[var(--success-tint)] p-4 lg:sticky lg:top-24 lg:order-2"
				>
					<h2
						id="aspiration-privacy"
						className="flex items-center gap-2 font-bold text-foreground text-sm"
					>
						<ShieldCheck
							size={18}
							aria-hidden="true"
							className="text-success"
						/>
						Identitasmu tidak dikirim bersama aspirasi
					</h2>
					<ul className="mt-2 space-y-1.5 text-[0.8125rem] text-foreground leading-5">
						<li className="flex gap-2">
							<EyeOff
								size={15}
								aria-hidden="true"
								className="mt-0.5 shrink-0 text-text-secondary"
							/>
							Pengelola (HCO) hanya melihat isi, jenis, tujuan, dan waktu kirim.
						</li>
						<li className="flex gap-2">
							<Globe
								size={15}
								aria-hidden="true"
								className="mt-0.5 shrink-0 text-text-secondary"
							/>
							Sebagian aspirasi bisa ditampilkan di website setelah disunting
							dan dihapus data pribadinya.
						</li>
					</ul>
					<button
						type="button"
						className="n-text-action mt-1 -ml-2"
						onClick={() => setPolicyOpen(true)}
					>
						Baca kebijakan privasi & moderasi
					</button>
				</section>

				<div className="min-w-0 lg:order-1">
					{context.isPending ? (
						<ListSkeleton rows={3} label="Memuat formulir aspirasi…" />
					) : context.isError ? (
						<ListMessage
							alert
							tone="danger"
							icon={<TriangleAlert aria-hidden="true" />}
							title="Formulir tidak dapat dimuat"
							description={aspirationErrorMessage(context.error)}
							action={
								<Button
									variant="outline"
									onClick={() => void context.refetch()}
								>
									Coba lagi
								</Button>
							}
						/>
					) : (
						<form
							noValidate
							onSubmit={onSubmit}
							className="flex flex-col gap-5"
						>
							<fieldset
								className="space-y-2"
								aria-describedby={
									showErrors && errors.category
										? "aspiration-category-error"
										: undefined
								}
							>
								<legend className="mb-2 font-semibold text-foreground text-sm">
									Jenis aspirasi
								</legend>
								<div className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
									{ASPIRATION_CATEGORIES.map((code, index) => (
										<label
											key={code}
											className={cn(
												"flex min-h-[4.5rem] cursor-pointer flex-col items-start gap-1 rounded-2xl border bg-surface p-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--ring)] has-[:focus-visible]:outline-offset-2 [&_svg]:size-5",
												category === code
													? "border-primary bg-[var(--primary-tint)] text-primary-text"
													: "border-border text-foreground active:bg-surface-subtle",
											)}
										>
											<input
												type="radio"
												name="aspiration-category"
												id={index === 0 ? "aspiration-category" : undefined}
												value={code}
												checked={category === code}
												onChange={() => setCategory(code)}
												aria-invalid={showErrors && Boolean(errors.category)}
												className="sr-only"
											/>
											<span className="flex items-center gap-2 font-semibold text-sm">
												{categoryIcon[code]}
												{ASPIRATION_CATEGORY_LABELS[code]}
											</span>
											<span className="text-muted-foreground text-xs leading-4">
												{categoryHint[code]}
											</span>
										</label>
									))}
								</div>
								{showErrors && errors.category && (
									<p
										id="aspiration-category-error"
										className="text-danger text-xs"
									>
										{errors.category}
									</p>
								)}
							</fieldset>

							<div className="space-y-1.5">
								<Label htmlFor={targetId} className="font-semibold text-sm">
									Ditujukan untuk
								</Label>
								<Select
									id={targetId}
									value={target}
									onChange={(event) => setTarget(event.target.value)}
									className="h-11"
								>
									<option value={GENERAL}>Seluruh asrama (umum)</option>
									{context.data.buildings.map((building) => (
										<option key={building.id} value={building.id}>
											{building.name}
										</option>
									))}
								</Select>
							</div>

							<div className="space-y-1.5">
								<div className="flex items-baseline justify-between gap-3">
									<Label htmlFor={bodyId} className="font-semibold text-sm">
										Isi aspirasi
									</Label>
									<span
										className={cn(
											"text-xs tabular-nums",
											body.length > ASPIRATION_BODY_MAX
												? "text-danger"
												: "text-muted-foreground",
										)}
										aria-live="polite"
									>
										{body.length}/{ASPIRATION_BODY_MAX}
									</span>
								</div>
								<Textarea
									id={bodyId}
									rows={6}
									maxLength={ASPIRATION_BODY_MAX}
									value={body}
									onChange={(event) => setBody(event.target.value)}
									placeholder="Ceritakan apa yang terjadi dan apa harapanmu…"
									aria-invalid={showErrors && Boolean(errors.body)}
									aria-describedby={`${bodyId}-hint${showErrors && errors.body ? ` ${bodyId}-error` : ""}`}
									className="min-h-36 text-[0.9375rem]"
								/>
								<p
									id={`${bodyId}-hint`}
									className="text-muted-foreground text-xs"
								>
									Agar tetap anonim, jangan tulis nama, NIM, nomor kamar, atau
									nomor HP kamu sendiri.
								</p>
								{showErrors && errors.body && (
									<p id={`${bodyId}-error`} className="text-danger text-xs">
										{errors.body}
									</p>
								)}
							</div>

							<div className="space-y-1">
								<div className="flex items-start gap-3 rounded-xl border border-border bg-surface p-3">
									<Checkbox
										id={ackId}
										checked={acknowledged}
										onCheckedChange={(checked) => setAcknowledged(checked)}
										aria-invalid={showErrors && Boolean(errors.ack)}
										className="mt-0.5 size-5 rounded-md"
									/>
									<Label
										htmlFor={ackId}
										className="font-normal text-foreground text-sm leading-5"
									>
										Saya sudah membaca kebijakan privasi & moderasi dan memahami
										bahwa aspirasi dapat ditinjau, ditolak, atau dipublikasikan
										setelah disunting.
									</Label>
								</div>
								{showErrors && errors.ack && (
									<p className="text-danger text-xs">{errors.ack}</p>
								)}
							</div>

							{submit.isError && (
								<p
									role="alert"
									className="rounded-xl bg-[var(--danger-tint)] px-3 py-2.5 text-danger text-sm"
								>
									{aspirationErrorMessage(submit.error)}
								</p>
							)}

							<div className="sticky bottom-[calc(var(--n-bottom-space,0px)+0.5rem)] z-10 -mx-1 rounded-2xl bg-[var(--canvas)]/95 px-1 pt-1 backdrop-blur-sm min-[1200px]:static min-[1200px]:bg-transparent">
								<Button
									type="submit"
									size="lg"
									fullWidth
									loading={submit.isPending}
									disabled={quotaExhausted}
								>
									Kirim aspirasi
								</Button>
								<p className="mt-1.5 text-center text-muted-foreground text-xs">
									{quotaExhausted
										? "Batas 3 aspirasi per hari sudah tercapai. Kirim lagi besok."
										: `Sisa kiriman hari ini: ${remaining} dari ${context.data.dailyLimit}`}
								</p>
							</div>
						</form>
					)}
				</div>
			</div>

			<BottomSheet
				open={policyOpen}
				onOpenChange={setPolicyOpen}
				title="Kebijakan privasi & moderasi"
				footer={
					<Button size="lg" fullWidth onClick={() => setPolicyOpen(false)}>
						Mengerti
					</Button>
				}
			>
				<PolicyContent />
			</BottomSheet>
		</Page>
	);
}

// FR-ASP-004/021: every claim here must match the technical design (see
// docs/modules/aspirasi/prd.md §4). Update both together.
function PolicyContent() {
	return (
		<div className="space-y-4 text-foreground text-sm leading-6">
			<ListGroup label="Ringkasan kebijakan">
				<ListRow
					leading={<ShieldCheck />}
					tone="success"
					title="Tanpa identitas"
					supporting="Aspirasi disimpan tanpa nama, NIM, atau tautan ke akunmu."
				/>
				<ListRow
					leading={<EyeOff />}
					tone="info"
					title="Pengelola tidak tahu pengirim"
					supporting="HCO hanya melihat isi, jenis, tujuan, dan waktu kirim (dibulatkan ke menit)."
				/>
				<ListRow
					leading={<ListChecks />}
					tone="warning"
					title="Ditinjau manual"
					supporting="Spam, serangan pribadi, atau pelanggaran privasi dapat ditolak."
				/>
				<ListRow
					leading={<Globe />}
					tone="accent"
					title="Publikasi terpisah"
					supporting="Hanya aspirasi terpilih yang tampil di website, setelah disunting dan diperiksa pengelola kedua."
				/>
			</ListGroup>
			<section className="space-y-2">
				<h3 className="font-semibold">Mengapa harus login?</h3>
				<p className="text-text-secondary">
					Login hanya memastikan kamu penghuni aktif dan membatasi kiriman
					berulang (maksimal 3 per hari, jeda 1 menit). Penghitung batas memakai
					kode acak satu arah, bukan akunmu, dan tidak terhubung ke aspirasi
					mana pun.
				</p>
			</section>
			<section className="space-y-2">
				<h3 className="font-semibold">Batas anonimitas</h3>
				<p className="text-text-secondary">
					Isi tulisanmu sendiri bisa membuka identitas. Hindari menyebut nama,
					nomor kamar, atau detail yang hanya diketahui sedikit orang. Aspirasi
					yang menyangkut konflik, kesehatan, atau data pribadi akan ditangani
					secara internal dan tidak dipublikasikan.
				</p>
			</section>
			<section className="space-y-2">
				<h3 className="font-semibold">Tindak lanjut</h3>
				<p className="text-text-secondary">
					Pengelola mencatat status (masuk, ditinjau, ditindaklanjuti, selesai).
					Tidak semua aspirasi pasti ditindaklanjuti, dan karena anonim kamu
					tidak menerima kabar secara pribadi.
				</p>
			</section>
		</div>
	);
}
