"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import { CalendarClock, CheckCircle2, Ticket, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { queryClient, trpc } from "@/utils/trpc";

const dateTimeFormatter = new Intl.DateTimeFormat("id-ID", {
	dateStyle: "medium",
	timeStyle: "short",
	timeZone: "Asia/Jakarta",
});

function formatTimestamp(iso: string) {
	return `${dateTimeFormatter.format(new Date(iso))} WIB`;
}

function registrationActionError(error: unknown) {
	if (error instanceof TRPCClientError) {
		switch (error.message) {
			case "REGISTRATION_FULL":
				return "Kuota pendaftaran sudah penuh.";
			case "ALREADY_REGISTERED":
				return "Kamu sudah terdaftar pada event ini.";
			case "REGISTRATION_NOT_AUTHORIZED":
				return "Pendaftaran belum dibuka, sudah ditutup, atau akun ini tidak memenuhi syarat.";
			case "CANCELLATION_NOT_AUTHORIZED":
				return "Batas waktu pembatalan pendaftaran telah berakhir.";
			case "REGISTRATION_NOT_ACTIVE":
				return "Pendaftaran aktif tidak ditemukan untuk dibatalkan.";
			default:
				break;
		}
	}
	return "Aksi pendaftaran belum berhasil diproses. Muat ulang lalu coba lagi.";
}

export function ParticipantRegistrationCard({ eventId }: { eventId: string }) {
	const [confirmingCancel, setConfirmingCancel] = useState(false);
	const [feedback, setFeedback] = useState("");
	const [actionError, setActionError] = useState("");

	const stateQuery = useQuery({
		...trpc.activity.getParticipantRegistrationState.queryOptions({ eventId }),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const registerMutation = useMutation({
		...trpc.activity.register.mutationOptions(),
		onSuccess: async () => {
			setActionError("");
			setFeedback("Pendaftaran event berhasil disimpan.");
			await queryClient
				.invalidateQueries({ queryKey: trpc.activity.pathKey() })
				.catch(() => undefined);
		},
		onError: (error) => {
			setFeedback("");
			setActionError(registrationActionError(error));
		},
	});

	const cancelMutation = useMutation({
		...trpc.activity.cancelRegistration.mutationOptions(),
		onSuccess: async () => {
			setConfirmingCancel(false);
			setActionError("");
			setFeedback("Pendaftaran berhasil dibatalkan dan slot dikembalikan.");
			await queryClient
				.invalidateQueries({ queryKey: trpc.activity.pathKey() })
				.catch(() => undefined);
		},
		onError: (error) => {
			setFeedback("");
			setActionError(registrationActionError(error));
		},
	});

	if (stateQuery.isPending || stateQuery.isError || !stateQuery.data) {
		return null;
	}

	const data = stateQuery.data;
	const myReg = data.myRegistration;
	const isRegistered = myReg?.status === "REGISTERED";
	const isCancelled = myReg?.status === "CANCELLED";
	const busy = registerMutation.isPending || cancelMutation.isPending;

	const statusBadge = isRegistered
		? { label: "Terdaftar", cls: "bg-success-tint text-success" }
		: data.unavailableReason === "FULL"
			? { label: "Kuota penuh", cls: "bg-danger-tint text-danger" }
			: data.unavailableReason === "NOT_OPEN_YET"
				? { label: "Belum dibuka", cls: "bg-warning-tint text-warning" }
				: data.unavailableReason === "CLOSED" ||
						data.unavailableReason === "DISABLED"
					? {
							label: "Ditutup",
							cls: "bg-surface-subtle text-muted-foreground",
						}
					: isCancelled
						? { label: "Dibatalkan", cls: "bg-warning-tint text-warning" }
						: { label: "Pendaftaran dibuka", cls: "bg-primary-tint text-link" };

	return (
		<Card className="resora-panel">
			<CardHeader
				title="Pendaftaran Event"
				icon={<Ticket size={20} aria-hidden="true" />}
				action={
					<span
						className={`inline-flex items-center rounded-md px-2.5 py-1 font-semibold text-xs ${statusBadge.cls}`}
					>
						{statusBadge.label}
					</span>
				}
			/>
			<CardContent className="space-y-4">
				<dl className="grid gap-4 text-sm sm:grid-cols-2">
					<div className="space-y-1">
						<dt className="flex items-center gap-1.5 text-muted-foreground text-xs">
							<Users size={14} aria-hidden="true" />
							Kuota peserta
						</dt>
						<dd className="font-semibold text-foreground">
							{data.capacity === null
								? `${data.registrationCount} terdaftar · Tanpa batas kuota`
								: `${data.remainingCapacity ?? 0} slot tersisa (${data.registrationCount}/${data.capacity})`}
						</dd>
					</div>
					<div className="space-y-1">
						<dt className="flex items-center gap-1.5 text-muted-foreground text-xs">
							<CalendarClock size={14} aria-hidden="true" />
							Jadwal pendaftaran
						</dt>
						<dd className="font-medium text-foreground">
							{data.window
								? `${formatTimestamp(data.window.opensAt)} – ${formatTimestamp(data.window.closesAt)}`
								: "Terbuka selama event dipublikasikan"}
						</dd>
					</div>
				</dl>

				{isRegistered && myReg && (
					<div className="flex items-start gap-2.5 rounded-xl bg-success-tint px-3.5 py-3 text-sm text-success">
						<CheckCircle2
							size={18}
							aria-hidden="true"
							className="mt-0.5 shrink-0"
						/>
						<div>
							<p className="font-semibold">Kamu sudah terdaftar</p>
							<p className="text-xs opacity-90">
								Terdaftar sejak {formatTimestamp(myReg.registeredAt)}
							</p>
						</div>
					</div>
				)}

				{!isRegistered && data.unavailableReason && (
					<p className="rounded-xl bg-surface-subtle px-3.5 py-2.5 text-muted-foreground text-sm">
						{data.unavailableReason === "FULL"
							? "Kuota pendaftaran saat ini sudah penuh."
							: data.unavailableReason === "NOT_OPEN_YET"
								? "Pendaftaran belum dibuka. Kembali lagi sesuai jadwal buka."
								: data.unavailableReason === "NOT_ELIGIBLE"
									? "Pendaftaran peserta mandiri hanya tersedia untuk akun SR dan DT aktif."
									: "Pendaftaran untuk event ini sedang tidak dibuka."}
					</p>
				)}

				{feedback && (
					<p
						role="status"
						className="rounded-xl bg-success-tint px-3.5 py-2.5 font-medium text-sm text-success"
					>
						{feedback}
					</p>
				)}
				{actionError && (
					<p
						role="alert"
						className="rounded-xl bg-danger-tint px-3.5 py-2.5 font-medium text-danger text-sm"
					>
						{actionError}
					</p>
				)}

				<div className="flex flex-wrap items-center justify-between gap-3 border-border border-t pt-4">
					<div className="flex flex-wrap items-center gap-2">
						{!isRegistered && data.canRegister && (
							<Button
								type="button"
								loading={registerMutation.isPending}
								disabled={busy}
								onClick={() => {
									setFeedback("");
									setActionError("");
									registerMutation.mutate({ eventId });
								}}
							>
								{registerMutation.isPending
									? "Mendaftarkan…"
									: "Daftar sekarang"}
							</Button>
						)}

						{isRegistered && myReg && data.canCancel && !confirmingCancel && (
							<Button
								type="button"
								variant="outline"
								disabled={busy}
								onClick={() => {
									setActionError("");
									setConfirmingCancel(true);
								}}
							>
								Batalkan pendaftaran
							</Button>
						)}

						{isRegistered && myReg && data.canCancel && confirmingCancel && (
							<div className="flex flex-wrap items-center gap-2">
								<span className="text-muted-foreground text-xs">
									Yakin batalkan pendaftaran ini?
								</span>
								<Button
									type="button"
									variant="outline"
									size="sm"
									disabled={busy}
									onClick={() => setConfirmingCancel(false)}
								>
									Tidak
								</Button>
								<Button
									type="button"
									variant="danger"
									size="sm"
									loading={cancelMutation.isPending}
									disabled={busy}
									onClick={() => {
										setFeedback("");
										setActionError("");
										cancelMutation.mutate({
											eventId,
											registrationId: myReg.registrationId,
										});
									}}
								>
									{cancelMutation.isPending ? "Membatalkan…" : "Ya, batalkan"}
								</Button>
							</div>
						)}
					</div>

					<Link
						href="/events?view=registration-history"
						className="focus-ring rounded-md font-semibold text-link text-xs hover:underline"
					>
						Lihat riwayat pendaftaran
					</Link>
				</div>
			</CardContent>
		</Card>
	);
}
