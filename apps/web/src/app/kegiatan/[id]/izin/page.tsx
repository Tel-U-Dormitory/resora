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
import { useMutation } from "@tanstack/react-query";
import type { Route } from "next";
import { useParams, useRouter } from "next/navigation";
import * as React from "react";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import { hasPermission } from "@/lib/rbac";
import { trpc } from "@/utils/trpc";

type ExcuseKind = "LATE_EXCUSED" | "ABSENT_5K" | "ABSENT_NON_5K";

export default function AjukanIzinPage() {
	const params = useParams<{ id: string }>();
	const eventId = params?.id ?? "";
	const router = useRouter();
	const { access } = useAccess();
	const canSubmitExcuse = hasPermission(access, "excuse.submit");

	const [excuseKind, setExcuseKind] = React.useState<ExcuseKind>("LATE_EXCUSED");
	const [category5k, setCategory5k] = React.useState("");
	const [reason, setReason] = React.useState("");
	const [evidenceUrl, setEvidenceUrl] = React.useState("");
	const [feedback, setFeedback] = React.useState<string | null>(null);

	const submitMutation = useMutation(
		trpc.attendance.submitExcuseRequest.mutationOptions(),
	);

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		setFeedback(null);
		if (reason.trim().length < 3) {
			setFeedback("Isi alasan minimal 3 karakter sebelum mengirim.");
			return;
		}
		setFeedback(
			"Unggah minimal 1 bukti foto/video melalui penyimpanan R2 diperlukan oleh server untuk menyelesaikan pengajuan izin.",
		);
	}

	return (
		<RouteGuard title="Ajukan izin">
			<div
				className="mx-auto flex max-w-xl flex-col gap-5"
				data-testid="screen-ABS-05"
			>
				<h1 className="rs-text-display text-[var(--rs-ink)]">
					Ajukan izin
					<span className="text-[var(--rs-accent)]" aria-hidden="true">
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
							eyebrow={`KEGIATAN · ${eventId}`}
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
									<TextField
										id="excuse-5k"
										label="Kategori 5K"
										placeholder="Contoh: Kesehatan / Kedukaan / Keagamaan"
										value={category5k}
										onChange={(e) => setCategory5k(e.target.value)}
										required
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
										className="rounded-rs-md bg-[var(--rs-info-bg)] px-3.5 py-2.5 rs-text-footnote text-[var(--rs-info-ink)]"
									>
										{feedback}
									</p>
								)}

								<div className="flex justify-end gap-2">
									<Button
										variant="secondary"
										onClick={() =>
											router.push(`/kegiatan/${eventId}` as Route)
										}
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
