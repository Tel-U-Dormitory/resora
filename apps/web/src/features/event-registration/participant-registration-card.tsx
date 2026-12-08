"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { useMutation, useQuery } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import { CheckCircle2, Ticket, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import {
	DetailList,
	ListGroup,
	ListRow,
	SectionLabel,
	type Tone,
} from "@/components/native/list";
import { Button } from "@/components/ui/button";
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
	const [infoOpen, setInfoOpen] = useState(false);

	const stateQuery = useQuery({
		...trpc.activity.getParticipantRegistrationState.queryOptions({ eventId }),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const registerMutation = useMutation({
		...trpc.activity.register.mutationOptions(),
		onSuccess: async () => {
			toast.success("Pendaftaran event berhasil disimpan.");
			await queryClient
				.invalidateQueries({ queryKey: trpc.activity.pathKey() })
				.catch(() => undefined);
		},
		onError: (error) => {
			toast.error(registrationActionError(error));
		},
	});

	const cancelMutation = useMutation({
		...trpc.activity.cancelRegistration.mutationOptions(),
		onSuccess: async () => {
			setConfirmingCancel(false);
			toast.success("Pendaftaran berhasil dibatalkan dan slot dikembalikan.");
			await queryClient
				.invalidateQueries({ queryKey: trpc.activity.pathKey() })
				.catch(() => undefined);
		},
		onError: (error) => {
			toast.error(registrationActionError(error));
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

	const status: { label: string; tone: Tone } = isRegistered
		? { label: "Terdaftar", tone: "success" }
		: data.unavailableReason === "FULL"
			? { label: "Kuota penuh", tone: "danger" }
			: data.unavailableReason === "NOT_OPEN_YET"
				? { label: "Belum dibuka", tone: "warning" }
				: data.unavailableReason === "CLOSED" ||
						data.unavailableReason === "DISABLED"
					? { label: "Ditutup", tone: "neutral" }
					: isCancelled
						? { label: "Dibatalkan", tone: "warning" }
						: { label: "Pendaftaran dibuka", tone: "primary" };
	const quota =
		data.capacity === null
			? `${data.registrationCount} terdaftar · tanpa batas kuota`
			: `${data.remainingCapacity ?? 0} slot tersisa (${data.registrationCount}/${data.capacity})`;
	const unavailableText =
		data.unavailableReason === "FULL"
			? "Kuota pendaftaran saat ini sudah penuh."
			: data.unavailableReason === "NOT_OPEN_YET"
				? "Pendaftaran belum dibuka. Kembali lagi sesuai jadwal buka."
				: data.unavailableReason === "NOT_ELIGIBLE"
					? "Pendaftaran peserta mandiri hanya tersedia untuk akun SR dan DT aktif."
					: "Pendaftaran untuk event ini sedang tidak dibuka.";

	return (
		<section aria-labelledby="event-registration-title" className="grid gap-2">
			<SectionLabel
				id="event-registration-title"
				action={
					<Link
						href="/events?view=registration-history"
						className="n-text-action"
					>
						Riwayat
					</Link>
				}
			>
				Pendaftaran
			</SectionLabel>
			<ListGroup label="Pendaftaran kegiatan">
				<ListRow
					leading={isRegistered ? <CheckCircle2 /> : <Ticket />}
					tone={status.tone}
					title={isRegistered ? "Kamu sudah terdaftar" : status.label}
					supporting={
						isRegistered && myReg
							? `Sejak ${formatTimestamp(myReg.registeredAt)}`
							: !isRegistered && data.unavailableReason
								? unavailableText
								: quota
					}
				/>
				<ListRow
					leading={<Users />}
					tone="info"
					title="Kuota & jadwal"
					supporting={quota}
					onClick={() => setInfoOpen(true)}
					chevron
				/>
			</ListGroup>

			{!isRegistered && data.canRegister && (
				<Button
					type="button"
					size="lg"
					fullWidth
					loading={registerMutation.isPending}
					disabled={busy}
					onClick={() => {
						registerMutation.mutate({ eventId });
					}}
				>
					{registerMutation.isPending ? "Mendaftarkan…" : "Daftar sekarang"}
				</Button>
			)}
			{isRegistered && myReg && data.canCancel && (
				<button
					type="button"
					className="n-text-action justify-self-center text-danger"
					disabled={busy}
					onClick={() => {
						setConfirmingCancel(true);
					}}
				>
					Batalkan pendaftaran
				</button>
			)}

			<BottomSheet
				open={infoOpen}
				onOpenChange={setInfoOpen}
				title="Kuota & jadwal pendaftaran"
			>
				<DetailList
					items={[
						{ label: "Kuota peserta", value: quota },
						{
							label: "Jadwal pendaftaran",
							value: data.window
								? `${formatTimestamp(data.window.opensAt)} – ${formatTimestamp(data.window.closesAt)}`
								: "Terbuka selama event dipublikasikan",
						},
					]}
				/>
			</BottomSheet>

			<BottomSheet
				open={confirmingCancel && Boolean(myReg)}
				onOpenChange={setConfirmingCancel}
				title="Batalkan pendaftaran?"
				description="Slot kamu akan dikembalikan dan bisa diambil peserta lain."
				footer={
					<div className="grid grid-cols-2 gap-2">
						<Button
							variant="outline"
							size="lg"
							disabled={busy}
							onClick={() => setConfirmingCancel(false)}
						>
							Tidak
						</Button>
						<Button
							variant="danger"
							size="lg"
							loading={cancelMutation.isPending}
							disabled={busy}
							onClick={() => {
								if (!myReg) return;
								cancelMutation.mutate({
									eventId,
									registrationId: myReg.registrationId,
								});
							}}
						>
							{cancelMutation.isPending ? "Membatalkan…" : "Ya, batalkan"}
						</Button>
					</div>
				}
			>
				<span />
			</BottomSheet>
		</section>
	);
}
