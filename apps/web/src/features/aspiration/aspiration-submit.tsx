"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Checkbox } from "@resora/ui/components/checkbox";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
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
import { type ReactNode, useId, useState } from "react";
import { toast } from "sonner";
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
			toast.success("Aspirasi kamu sudah diterima", {
				description: `Pengelola membacanya tanpa tahu pengirimnya, jadi tidak ada kabar tindak lanjut pribadi. Sisa kiriman hari ini: ${result.remainingToday}.`,
			});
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
		onError: (error) => toast.error(aspirationErrorMessage(error)),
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

	return (
		<Page
			title="Aspirasi Anonim"
			subtitle="Sampaikan saran, kritik, apresiasi, atau keluhan"
			actions={actions}
		>
			{/* Single column on every width; the privacy promise is one quiet
			    line, the details live in the policy sheet. */}
			<div className="grid w-full max-w-2xl gap-4 min-[1200px]:mx-auto">
				<p
					id="aspiration-privacy"
					className="flex min-w-0 items-center gap-2 font-normal text-caption text-text-secondary"
				>
					<ShieldCheck
						size={16}
						aria-hidden="true"
						className="shrink-0 text-success"
					/>
					<span className="min-w-0 flex-1">
						Anonim: identitasmu tidak dikirim bersama aspirasi.
					</span>
					<button
						type="button"
						className="n-text-action -my-2 shrink-0"
						onClick={() => setPolicyOpen(true)}
					>
						Kebijakan
					</button>
				</p>

				<div className="min-w-0">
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
								<legend className="mb-2 text-foreground text-label">
									Jenis aspirasi
								</legend>
								<div className="grid grid-cols-2 gap-2 md:grid-cols-4">
									{ASPIRATION_CATEGORIES.map((code, index) => (
										<label
											key={code}
											className={cn(
												"relative flex cursor-pointer flex-col items-start gap-0.5 rounded-2xl border bg-surface py-2.5 pr-9 pl-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--ring)] has-[:focus-visible]:outline-offset-2 [&_svg]:size-[1.125rem]",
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
											<span
												aria-hidden="true"
												className={cn(
													"absolute top-3 right-3 flex size-[1.125rem] items-center justify-center rounded-full border-2 bg-surface transition-colors",
													category === code
														? "border-primary"
														: "border-[var(--border-control)]",
												)}
											>
												{category === code && (
													<span className="size-2 rounded-full bg-primary" />
												)}
											</span>
											<span className="flex items-center gap-2 text-label">
												{categoryIcon[code]}
												{ASPIRATION_CATEGORY_LABELS[code]}
											</span>
											<span className="font-normal text-caption text-muted-foreground">
												{categoryHint[code]}
											</span>
										</label>
									))}
								</div>
								{showErrors && errors.category && (
									<p
										id="aspiration-category-error"
										className="font-normal text-caption text-danger"
									>
										{errors.category}
									</p>
								)}
							</fieldset>

							<div className="space-y-1.5">
								<Label htmlFor={targetId} className="text-foreground">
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
									<Label htmlFor={bodyId} className="text-foreground">
										Isi aspirasi
									</Label>
									<span
										className={cn(
											"font-normal text-caption tabular-nums",
											body.length > ASPIRATION_BODY_MAX
												? "text-danger"
												: "text-muted-foreground",
										)}
									>
										{trimmed < ASPIRATION_BODY_MIN
											? `Min. ${ASPIRATION_BODY_MIN} karakter · `
											: ""}
										{body.length}/{ASPIRATION_BODY_MAX}
									</span>
								</div>
								<Textarea
									id={bodyId}
									rows={5}
									maxLength={ASPIRATION_BODY_MAX}
									value={body}
									onChange={(event) => setBody(event.target.value)}
									placeholder="Ceritakan apa yang terjadi dan apa harapanmu…"
									aria-invalid={showErrors && Boolean(errors.body)}
									aria-describedby={`${bodyId}-hint${showErrors && errors.body ? ` ${bodyId}-error` : ""}`}
									className="min-h-32 text-body"
								/>
								<p
									id={`${bodyId}-hint`}
									className="font-normal text-caption text-muted-foreground"
								>
									Agar tetap anonim, jangan tulis nama, NIM, nomor kamar, atau
									nomor HP kamu sendiri.
								</p>
								{showErrors && errors.body && (
									<p
										id={`${bodyId}-error`}
										className="font-normal text-caption text-danger"
									>
										{errors.body}
									</p>
								)}
							</div>

							<div className="space-y-1">
								<div className="flex items-start gap-3 py-1">
									<Checkbox
										id={ackId}
										checked={acknowledged}
										onCheckedChange={(checked) => setAcknowledged(checked)}
										aria-invalid={showErrors && Boolean(errors.ack)}
										className="mt-0.5 size-5 rounded-md"
									/>
									<Label
										htmlFor={ackId}
										className="font-normal text-foreground text-support"
									>
										Saya sudah membaca kebijakan privasi & moderasi dan memahami
										bahwa aspirasi dapat ditinjau, ditolak, atau dipublikasikan
										setelah disunting.
									</Label>
								</div>
								{showErrors && errors.ack && (
									<p className="font-normal text-caption text-danger">
										{errors.ack}
									</p>
								)}
							</div>

							<div className="pt-1">
								<Button
									type="submit"
									size="lg"
									fullWidth
									loading={submit.isPending}
									disabled={quotaExhausted || !acknowledged}
								>
									Kirim aspirasi
								</Button>
								<p className="mt-1.5 text-center font-normal text-caption text-muted-foreground">
									{quotaExhausted
										? "Batas 3 aspirasi per hari sudah tercapai. Kirim lagi besok."
										: !acknowledged
											? "Centang persetujuan kebijakan di atas untuk mengirim."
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
		<div className="space-y-4 text-body text-foreground">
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
