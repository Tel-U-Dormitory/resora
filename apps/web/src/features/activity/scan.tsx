"use client";

import type { Icon } from "@phosphor-icons/react";
import { CheckCircle, Clock, XCircle } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { SelectField, TextField } from "@resora/ui/components/field";
import { Sheet } from "@resora/ui/components/sheet";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import * as React from "react";
import { useAksi } from "@/components/pola/lapor";
import { useAccess } from "@/components/providers";
import { jam } from "@/features/activity/bagian";
import { EMAIL } from "@/features/activity/isian";
import { hasPermission } from "@/lib/rbac";
import type { Keluaran, Masukan } from "@/lib/tipe-api";
import { trpc } from "@/utils/trpc";

type HasilScan = Keluaran["guestEvent"]["scan"];
type CaraScan = Masukan["guestEvent"]["scan"]["cara"];

/** Yang tampil di panel; `no` membedakan scan yang berurutan. */
interface TampilanHasil {
	hasil: HasilScan["hasil"] | "GALAT";
	nama?: string;
	waktu?: string;
	pesan?: string;
	no: number;
}

const HASIL: Record<
	TampilanHasil["hasil"],
	{ judul: string; Ikon: Icon; nada: "baik" | "awas" | "gagal" }
> = {
	HADIR: { judul: "Hadir", Ikon: CheckCircle, nada: "baik" },
	SUDAH: { judul: "Sudah hadir", Ikon: Clock, nada: "awas" },
	BATAL: { judul: "Tiket dibatalkan", Ikon: XCircle, nada: "gagal" },
	BUKAN: { judul: "Bukan peserta kegiatan ini", Ikon: XCircle, nada: "gagal" },
	GALAT: { judul: "Belum tercatat", Ikon: XCircle, nada: "gagal" },
};

/** Tiket yang sama masih di depan kamera, jadi jangan dibaca berkali-kali. */
const JEDA_SAMA = 4000;

export function useScanTamu(aktif: boolean) {
	const { access } = useAccess();
	const boleh =
		hasPermission(access, "guests.view") &&
		hasPermission(access, "attendance.scan");
	const diminta = useSearchParams().get("peserta");
	const query = useQuery({
		...trpc.guestEvent.list.queryOptions(),
		enabled: boleh && aktif,
		retry: false,
	});
	const kegiatan = (query.data ?? []).filter((d) => d.berlangsung);
	const [pilih, setPilih] = React.useState(diminta);
	const d = kegiatan.find((x) => x.id === pilih) ?? kegiatan[0] ?? null;
	const [hasil, setHasil] = React.useState<TampilanHasil | null>(null);
	const terakhir = React.useRef({ isi: "", waktu: 0 });
	const aksi = useAksi(trpc.guestEvent.scan, [trpc.guestEvent.list], {
		onGalat: (pesan) => setHasil({ hasil: "GALAT", pesan, no: Date.now() }),
	});
	async function baca(isi: string, cara: CaraScan = "QR") {
		if (!d || aksi.tunggu) return null;
		const kini = Date.now();
		if (
			cara === "QR" &&
			terakhir.current.isi === isi &&
			kini - terakhir.current.waktu < JEDA_SAMA
		) {
			terakhir.current.waktu = kini;
			return null;
		}
		terakhir.current = { isi, waktu: kini };
		const r = await aksi.jalan({ acaraId: d.id, isi, cara });
		try {
			navigator.vibrate?.(r?.hasil === "HADIR" ? 40 : [60, 60, 60]);
		} catch {}
		if (r) setHasil({ ...r, no: kini });
		return r;
	}
	return {
		boleh,
		diminta,
		memuat: query.isLoading,
		kegiatan,
		d,
		setPilih: (id: string) => {
			setPilih(id);
			setHasil(null);
		},
		hasil,
		baca,
		tunggu: aksi.tunggu,
	};
}

type ScanTamu = ReturnType<typeof useScanTamu>;

export function PanelScanTamu({ tamu }: { tamu: ScanTamu }) {
	const { d, kegiatan, hasil, memuat } = tamu;
	if (memuat) return null;
	if (!d)
		return (
			<div className="k-scan-tamu">
				<p className="rs-text-item">Hari ini nggak ada kegiatan peserta luar</p>
				<p className="rs-text-meta text-[var(--rs-ink-muted)]">
					Tiketnya baru bisa discan di hari kegiatan, ya.
				</p>
			</div>
		);
	const H = hasil && HASIL[hasil.hasil];
	return (
		<div className="k-scan-tamu">
			{kegiatan.length > 1 ? (
				<SelectField
					label="Kegiatan"
					value={d.id}
					onChange={(e) => tamu.setPilih(e.target.value)}
					options={kegiatan.map((k) => ({ value: k.id, label: k.judul }))}
				/>
			) : (
				<p className="rs-text-meta text-[var(--rs-ink-muted)]">{d.judul}</p>
			)}
			<div role="status" aria-live="polite">
				{H ? (
					<div key={hasil.no} className="k-scan-hasil" data-nada={H.nada}>
						<H.Ikon size={28} weight="fill" aria-hidden="true" />
						<div className="min-w-0">
							<p className="rs-text-item">{hasil.nama ?? H.judul}</p>
							<p className="rs-text-meta">
								{hasil.pesan ??
									(hasil.nama
										? `${H.judul}${hasil.waktu ? ` ${jam(hasil.waktu)}` : ""}`
										: "Periksa lagi kegiatan yang dipilih.")}
							</p>
						</div>
					</div>
				) : (
					<p className="rs-text-support">
						Arahkan ke tiket peserta. Kamera tetap menyala untuk peserta
						berikutnya.
					</p>
				)}
			</div>
			<p className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
				{`${d.jumlahHadir} dari ${d.jumlah} hadir`}
			</p>
		</div>
	);
}

export function LembarKodeTiket({
	open,
	onOpenChange,
	tamu,
}: {
	open: boolean;
	onOpenChange: (buka: boolean) => void;
	tamu: ScanTamu;
}) {
	const [kode, setKode] = React.useState("");
	const [salah, setSalah] = React.useState<string>();
	React.useEffect(() => {
		if (open) {
			setKode("");
			setSalah(undefined);
		}
	}, [open]);
	async function kirim(event: React.FormEvent) {
		event.preventDefault();
		const isi = kode.trim();
		const pakaiEmail = isi.includes("@");
		if (
			pakaiEmail
				? !EMAIL.test(isi)
				: isi.replace(/[^A-Za-z0-9]/g, "").length !== 8
		)
			return setSalah(
				pakaiEmail
					? "Tulis alamat email yang lengkap."
					: "Kode tiket terdiri dari 8 huruf dan angka.",
			);
		const r = await tamu.baca(isi, pakaiEmail ? "EMAIL" : "KODE");
		if (r?.hasil === "BUKAN")
			return setSalah(
				`${pakaiEmail ? "Email" : "Kode"} ini tidak terdaftar di kegiatan ini.`,
			);
		if (r) onOpenChange(false);
		else setSalah("Belum tercatat. Coba lagi, ya.");
	}
	return (
		<Sheet
			open={open}
			onOpenChange={onOpenChange}
			side="compact"
			title="Tanpa QR"
			description={tamu.d?.judul}
			tanpaJaga
			footer={
				<>
					<Button variant="secondary" onClick={() => onOpenChange(false)}>
						Batal
					</Button>
					<Button
						type="submit"
						form="kode-tiket"
						variant="primary"
						loading={tamu.tunggu}
						loadingLabel="Memeriksa…"
					>
						Catat hadir
					</Button>
				</>
			}
		>
			<form id="kode-tiket" noValidate onSubmit={kirim}>
				<TextField
					id="tiket-kode"
					label="Kode tiket atau email"
					autoComplete="off"
					autoCapitalize="none"
					spellCheck={false}
					maxLength={100}
					value={kode}
					error={salah}
					helper="Kode 8 karakter pada tiket, atau email yang didaftarkan."
					onChange={(e) => {
						setKode(e.target.value);
						setSalah(undefined);
					}}
				/>
			</form>
		</Sheet>
	);
}
