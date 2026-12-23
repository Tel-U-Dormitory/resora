"use client";

import { IdentificationCard, ImageSquare } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { DateField } from "@resora/ui/components/date-time-field";
import {
	SelectField,
	TextAreaField,
	TextField,
} from "@resora/ui/components/field";
import { Sheet } from "@resora/ui/components/sheet";
import * as React from "react";
import { PILIHAN_GEDUNG, PilihanPil, useAksi } from "@/components/pola/lapor";
import { useAccess } from "@/components/providers";
import { PILIHAN_JENIS } from "@/features/violations/jenis";
import { tanggalWib } from "@/lib/tanggal";
import { trpc } from "@/utils/trpc";

/** `semua` dipakai untuk mengenali NIM yang sudah pernah tercatat. */
export function FormulirPelanggaran({
	open,
	onOpenChange,
	lama,
	semua,
	onSelesai,
}) {
	const { access } = useAccess();
	const gedungku = access.session?.buildingCode ?? "";
	const awal = () =>
		lama
			? {
					jenis: lama.jenis,
					nim: lama.nim,
					nama: lama.nama,
					gedung: lama.gedung,
					tanggal: lama.tanggal,
					kronologi: lama.kronologi,
					ktm: lama.ktm,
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
	const [salah, setSalah] = React.useState({});
	const [galat, setGalat] = React.useState(null);
	const simpan = useAksi(trpc.pelanggaran.simpan, [trpc.pelanggaran.list], {
		onGalat: setGalat,
	});
	React.useEffect(() => {
		if (!open) return;
		setNilai(awal());
		setGedungLain(Boolean(lama) || !gedungku);
		setAlasan("");
		setSalah({});
		setGalat(null);
	}, [open]);
	const ubah = (kunci, isi) => {
		setNilai((n) => ({ ...n, [kunci]: isi }));
		setSalah((s) => ({ ...s, [kunci]: undefined }));
	};
	const pernah =
		nilai.nim.length >= 8
			? semua.filter(
					(p) => !p.dihapus && p.nim === nilai.nim && p.id !== lama?.id,
				)
			: [];
	async function kirim(event) {
		event.preventDefault();
		const temuan = {};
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
		if (!nilai.ktm) temuan.ktm = "Tambahkan foto KTM.";
		if (lama && !alasan.trim()) temuan.alasan = "Tulis alasan perubahannya.";
		setSalah(temuan);
		setGalat(null);
		if (Object.keys(temuan).length) {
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
		const hasil = await simpan.jalan(
			{
				...nilai,
				id: lama?.id,
				nama: nilai.nama.trim(),
				kronologi: nilai.kronologi.trim(),
				alasan: alasan.trim(),
			},
			lama ? "Perubahan disimpan." : "Pelanggaran dilaporkan.",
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
						loading={simpan.tunggu}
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
					{nilai.ktm ? (
						<div className="k-ktm-isian">
							<img src={nilai.ktm} alt="Contoh KTM" />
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
							onClick={() => ubah("ktm", "/assets/ktm-contoh.svg")}
						>
							Ambil foto KTM
						</Button>
					)}
					<p className="rs-text-meta text-[var(--rs-ink-muted)]">
						Prototipe selalu memakai gambar contoh.
					</p>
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
				{pernah.length > 0 && (
					<div className="k-sorotan" role="status">
						<IdentificationCard size={20} weight="bold" aria-hidden="true" />
						<div className="min-w-0">
							<p className="rs-text-item">
								{`NIM ini sudah tercatat ${pernah.length} kali`}
							</p>
							{nilai.nama.trim() !== pernah[0].nama && (
								<button
									type="button"
									className="k-tautan-baris rs-text-action text-[var(--rs-brand-ink)]"
									onClick={() => ubah("nama", pernah[0].nama)}
								>
									{`Pakai nama ${pernah[0].nama}`}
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
