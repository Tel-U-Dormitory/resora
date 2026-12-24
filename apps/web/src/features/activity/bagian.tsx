"use client";

import { Copy, ShareNetwork } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Sheet } from "@resora/ui/components/sheet";
import { Skeleton } from "@resora/ui/components/skeleton";
import type { StatusDotProps } from "@resora/ui/components/status-dot";
import * as QR from "qrcode";
import * as React from "react";
import { WARNA } from "@/features/profile/public";
import { notify } from "@/lib/notify";
import { tanggalWib } from "@/lib/tanggal";
import type { Keluaran } from "@/lib/tipe-api";

export type Acara = Keluaran["guestEvent"]["list"][number];
export type Peserta = Acara["peserta"][number];

export const STATUS: Record<
	Acara["status"],
	{ label: string; tone: StatusDotProps["tone"] }
> = {
	BUKA: { label: "Dibuka", tone: "success" },
	PENUH: { label: "Kuota penuh", tone: "warning" },
	NANTI: { label: "Belum dibuka", tone: "info" },
	TUTUP: { label: "Ditutup", tone: "neutral" },
	BATAL: { label: "Dibatalkan", tone: "danger" },
};

const saat = (iso: string, opsi: Intl.DateTimeFormatOptions) =>
	new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", ...opsi });

export const jam = (iso: string) =>
	saat(iso, { hour: "2-digit", minute: "2-digit" });

export const hari = (iso: string) =>
	saat(iso, {
		weekday: "long",
		day: "numeric",
		month: "long",
		year: "numeric",
	});

export const hariJam = (iso: string) =>
	`${saat(iso, { weekday: "short", day: "numeric", month: "short" })}, ${jam(iso)}`;

/** Kegiatan yang melewati tengah malam atau beberapa hari menyebut tanggal selesainya. */
export const jadwal = (k: Pick<Acara, "mulai" | "selesai">) =>
	tanggalWib(new Date(k.mulai)) === tanggalWib(new Date(k.selesai))
		? `${jam(k.mulai)}–${jam(k.selesai)} WIB`
		: `${jam(k.mulai)} – ${hariJam(k.selesai)} WIB`;

export const tautan = (jalur: string) => `${window.location.origin}${jalur}`;

export async function salin(teks: string, pesan: string) {
	try {
		await navigator.clipboard.writeText(teks);
		notify.success(pesan);
	} catch {
		notify.error("Belum tersalin. Tekan lama tautannya buat menyalin, ya.");
	}
}

export function GambarQr({ isi, label }: { isi: string; label: string }) {
	const [gambar, setGambar] = React.useState<string | null>(null);
	React.useEffect(() => {
		let hidup = true;
		QR.toDataURL(isi, { width: 640, margin: 1, color: WARNA }).then((g) => {
			if (hidup) setGambar(g);
		});
		return () => {
			hidup = false;
		};
	}, [isi]);
	return gambar ? (
		<img src={gambar} alt={label} className="k-qr" />
	) : (
		<Skeleton className="k-qr" />
	);
}

/** Tautan pendaftaran sebagai QR, siap dibagikan atau ditunjukkan. */
export function LembarBagikan({
	open,
	onOpenChange,
	data,
}: {
	open: boolean;
	onOpenChange: (buka: boolean) => void;
	data: Pick<Acara, "token" | "judul">;
}) {
	const url = tautan(`/daftar/${data.token}`);
	return (
		<Sheet
			open={open}
			onOpenChange={onOpenChange}
			side="compact"
			title="Bagikan pendaftaran"
			description={data.judul}
			footer={
				<>
					<Button
						variant="secondary"
						leadingIcon={<Copy size={18} weight="bold" />}
						onClick={() => salin(url, "Tautan disalin.")}
					>
						Salin
					</Button>
					{"share" in navigator && (
						<Button
							variant="primary"
							leadingIcon={<ShareNetwork size={18} weight="bold" />}
							onClick={() =>
								navigator.share({ title: data.judul, url }).catch(() => {})
							}
						>
							Bagikan
						</Button>
					)}
				</>
			}
		>
			<div className="grid justify-items-center gap-3">
				<GambarQr isi={url} label={`QR pendaftaran ${data.judul}`} />
				<p className="rs-text-meta k-tautan">{url}</p>
			</div>
		</Sheet>
	);
}
