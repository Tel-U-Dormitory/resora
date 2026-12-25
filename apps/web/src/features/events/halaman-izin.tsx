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
import { useParams } from "next/navigation";
import * as React from "react";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import {
	CATEGORY_5K_OPTIONS,
	EvidenceUploader,
	useEvidenceUploads,
} from "@/features/attendance/public";
import { useDraf } from "@/lib/draf";
import { perute, useRouter } from "@/lib/navigasi";
import { notify } from "@/lib/notify";
import { hasPermission } from "@/lib/rbac";
import { trpc } from "@/utils/trpc";

type ExcuseKind = "LATE_EXCUSED" | "ABSENT_5K" | "ABSENT_NON_5K";

export function HalamanIzin() {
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
	const [reasonError, setReasonError] = React.useState<string>();
	const hapusDraf = useDraf(
		`resora-izin:${eventId}`,
		{ excuseKind, category5k, reason, evidenceUrl },
		(d) => {
			setExcuseKind(d.excuseKind);
			setCategory5k(d.category5k);
			setReason(d.reason);
			setEvidenceUrl(d.evidenceUrl);
		},
	);
	const [feedback, setFeedback] = React.useState<string | null>(null);
	const submitMutation = useMutation(
		trpc.attendance.submitExcuseRequest.mutationOptions(),
	);
	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		setFeedback(null);
		setEvidenceError(null);
		if (reason.trim().length < 3) {
			setReasonError("Isi alasan minimal 3 karakter.");
			return;
		}
		if (uploads.busy) {
			setFeedback("Sebentar, buktinya masih diunggah.");
			return;
		}
		if (uploads.mediaIds.length === 0) {
			setEvidenceError(
				uploads.hasError
					? "Buktinya gagal terunggah. Coba lagi, atau pilih berkas lain."
					: "Buktinya belum ada. Tambahkan minimal 1 foto atau video, ya.",
			);
			document
				.getElementById("bukti-izin")
				?.scrollIntoView({ block: "center", behavior: "smooth" });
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
					? "Izinnya belum terkirim. Cek isiannya, lalu coba lagi."
					: "Izinnya belum terkirim. Coba lagi, ya.",
			);
			return;
		}
		hapusDraf();
		notify.success(
			`Izin terkirim! Tinggal tunggu keputusan ${hasPermission(access, "dt.portal") ? "Adaptif" : "HCO"}.`,
		);
		perute.kembaliKe(`/kegiatan/${eventId}`);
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
				<h1 className="rs-text-page-title text-[var(--rs-ink)]">Ajukan izin</h1>
				{!canSubmitExcuse ? (
					<EmptyState
						illustration={<ClipboardText size={44} weight="duotone" />}
						title="Pengajuan izin belum tersedia untuk akun ini"
						description="Pengajuan izin kehadiran hanya untuk Senior Resident dan Dorm Team."
						action={
							<Button
								variant="secondary"
								onClick={() => router.push("/kegiatan")}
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
							<form
								onSubmit={handleSubmit}
								noValidate
								className="flex flex-col gap-4"
							>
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
									error={reasonError}
									maxLength={1000}
									onChange={(e) => {
										setReason(e.target.value);
										setReasonError(undefined);
									}}
									required
								/>
								<div id="bukti-izin">
									<EvidenceUploader uploads={uploads} error={evidenceError} />
								</div>
								<TextField
									id="excuse-url"
									label="Tautan bukti (opsional)"
									placeholder="https://..."
									value={evidenceUrl}
									onChange={(e) => setEvidenceUrl(e.target.value)}
								/>
								{feedback && (
									<p
										role="alert"
										className="rs-text-support rounded-rs-md bg-[var(--rs-danger-bg)] px-3.5 py-2.5 text-[var(--rs-danger-ink)]"
									>
										{feedback}
									</p>
								)}
								<div className="flex justify-end gap-2">
									<Button
										variant="secondary"
										onClick={() => {
											hapusDraf();
											perute.kembaliKe(`/kegiatan/${eventId}`);
										}}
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
