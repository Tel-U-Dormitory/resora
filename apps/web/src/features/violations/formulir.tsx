"use client";

import { IdentificationCard, ImageSquare } from "@phosphor-icons/react";
import type { ViolationType } from "@resora/api/modules/violations/violations.contracts";
import { Button } from "@resora/ui/components/button";
import { DateField } from "@resora/ui/components/date-time-field";
import {
	SelectField,
	TextAreaField,
	TextField,
} from "@resora/ui/components/field";
import { Sheet } from "@resora/ui/components/sheet";
import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import {
	kecilkan,
	PILIHAN_GEDUNG,
	PilihanPil,
	useAksi,
} from "@/components/pola/lapor";
import { useAccess } from "@/components/providers";
import type { Laporan } from "@/features/violations/jenis";
import { PILIHAN_JENIS } from "@/features/violations/jenis";
import { tanggalWib } from "@/lib/tanggal";
import { trpc } from "@/utils/trpc";

interface Isian {
	jenis: ViolationType | "";
	nim: string;
	nama: string;
	gedung: string;
	tanggal: string;
	kronologi: string;
	/** Foto baru. Saat mengubah, `undefined` berarti foto lama dipertahankan. */
	ktm: string | null | undefined;
}
type Salah = Partial<Record<keyof Isian | "alasan", string>>;

/** `semua` dipakai untuk mengenali NIM yang sudah pernah tercatat. */
export function FormulirPelanggaran({
	open,
	onOpenChange,
	lama,
	semua,
	onSelesai,
}: {
	open: boolean;
	onOpenChange: (buka: boolean) => void;
	lama: Laporan | null;
	semua: readonly Laporan[];
	onSelesai: (id: string) => void;
}) {
	const { access } = useAccess();
	const gedungku = access.session?.buildingCode ?? "";
	const awal = (): Isian =>
		lama
			? {
					jenis: lama.jenis,
					nim: lama.nim,
					nama: lama.nama,
					gedung: lama.gedung,
					tanggal: lama.tanggal,
					kronologi: lama.kronologi,
					ktm: undefined,
				}
			: {
					jenis: "",
					nim: "",
					nama: "",
					gedung: gedungku,
					tanggal: tanggalWib(),
					kronologi: "",
					ktm: null,
				};
	const [nilai, setNilai] = React.useState(awal);
	const [gedungLain, setGedungLain] = React.useState(false);
	const [alasan, setAlasan] = React.useState("");
	const [salah, setSalah] = React.useState<Salah>({});
	const [galat, setGalat] = React.useState<string | null>(null);
	const data = [trpc.violations.list, trpc.violations.detail];
	const lapor = useAksi(trpc.violations.create, data, { onGalat: setGalat });
	const perbarui = useAksi(trpc.violations.update, data, { onGalat: setGalat });
	const masukan = React.useRef<HTMLInputElement>(null);
	const fotoLama = useQuery({
		...trpc.violations.detail.queryOptions({ id: lama?.id ?? "" }),
		enabled: open && Boolean(lama),
	});
	const ktm = nilai.ktm === undefined ? fotoLama.data?.ktm : nilai.ktm;
	async function pilihFoto(berkas: File) {
		try {
			ubah("ktm", (await kecilkan(berkas)).url);
		} catch {
			setSalah((s) => ({
				...s,
				ktm: "Fotonya nggak kebaca. Pakai JPG, PNG, atau WebP, ya.",
			}));
		}
	}
	React.useEffect(() => {
		if (!open) return;
		setNilai(awal());
		setGedungLain(Boolean(lama) || !gedungku);
		setAlasan("");
		setSalah({});
		setGalat(null);
	}, [open]);
	const ubah = <K extends keyof Isian>(kunci: K, isi: Isian[K]) => {
		setNilai((n) => ({ ...n, [kunci]: isi }));
		setSalah((s) => ({ ...s, [kunci]: undefined }));
	};
	const pernah =
		nilai.nim.length >= 8
			? semua.filter(
					(p) => !p.dihapus && p.nim === nilai.nim && p.id !== lama?.id,
				)
			: [];
	const [tercatat] = pernah;
	async function kirim(event: React.FormEvent) {
		event.preventDefault();
		const temuan: Salah = {};
		if (!nilai.jenis) temuan.jenis = "Pilih jenis pelanggarannya.";
		if (!/^\d{8,15}$/.test(nilai.nim))
			temuan.nim = "Isi NIM, 8 sampai 15 angka.";
		if (nilai.nama.trim().length < 3)
			temuan.nama = "Nama lengkapnya belum diisi.";
		if (!nilai.gedung) temuan.gedung = "Pilih gedungnya.";
		if (nilai.tanggal > tanggalWib())
			temuan.tanggal = "Pilih hari ini atau sebelumnya.";
		if (nilai.kronologi.trim().length < 10)
			temuan.kronologi = "Ceritakan singkat kejadiannya, minimal 10 karakter.";
		if (nilai.ktm === null) temuan.ktm = "Tambahkan foto KTM.";
		if (lama && !alasan.trim()) temuan.alasan = "Tulis alasan perubahannya.";
		setSalah(temuan);
		setGalat(null);
		if (Object.keys(temuan).length || !nilai.jenis) {
			// Galat pada pilihan atau foto tidak punya kolom teks untuk difokuskan.
			requestAnimationFrame(() =>
				document
					.querySelector(
						"#formulir-pelanggaran [role=alert], #formulir-pelanggaran [aria-invalid=true]",
					)
					?.scrollIntoView({ block: "center" }),
			);
			return;
		}
		const { ktm: fotoBaru, ...lainnya } = nilai;
		const isi = {
			...lainnya,
			jenis: nilai.jenis,
			nama: nilai.nama.trim(),
			kronologi: nilai.kronologi.trim(),
		};
		const hasil = lama
			? await perbarui.jalan(
					{
						...isi,
						id: lama.id,
						alasan: alasan.trim(),
						ktm: fotoBaru ?? undefined,
					},
					"Perubahan disimpan.",
				)
			: await lapor.jalan(
					{ ...isi, ktm: fotoBaru ?? "" },
					"Pelanggaran dilaporkan.",
				);
		if (!hasil) return;
		onOpenChange(false);
		onSelesai(hasil.id);
	}
	return (
		<Sheet
			open={open}
			onOpenChange={onOpenChange}
			side="right"
			title={lama ? "Ubah laporan" : "Lapor pelanggaran"}
			footer={
				<>
					<Button variant="secondary" onClick={() => onOpenChange(false)}>
						Batal
					</Button>
					<Button
						type="submit"
						form="formulir-pelanggaran"
						variant="primary"
						loading={lapor.tunggu || perbarui.tunggu}
						loadingLabel="Mengirim…"
					>
						{lama ? "Simpan" : "Kirim laporan"}
					</Button>
				</>
			}
		>
			<form
				id="formulir-pelanggaran"
				noValidate
				onSubmit={kirim}
				className="flex flex-col gap-4"
			>
				{galat && (
					<p
						role="alert"
						className="rs-text-support text-[var(--rs-danger-ink)]"
					>
						{galat}
					</p>
				)}
				<PilihanPil
					label="Jenis pelanggaran"
					nama="plg-jenis"
					nilai={nilai.jenis}
					ubah={(v) => ubah("jenis", v)}
					pilihan={PILIHAN_JENIS}
					error={salah.jenis}
				/>
				<div className="grid gap-2">
					<span className="rs-text-label">Foto KTM</span>
					<input
						ref={masukan}
						type="file"
						accept="image/*"
						hidden
						aria-label="Pilih foto KTM"
						onChange={(e) => {
							const berkas = e.target.files?.[0];
							e.target.value = "";
							if (berkas) pilihFoto(berkas);
						}}
					/>
					{ktm ? (
						<div className="k-ktm-isian">
							<img src={ktm} alt="Foto KTM" />
							<Button
								variant="secondary"
								size="sm"
								onClick={() => ubah("ktm", null)}
							>
								Ganti foto
							</Button>
						</div>
					) : (
						<Button
							variant="secondary"
							leadingIcon={<ImageSquare size={18} weight="bold" />}
							onClick={() => masukan.current?.click()}
						>
							Ambil foto KTM
						</Button>
					)}
					{salah.ktm && (
						<p
							role="alert"
							className="rs-text-meta text-[var(--rs-danger-ink)]"
						>
							{salah.ktm}
						</p>
					)}
				</div>
				<TextField
					id="plg-nim"
					label="NIM"
					inputMode="numeric"
					autoComplete="off"
					maxLength={15}
					value={nilai.nim}
					onChange={(e) => ubah("nim", e.target.value.replace(/\D/g, ""))}
					error={salah.nim}
				/>
				{tercatat && (
					<div className="k-sorotan" role="status">
						<IdentificationCard size={20} weight="bold" aria-hidden="true" />
						<div className="min-w-0">
							<p className="rs-text-item">
								{`NIM ini sudah tercatat ${pernah.length} kali`}
							</p>
							{nilai.nama.trim() !== tercatat.nama && (
								<button
									type="button"
									className="k-tautan-baris rs-text-action text-[var(--rs-brand-ink)]"
									onClick={() => ubah("nama", tercatat.nama)}
								>
									{`Pakai nama ${tercatat.nama}`}
								</button>
							)}
						</div>
					</div>
				)}
				<TextField
					id="plg-nama"
					label="Nama pelanggar"
					autoComplete="off"
					maxLength={100}
					value={nilai.nama}
					onChange={(e) => ubah("nama", e.target.value)}
					error={salah.nama}
				/>
				{gedungku && !lama && (
					<PilihanPil
						label={`Pelanggar penghuni Gedung ${gedungku}?`}
						nama="plg-gedung"
						nilai={gedungLain ? "lain" : "ya"}
						ubah={(v) => {
							setGedungLain(v === "lain");
							ubah("gedung", v === "lain" ? "" : gedungku);
						}}
						pilihan={[
							{ value: "ya", label: "Ya" },
							{ value: "lain", label: "Bukan, gedung lain" },
						]}
					/>
				)}
				{gedungLain && (
					<SelectField
						id="plg-kode"
						label="Gedung"
						value={nilai.gedung}
						onChange={(e) => ubah("gedung", e.target.value)}
						options={PILIHAN_GEDUNG}
						error={salah.gedung}
					/>
				)}
				<DateField
					label="Tanggal kejadian"
					value={nilai.tanggal}
					onValueChange={(v) => ubah("tanggal", v)}
					error={salah.tanggal}
				/>
				<TextAreaField
					id="plg-kronologi"
					label="Kronologi"
					rows={4}
					maxLength={2000}
					placeholder="Di mana, pukul berapa, dan apa yang terjadi"
					value={nilai.kronologi}
					onChange={(e) => ubah("kronologi", e.target.value)}
					error={salah.kronologi}
				/>
				{lama && (
					<TextAreaField
						id="plg-alasan"
						label="Alasan perubahan"
						rows={2}
						maxLength={300}
						value={alasan}
						onChange={(e) => {
							setAlasan(e.target.value);
							setSalah((s) => ({ ...s, alasan: undefined }));
						}}
						error={salah.alasan}
					/>
				)}
			</form>
		</Sheet>
	);
}
