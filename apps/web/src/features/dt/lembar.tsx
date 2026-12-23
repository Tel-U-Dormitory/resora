"use client";

import { Button } from "@resora/ui/components/button";
import { DateField } from "@resora/ui/components/date-time-field";
import {
	SelectField,
	TextAreaField,
	TextField,
} from "@resora/ui/components/field";
import { Sheet } from "@resora/ui/components/sheet";
import * as React from "react";
import {
	LembarCatatan,
	PILIHAN_GEDUNG,
	tanggalPenuh,
	useAksi,
} from "@/components/pola/lapor";
import { geserHari, tanggalWib } from "@/lib/tanggal";
import { trpc } from "@/utils/trpc";

export function FormulirCalon({ open, lama, onOpenChange, onSelesai }) {
	const awal = () =>
		lama
			? {
					nama: lama.nama,
					nim: lama.nim,
					email: lama.email,
					gedung: lama.gedung,
					program: lama.program ?? "",
					periode: lama.periode,
					mulai: lama.mulai,
					akhir: lama.akhir,
					catatan: lama.catatan,
				}
			: {
					nama: "",
					nim: "",
					email: "",
					gedung: "",
					program: "",
					periode: `Dorm Team ${tanggalWib().slice(0, 4)}`,
					mulai: tanggalWib(),
					akhir: geserHari(tanggalWib(), 180),
					catatan: "",
				};
	const [nilai, setNilai] = React.useState(awal);
	const [salah, setSalah] = React.useState({});
	const [galat, setGalat] = React.useState(null);
	const simpan = useAksi(trpc.dt.simpan, [trpc.dt.list], { onGalat: setGalat });
	React.useEffect(() => {
		if (!open) return;
		setNilai(awal());
		setSalah({});
		setGalat(null);
	}, [open]);
	const ubah = (kunci, isi) => {
		setNilai((n) => ({ ...n, [kunci]: isi }));
		setSalah((s) => ({ ...s, [kunci]: undefined }));
	};
	const teks = (kunci, label, lain) => (
		<TextField
			id={`dt-${kunci}`}
			label={label}
			autoComplete="off"
			maxLength={100}
			value={nilai[kunci]}
			error={salah[kunci]}
			onChange={(e) => ubah(kunci, e.target.value)}
			{...lain}
		/>
	);
	async function kirim(event) {
		event.preventDefault();
		const temuan = {};
		if (nilai.nama.trim().length < 3)
			temuan.nama = "Nama lengkapnya belum diisi.";
		if (!/^\d{8,15}$/.test(nilai.nim))
			temuan.nim = "Isi NIM, 8 sampai 15 angka.";
		if (!/^\S+@\S+\.\S+$/.test(nilai.email.trim()))
			temuan.email = "Emailnya kayaknya salah ketik. Cek lagi, ya.";
		if (!nilai.gedung) temuan.gedung = "Pilih gedungnya.";
		if (!nilai.periode.trim()) temuan.periode = "Isi nama periodenya.";
		if (nilai.akhir <= nilai.mulai)
			temuan.akhir = "Pilih tanggal setelah tanggal mulai.";
		setSalah(temuan);
		setGalat(null);
		if (Object.keys(temuan).length) return;
		const rapi = Object.fromEntries(
			Object.entries(nilai).map(([k, v]) => [k, v.trim()]),
		);
		const hasil = await simpan.jalan(
			{ ...rapi, id: lama?.id },
			lama ? "Perubahan disimpan." : "Calon ditambahkan.",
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
			title={lama ? "Ubah data calon" : "Tambah calon"}
			footer={
				<>
					<Button variant="secondary" onClick={() => onOpenChange(false)}>
						Batal
					</Button>
					<Button
						type="submit"
						form="formulir-dt"
						variant="primary"
						loading={simpan.tunggu}
						loadingLabel="Menyimpan…"
					>
						{lama ? "Simpan" : "Tambah calon"}
					</Button>
				</>
			}
		>
			<form
				id="formulir-dt"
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
				{teks("nama", "Nama lengkap")}
				{teks("nim", "NIM", {
					inputMode: "numeric",
					maxLength: 15,
					onChange: (e) => ubah("nim", e.target.value.replace(/\D/g, "")),
				})}
				{teks("email", "Email", { type: "email", inputMode: "email" })}
				<SelectField
					label="Gedung"
					value={nilai.gedung}
					onChange={(e) => ubah("gedung", e.target.value)}
					placeholder="Pilih gedung"
					options={PILIHAN_GEDUNG}
					error={salah.gedung}
				/>
				{teks("program", "Program kerja (opsional)")}
				{teks("periode", "Periode")}
				<div className="k-dua-isian">
					<DateField
						label="Mulai"
						value={nilai.mulai}
						onValueChange={(v) => ubah("mulai", v)}
					/>
					<DateField
						label="Berakhir"
						value={nilai.akhir}
						onValueChange={(v) => ubah("akhir", v)}
						error={salah.akhir}
					/>
				</div>
				<TextAreaField
					id="dt-catatan"
					label="Catatan pengelola (opsional)"
					helper="Tidak terlihat oleh yang bersangkutan."
					rows={3}
					maxLength={300}
					value={nilai.catatan}
					onChange={(e) => ubah("catatan", e.target.value)}
				/>
			</form>
		</Sheet>
	);
}

export function LembarTugas({ open, onOpenChange, a }) {
	const [gedung, setGedung] = React.useState(a.gedung);
	const [program, setProgram] = React.useState(a.program ?? "");
	const aksi = useAksi(trpc.dt.tugaskan, [trpc.dt.list]);
	React.useEffect(() => {
		if (!open) return;
		setGedung(a.gedung);
		setProgram(a.program ?? "");
	}, [open]);
	return (
		<LembarCatatan
			open={open}
			onOpenChange={onOpenChange}
			judul="Ubah penugasan"
			keterangan={a.nama}
			label="Alasan"
			aksi="Simpan"
			baris={3}
			tunggu={aksi.tunggu}
			onKirim={async (alasan) => {
				if (
					await aksi.jalan(
						{ id: a.id, gedung, program: program.trim(), alasan },
						"Penugasan diubah.",
					)
				)
					onOpenChange(false);
			}}
		>
			<SelectField
				label="Gedung"
				value={gedung}
				onChange={(e) => setGedung(e.target.value)}
				options={PILIHAN_GEDUNG}
			/>
			<TextField
				id="tugas-program"
				label="Program kerja (opsional)"
				autoComplete="off"
				maxLength={100}
				value={program}
				onChange={(e) => setProgram(e.target.value)}
			/>
		</LembarCatatan>
	);
}

export function LembarPerpanjang({ open, onOpenChange, a, onKredensial }) {
	const usul = () =>
		geserHari(a.akhir > tanggalWib() ? a.akhir : tanggalWib(), 90);
	const [akhir, setAkhir] = React.useState(usul);
	const [salah, setSalah] = React.useState(null);
	const aksi = useAksi(trpc.dt.perpanjang, [trpc.dt.list], {
		onGalat: setSalah,
	});
	React.useEffect(() => {
		if (!open) return;
		setAkhir(usul());
		setSalah(null);
	}, [open]);
	return (
		<LembarCatatan
			open={open}
			onOpenChange={onOpenChange}
			judul="Perpanjang masa"
			keterangan={`${a.nama}, sekarang sampai ${tanggalPenuh(a.akhir)}`}
			label="Alasan"
			aksi="Perpanjang"
			baris={3}
			tunggu={aksi.tunggu}
			onKirim={async (alasan) => {
				if (akhir <= a.akhir)
					return setSalah("Pilih tanggal setelah masa sekarang berakhir.");
				const hasil = await aksi.jalan(
					{ id: a.id, akhir, alasan },
					"Masa diperpanjang.",
				);
				if (!hasil) return;
				onOpenChange(false);
				onKredensial(hasil.kredensial);
			}}
		>
			<DateField
				label="Berakhir pada"
				value={akhir}
				onValueChange={(v) => {
					setAkhir(v);
					setSalah(null);
				}}
				error={salah}
			/>
		</LembarCatatan>
	);
}
