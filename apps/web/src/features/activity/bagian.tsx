"use client";

import { Copy, ShareNetwork } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Sheet } from "@resora/ui/components/sheet";
import { Skeleton } from "@resora/ui/components/skeleton";
import * as QR from "qrcode";
import * as React from "react";
import { WARNA } from "@/features/profile/public";
import { notify } from "@/lib/notify";
import { tanggalWib } from "@/lib/tanggal";

export const STATUS = {
	BUKA: { label: "Dibuka", tone: "success" },
	PENUH: { label: "Kuota penuh", tone: "warning" },
	NANTI: { label: "Belum dibuka", tone: "info" },
	TUTUP: { label: "Ditutup", tone: "neutral" },
	BATAL: { label: "Dibatalkan", tone: "danger" },
};

const saat = (iso, opsi) =>
	new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", ...opsi });

export const jam = (iso) => saat(iso, { hour: "2-digit", minute: "2-digit" });

export const hari = (iso) =>
	saat(iso, {
		weekday: "long",
		day: "numeric",
		month: "long",
		year: "numeric",
	});

export const hariJam = (iso) =>
	`${saat(iso, { weekday: "short", day: "numeric", month: "short" })}, ${jam(iso)}`;

/** Kegiatan yang melewati tengah malam atau beberapa hari menyebut tanggal selesainya. */
export const jadwal = (k) =>
	tanggalWib(new Date(k.mulai)) === tanggalWib(new Date(k.selesai))
		? `${jam(k.mulai)}–${jam(k.selesai)} WIB`
		: `${jam(k.mulai)} – ${hariJam(k.selesai)} WIB`;

export const tautan = (jalur) => `${window.location.origin}${jalur}`;

export async function salin(teks, pesan) {
	try {
		await navigator.clipboard.writeText(teks);
		notify.success(pesan);
	} catch {
		notify.error("Belum tersalin. Tekan lama tautannya buat menyalin, ya.");
	}
}

export function GambarQr({ isi, label }) {
	const [gambar, setGambar] = React.useState(null);
	React.useEffect(() => {
		let hidup = true;
		QR.toDataURL(isi, { width: 640, margin: 1, color: WARNA }).then(
			(g) => hidup && setGambar(g),
		);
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
export function LembarBagikan({ open, onOpenChange, data }) {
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
					{navigator.share && (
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
