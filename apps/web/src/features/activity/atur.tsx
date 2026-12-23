"use client";

import { Button } from "@resora/ui/components/button";
import { DateField, TimeField } from "@resora/ui/components/date-time-field";
import { TextAreaField, TextField } from "@resora/ui/components/field";
import { Sheet } from "@resora/ui/components/sheet";
import * as React from "react";
import {
	FotoIsian,
	PilihanPil,
	Sakelar,
	useAksi,
} from "@/components/pola/lapor";
import { IsianPeserta, periksaPeserta } from "@/features/activity/isian";
import { geserHari, tanggalWib } from "@/lib/tanggal";
import { trpc } from "@/utils/trpc";

const pecah = (iso) => ({
	tanggal: tanggalWib(new Date(iso)),
	jam: new Date(iso).toLocaleTimeString("en-GB", {
		timeZone: "Asia/Jakarta",
		hour: "2-digit",
		minute: "2-digit",
	}),
});

const gabung = (w) => new Date(`${w.tanggal}T${w.jam}:00+07:00`).toISOString();

/** Buat atau ubah kegiatan peserta luar. `lama` = kegiatan yang diubah. */
export function FormulirAcara({ open, lama, onOpenChange, onSelesai }) {
	const awal = () => {
		if (lama)
			return {
				judul: lama.judul,
				keterangan: lama.keterangan,
				lokasi: lama.lokasi,
				poster: lama.poster,
				mulai: pecah(lama.mulai),
				selesai: pecah(lama.selesai),
				saatBuka: "NANTI",
				buka: pecah(lama.buka),
				saatTutup: lama.tutup === lama.selesai ? "SELESAI" : "ATUR",
				tutup: pecah(lama.tutup),
				batas: lama.kuota ? "ADA" : "TIDAK",
				kuota: String(lama.kuota ?? 50),
			};
		const besok = geserHari(tanggalWib(), 7);
		return {
			judul: "",
			keterangan: "",
			lokasi: "",
			poster: [],
			mulai: { tanggal: besok, jam: "09:00" },
			selesai: { tanggal: besok, jam: "12:00" },
			saatBuka: "SEKARANG",
			buka: pecah(new Date().toISOString()),
			saatTutup: "SELESAI",
			tutup: { tanggal: besok, jam: "08:00" },
			batas: "ADA",
			kuota: "50",
		};
	};
	const [nilai, setNilai] = React.useState(awal);
	const [salah, setSalah] = React.useState({});
	const [galat, setGalat] = React.useState(null);
	const simpan = useAksi(trpc.pesertaLuar.simpan, [trpc.pesertaLuar.list], {
		onGalat: setGalat,
	});
	const ubah = (kunci, isi) => {
		setNilai((n) => {
			const baru = { ...n, [kunci]: isi };
			// Tanggal selesai ikut maju bila kegiatannya dipindah.
			if (kunci === "mulai" && baru.selesai.tanggal < isi.tanggal)
				baru.selesai = { ...baru.selesai, tanggal: isi.tanggal };
			return baru;
		});
		setSalah((s) => ({ ...s, [kunci]: undefined }));
	};
	React.useEffect(() => {
		if (!open) return;
		setNilai(awal());
		setSalah({});
		setGalat(null);
	}, [open]);
	async function kirim(event) {
		event.preventDefault();
		const temuan = {};
		const judul = nilai.judul.trim();
		const lokasi = nilai.lokasi.trim();
		if (judul.length < 5)
			temuan.judul = "Tulis nama kegiatannya, minimal 5 karakter.";
		if (!lokasi) temuan.lokasi = "Isi tempat kegiatannya.";
		const mulai = gabung(nilai.mulai);
		const selesai = gabung(nilai.selesai);
		if (selesai <= mulai)
			temuan.selesai = "Masa selesai sebelum mulai? Cek lagi waktunya.";
		else if (!lama && selesai <= new Date().toISOString())
			temuan.selesai = "Kegiatan ini sudah lewat. Mesin waktunya belum ada.";
		const buka =
			nilai.saatBuka === "SEKARANG"
				? new Date().toISOString()
				: gabung(nilai.buka);
		const tutup = nilai.saatTutup === "SELESAI" ? selesai : gabung(nilai.tutup);
		if (tutup <= buka)
			temuan[nilai.saatTutup === "ATUR" ? "tutup" : "buka"] =
				"Pendaftaran harus dibuka sebelum ditutup.";
		else if (tutup > selesai)
			temuan.tutup = "Tidak bisa melewati waktu selesai kegiatan.";
		const kuota = nilai.batas === "ADA" ? Number(nilai.kuota) : null;
		if (nilai.batas === "ADA" && !(kuota >= 1))
			temuan.kuota = "Isi jumlah peserta, minimal 1.";
		else if (kuota && lama && kuota < lama.jumlah)
			temuan.kuota = `Sudah ada ${lama.jumlah} pendaftar. Kuota tidak bisa di bawah itu.`;
		setSalah(temuan);
		setGalat(null);
		if (Object.keys(temuan).length) return;
		const hasil = await simpan.jalan(
			{
				id: lama?.id,
				judul,
				keterangan: nilai.keterangan.trim(),
				lokasi,
				poster: nilai.poster,
				mulai,
				selesai,
				buka,
				tutup,
				kuota,
			},
			lama ? "Perubahan disimpan." : "Kegiatan dibuat.",
		);
		if (!hasil) return;
		onOpenChange(false);
		onSelesai(hasil.id);
	}
	const waktu = (kunci, label) => (
		<div className="k-dua-isian">
			<DateField
				label={label}
				value={nilai[kunci].tanggal}
				onValueChange={(tanggal) => ubah(kunci, { ...nilai[kunci], tanggal })}
				error={salah[kunci]}
			/>
			<TimeField
				label="Jam (WIB)"
				value={nilai[kunci].jam}
				onValueChange={(j) => ubah(kunci, { ...nilai[kunci], jam: j })}
			/>
		</div>
	);
	const teks = (kunci, lain) => ({
		id: `acara-${kunci}`,
		value: nilai[kunci],
		error: salah[kunci],
		onChange: (e) => ubah(kunci, e.target.value),
		...lain,
	});
	return (
		<Sheet
			open={open}
			onOpenChange={onOpenChange}
			side="right"
			title={lama ? "Ubah kegiatan" : "Buat kegiatan"}
			description="Untuk peserta di luar SR dan DT"
			footer={
				<>
					<Button variant="secondary" onClick={() => onOpenChange(false)}>
						Batal
					</Button>
					<Button
						type="submit"
						form="formulir-acara"
						variant="primary"
						loading={simpan.tunggu}
						loadingLabel="Menyimpan…"
					>
						{lama ? "Simpan" : "Buat kegiatan"}
					</Button>
				</>
			}
		>
			<form
				id="formulir-acara"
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
				<TextField
					{...teks("judul", {
						label: "Nama kegiatan",
						maxLength: 100,
						autoComplete: "off",
					})}
				/>
				<TextAreaField
					{...teks("keterangan", {
						label: "Deskripsi (opsional)",
						maxLength: 1000,
						rows: 3,
					})}
				/>
				<FotoIsian
					label="Poster (opsional)"
					foto={nilai.poster}
					ubah={(p) => ubah("poster", p)}
					maks={1}
				/>
				<TextField
					{...teks("lokasi", {
						label: "Lokasi",
						maxLength: 100,
						autoComplete: "off",
					})}
				/>
				{waktu("mulai", "Mulai")}
				{waktu("selesai", "Selesai")}
				<h3 className="rs-text-card-title k-pisah">Pendaftaran</h3>
				{!lama && (
					<PilihanPil
						label="Dibuka"
						nama="acara-buka"
						nilai={nilai.saatBuka}
						ubah={(v) => ubah("saatBuka", v)}
						pilihan={[
							{ value: "SEKARANG", label: "Sekarang" },
							{ value: "NANTI", label: "Terjadwal" },
						]}
					/>
				)}
				{nilai.saatBuka === "NANTI" &&
					waktu("buka", lama ? "Dibuka" : "Tanggal dibuka")}
				<PilihanPil
					label="Ditutup"
					nama="acara-tutup"
					nilai={nilai.saatTutup}
					ubah={(v) => ubah("saatTutup", v)}
					pilihan={[
						{ value: "SELESAI", label: "Saat kegiatan selesai" },
						{ value: "ATUR", label: "Lebih awal" },
					]}
				/>
				{nilai.saatTutup === "ATUR" && waktu("tutup", "Tanggal ditutup")}
				<PilihanPil
					label="Jumlah peserta"
					nama="acara-batas"
					nilai={nilai.batas}
					ubah={(v) => ubah("batas", v)}
					pilihan={[
						{ value: "ADA", label: "Dibatasi" },
						{ value: "TIDAK", label: "Tanpa batas" },
					]}
				/>
				{nilai.batas === "ADA" && (
					<TextField
						{...teks("kuota", {
							label: "Kuota",
							inputMode: "numeric",
							autoComplete: "off",
							maxLength: 4,
							onChange: (e) => ubah("kuota", e.target.value.replace(/\D/g, "")),
						})}
					/>
				)}
			</form>
		</Sheet>
	);
}

/** Peserta yang tidak bisa mendaftar dari perangkatnya sendiri. */
export function TambahPeserta({ open, onOpenChange, d }) {
	const kosong = { nama: "", nim: "", email: "", wa: "" };
	const [nilai, setNilai] = React.useState(kosong);
	const [hadir, setHadir] = React.useState(false);
	const [salah, setSalah] = React.useState({});
	const [galat, setGalat] = React.useState(null);
	const tambah = useAksi(trpc.pesertaLuar.tambah, [trpc.pesertaLuar.list], {
		onGalat: setGalat,
	});
	React.useEffect(() => {
		if (!open) return;
		setNilai(kosong);
		setHadir(d.berlangsung);
		setSalah({});
		setGalat(null);
	}, [open]);
	async function kirim(event) {
		event.preventDefault();
		const { rapi, temuan } = periksaPeserta(nilai);
		setSalah(temuan);
		setGalat(null);
		if (
			!Object.keys(temuan).length &&
			(await tambah.jalan(
				{ id: d.id, hadir, ...rapi },
				`${rapi.nama} ditambahkan.`,
			))
		)
			onOpenChange(false);
	}
	return (
		<Sheet
			open={open}
			onOpenChange={onOpenChange}
			side="right"
			title="Tambah peserta"
			description={d.judul}
			footer={
				<>
					<Button variant="secondary" onClick={() => onOpenChange(false)}>
						Batal
					</Button>
					<Button
						type="submit"
						form="formulir-peserta"
						variant="primary"
						loading={tambah.tunggu}
						loadingLabel="Menyimpan…"
					>
						Tambah
					</Button>
				</>
			}
		>
			<form
				id="formulir-peserta"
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
				<p className="rs-text-support text-[var(--rs-ink-muted)]">
					Untuk peserta yang tidak bisa mendaftar dari perangkatnya sendiri.
				</p>
				<IsianPeserta
					awalan="tambah"
					nilai={nilai}
					salah={salah}
					ubah={(kunci, isi) => {
						setNilai((n) => ({ ...n, [kunci]: isi }));
						setSalah((s) => ({ ...s, [kunci]: undefined }));
					}}
				/>
				{d.berlangsung && (
					<Sakelar
						id="tambah-hadir"
						label="Langsung catat hadir"
						keterangan="Orangnya sudah ada di lokasi."
						nilai={hadir}
						ubah={setHadir}
					/>
				)}
			</form>
		</Sheet>
	);
}
