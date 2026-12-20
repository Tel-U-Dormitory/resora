"use client";

import { ClipboardText } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import {
	SelectField,
	TextAreaField,
	TextField,
} from "@resora/ui/components/field";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import { useParams, useRouter } from "next/navigation";
import * as React from "react";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import {
	CATEGORY_5K_OPTIONS,
	EvidenceUploader,
	useEvidenceUploads,
} from "@/features/attendance/public";
import { notify } from "@/lib/notify";
import { hasPermission } from "@/lib/rbac";
import { trpc } from "@/utils/trpc";

type ExcuseKind = "LATE_EXCUSED" | "ABSENT_5K" | "ABSENT_NON_5K";

export default function AjukanIzinPage() {
	const params = useParams<{ id: string }>();
	const eventId = params?.id ?? "";
	const router = useRouter();
	const { access } = useAccess();
	const canSubmitExcuse = hasPermission(access, "excuse.submit");
	const eventsQuery = useQuery({
		...trpc.attendance.list.queryOptions({}),
		enabled: access.authenticated && Boolean(eventId),
		retry: false,
	});
	const eventTitle = eventsQuery.data?.events.find(
		(ev) => ev.id === eventId,
	)?.title;

	const [excuseKind, setExcuseKind] =
		React.useState<ExcuseKind>("LATE_EXCUSED");
	const [category5k, setCategory5k] = React.useState<string>(
		CATEGORY_5K_OPTIONS[0],
	);
	const uploads = useEvidenceUploads();
	const [evidenceError, setEvidenceError] = React.useState<string | null>(null);
	const [reason, setReason] = React.useState("");
	const [evidenceUrl, setEvidenceUrl] = React.useState("");
	const [feedback, setFeedback] = React.useState<string | null>(null);

	const submitMutation = useMutation(
		trpc.attendance.submitExcuseRequest.mutationOptions(),
	);

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		setFeedback(null);
		setEvidenceError(null);
		if (reason.trim().length < 3) {
			setFeedback("Isi alasan minimal 3 karakter sebelum mengirim.");
			return;
		}
		if (uploads.busy) {
			setFeedback("Tunggu unggahan bukti selesai dulu.");
			return;
		}
		if (uploads.mediaIds.length === 0) {
			setEvidenceError(
				uploads.hasError
					? "Unggahan bukti gagal. Coba unggah lagi atau pilih berkas lain."
					: "Tambahkan minimal 1 bukti foto atau video sebelum mengirim.",
			);
			setFeedback("Izin butuh bukti: unggah minimal 1 foto atau video.");
			return;
		}
		try {
			await submitMutation.mutateAsync({
				eventId,
				excuseKind,
				category5k: excuseKind === "ABSENT_5K" ? category5k : null,
				reason: reason.trim(),
				evidenceUrl: evidenceUrl.trim() || null,
				mediaIds: uploads.mediaIds,
			});
		} catch (error) {
			setFeedback(
				error instanceof Error && error.message
					? "Izin belum terkirim. Periksa isian lalu coba lagi."
					: "Izin belum terkirim. Coba lagi.",
			);
			return;
		}
		notify.success("Izin terkirim. Menunggu keputusan HCO.");
		router.push(`/kegiatan/${eventId}` as Route);
	}

	return (
		<RouteGuard
			title="Ajukan izin"
			hideBottomNav
			trail={[
				{
					label: eventTitle ?? "Detail kegiatan",
					href: `/kegiatan/${eventId}`,
				},
				{ label: "Ajukan izin" },
			]}
		>
			<div
				className="mx-auto flex max-w-xl flex-col gap-5"
				data-testid="screen-ABS-05"
			>
				<h1 className="rs-text-page-title text-[var(--rs-ink)]">
					Ajukan izin
					<span className="rs-heading-dot" aria-hidden="true">
						.
					</span>
				</h1>

				{!canSubmitExcuse ? (
					<EmptyState
						illustration={<ClipboardText size={44} weight="duotone" />}
						title="Pengajuan izin belum tersedia untuk akun ini"
						description="Prosedur pengajuan izin di backend saat ini hanya terbuka untuk Senior Resident (dicatat di docs-impl/backlog.md)."
						action={
							<Button
								variant="secondary"
								onClick={() => router.push("/kegiatan" as Route)}
							>
								Kembali ke Kegiatan
							</Button>
						}
					/>
				) : (
					<Card>
						<CardHeader
							eyebrow={eventTitle ?? "Kegiatan"}
							title="Formulir izin kehadiran"
						/>
						<CardBody>
							<form onSubmit={handleSubmit} className="flex flex-col gap-4">
								<SelectField
									id="excuse-kind"
									label="Jenis izin"
									value={excuseKind}
									onChange={(e) => setExcuseKind(e.target.value as ExcuseKind)}
									options={[
										{ value: "LATE_EXCUSED", label: "Terlambat berizin" },
										{ value: "ABSENT_5K", label: "Tidak hadir (5K)" },
										{ value: "ABSENT_NON_5K", label: "Tidak hadir (Non-5K)" },
									]}
								/>

								{excuseKind === "ABSENT_5K" && (
									<SelectField
										id="excuse-5k"
										label="Kategori 5K"
										value={category5k}
										onChange={(e) => setCategory5k(e.target.value)}
										options={CATEGORY_5K_OPTIONS.map((value) => ({
											value,
											label: value,
										}))}
									/>
								)}

								<TextAreaField
									id="excuse-reason"
									label="Alasan izin"
									placeholder="Jelaskan alasan singkat kamu"
									counter={`${reason.length}/1000`}
									value={reason}
									onChange={(e) => setReason(e.target.value)}
									required
								/>

								<EvidenceUploader uploads={uploads} error={evidenceError} />

								<TextField
									id="excuse-url"
									label="Tautan bukti tambahan (opsional)"
									placeholder="https://..."
									value={evidenceUrl}
									onChange={(e) => setEvidenceUrl(e.target.value)}
								/>

								{feedback && (
									<p
										role="status"
										className="rs-text-meta rounded-rs-md bg-[var(--rs-info-bg)] px-3.5 py-2.5 text-[var(--rs-info-ink)]"
									>
										{feedback}
									</p>
								)}

								<div className="flex justify-end gap-2">
									<Button
										variant="secondary"
										onClick={() => router.push(`/kegiatan/${eventId}` as Route)}
										disabled={submitMutation.isPending}
									>
										Batal
									</Button>
									<Button
										type="submit"
										variant="primary"
										loading={submitMutation.isPending}
										loadingLabel="Mengirim…"
									>
										Kirim izin
									</Button>
								</div>
							</form>
						</CardBody>
					</Card>
				)}
			</div>
		</RouteGuard>
	);
}
