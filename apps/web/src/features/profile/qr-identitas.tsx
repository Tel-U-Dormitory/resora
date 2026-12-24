"use client";

import {
	Copy,
	DownloadSimple,
	IdentificationCard,
} from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { ErrorState } from "@resora/ui/components/error-state";
import { Sheet } from "@resora/ui/components/sheet";
import { Skeleton } from "@resora/ui/components/skeleton";
import * as QR from "qrcode";
import * as React from "react";
import { useProfil } from "@/components/pola/data-profil";
import { useRouter } from "@/lib/navigasi";
import { notify } from "@/lib/notify";

export const WARNA = { dark: "#1c1214", light: "#ffffff" };

/** Gambar siap cetak: QR, nama, dan peran. */
export async function unduhQr(
	tautan: string,
	profil: { name: string; role: string; building?: string | null },
) {
	const qr = document.createElement("canvas");
	await QR.toCanvas(qr, tautan, { width: 880, margin: 0, color: WARNA });
	await document.fonts?.ready;
	const kanvas = document.createElement("canvas");
	kanvas.width = 1080;
	kanvas.height = 1320;
	const c = kanvas.getContext("2d");
	if (!c) throw new Error("Kanvas tidak tersedia");
	c.fillStyle = WARNA.light;
	c.fillRect(0, 0, 1080, 1320);
	c.drawImage(qr, 100, 100, 880, 880);
	c.fillStyle = WARNA.dark;
	c.textAlign = "center";
	const huruf = getComputedStyle(document.body).fontFamily;
	c.font = `700 56px ${huruf}`;
	c.fillText(profil.name, 540, 1110, 940);
	c.font = `500 38px ${huruf}`;
	c.fillText(
		[profil.role, profil.building].filter(Boolean).join(" · "),
		540,
		1180,
		940,
	);
	const a = document.createElement("a");
	a.href = kanvas.toDataURL("image/png");
	a.download = `QR ${profil.name}.png`;
	a.click();
}

export function QrIdentitas({
	open,
	onOpenChange,
	onPindah,
}: {
	open: boolean;
	onOpenChange: (buka: boolean) => void;
	onPindah?: () => void;
}) {
	const router = useRouter();
	const profilQuery = useProfil(open);
	const profil = profilQuery.data;
	const jalur = profil?.kodeIdentitas && `/verifikasi/${profil.kodeIdentitas}`;
	const tautan = jalur && `${window.location.origin}${jalur}`;
	const [gambar, setGambar] = React.useState("");
	React.useEffect(() => {
		if (tautan)
			QR.toString(tautan, { type: "svg", margin: 0, color: WARNA }).then(
				(svg) => setGambar(`data:image/svg+xml,${encodeURIComponent(svg)}`),
			);
	}, [tautan]);
	const salin = async () => {
		if (!tautan) return;
		try {
			await navigator.clipboard.writeText(tautan);
			notify.success("Tautan disalin.");
		} catch {
			notify.error(
				"Tautan belum tersalin. Tekan Lihat kartu, lalu salin alamatnya.",
			);
		}
	};
	const unduh = async () => {
		if (!tautan || !profil) return;
		try {
			await unduhQr(tautan, profil);
			notify.success("QR diunduh.");
		} catch {
			notify.error("QR-nya belum terunduh. Coba lagi, ya.");
		}
	};
	return (
		<Sheet
			open={open}
			onOpenChange={onOpenChange}
			side="compact"
			title="Kartu identitas"
		>
			{profilQuery.isError ? (
				<ErrorState
					title="QR-nya belum mau muncul"
					onRetry={() => profilQuery.refetch()}
				/>
			) : (
				<div
					className="flex flex-col items-center gap-4 text-center"
					data-testid="qr-identitas"
				>
					<div className="k-qr">
						{gambar ? (
							<img src={gambar} alt={`QR identitas ${profil?.name ?? ""}`} />
						) : (
							<Skeleton className="size-full" />
						)}
					</div>
					<div>
						<p className="k-nama rs-text-card-title text-[var(--rs-ink)]">
							{profil?.name}
						</p>
						<p className="rs-text-support mt-1 text-[var(--rs-ink-muted)]">
							Tunjukkan QR ini untuk dipindai. Yang tampil: nama, jabatan,
							gedung, masa jabatan, dan status aktifmu. NIM dan email tidak
							ditampilkan.
						</p>
					</div>
					<div className="grid w-full gap-2">
						<Button
							variant="primary"
							block
							disabled={!gambar}
							leadingIcon={<DownloadSimple size={18} weight="bold" />}
							onClick={unduh}
						>
							Unduh QR
						</Button>
						<div className="grid grid-cols-2 gap-2">
							<Button
								variant="secondary"
								block
								disabled={!tautan}
								leadingIcon={<Copy size={18} />}
								onClick={salin}
							>
								Salin tautan
							</Button>
							<Button
								variant="secondary"
								block
								disabled={!tautan}
								leadingIcon={<IdentificationCard size={18} />}
								onClick={() => {
									onOpenChange(false);
									onPindah?.();
									if (jalur) router.push(jalur);
								}}
							>
								Lihat kartu
							</Button>
						</div>
					</div>
				</div>
			)}
		</Sheet>
	);
}
