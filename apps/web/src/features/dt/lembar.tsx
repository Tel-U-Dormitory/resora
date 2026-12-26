"use client";

import { Button } from "@resora/ui/components/button";
import { DateField } from "@resora/ui/components/date-time-field";
import type { TextFieldProps } from "@resora/ui/components/field";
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
import type { Keluaran } from "@/lib/tipe-api";
import { trpc } from "@/utils/trpc";

export type Anggota = Keluaran["dt"]["list"][number];
export type Kredensial = Keluaran["dt"]["extend"]["kredensial"];

type Isian = Pick<
	Anggota,
	| "nama"
	| "nim"
	| "email"
	| "gedung"
	| "program"
	| "periode"
	| "mulai"
	| "akhir"
	| "catatan"
>;

export function FormulirCalon({
	open,
	lama,
	gedungSendiri,
	onOpenChange,
	onSelesai,
}: {
	open: boolean;
	lama: Anggota | null;
	/** Kode gedung SR yang hanya mengurus gedungnya; `null` berarti boleh memilih. */
	gedungSendiri: string | null;
	onOpenChange: (buka: boolean) => void;
	onSelesai: (id: string) => void;
}) {
	const awal = (): Isian =>
		lama
			? {
					nama: lama.nama,
					nim: lama.nim,
					email: lama.email,
					gedung: lama.gedung,
					program: lama.program,
					periode: lama.periode,
					mulai: lama.mulai,
					akhir: lama.akhir,
					catatan: lama.catatan,
				}
			: {
					nama: "",
					nim: "",
					email: "",
					gedung: gedungSendiri ?? "",
					program: "",
					periode: `Dorm Team ${tanggalWib().slice(0, 4)}`,
					mulai: tanggalWib(),
					akhir: geserHari(tanggalWib(), 180),
					catatan: "",
				};
	const [nilai, setNilai] = React.useState(awal);
	const [salah, setSalah] = React.useState<
		Partial<Record<keyof Isian, string>>
	>({});
	const [galat, setGalat] = React.useState<string | null>(null);
	const simpan = useAksi(trpc.dt.save, [trpc.dt.list], { onGalat: setGalat });
	React.useEffect(() => {
		if (!open) return;
		setNilai(awal());
		setSalah({});
		setGalat(null);
	}, [open]);
	const ubah = (kunci: keyof Isian, isi: string) => {
		setNilai((n) => ({ ...n, [kunci]: isi }));
		setSalah((s) => ({ ...s, [kunci]: undefined }));
	};
	const teks = (
		kunci: keyof Isian,
		label: string,
		lain?: Partial<TextFieldProps>,
	) => (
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
	async function kirim(event: React.FormEvent) {
		event.preventDefault();
		const temuan: typeof salah = {};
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
		) as unknown as Isian;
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
					options={PILIHAN_GEDUNG}
					disabled={gedungSendiri !== null}
					helper={
						gedungSendiri === null ? undefined : "Mengikuti gedung tugasmu."
					}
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

export function LembarTugas({
	open,
	onOpenChange,
	a,
	bisaPindah,
}: {
	open: boolean;
	onOpenChange: (buka: boolean) => void;
	a: Anggota;
	bisaPindah: boolean;
}) {
	const [gedung, setGedung] = React.useState(a.gedung);
	const [program, setProgram] = React.useState(a.program);
	const aksi = useAksi(trpc.dt.assign, [trpc.dt.list]);
	React.useEffect(() => {
		if (!open) return;
		setGedung(a.gedung);
		setProgram(a.program);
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
			{bisaPindah && (
				<SelectField
					label="Gedung"
					value={gedung}
					onChange={(e) => setGedung(e.target.value)}
					options={PILIHAN_GEDUNG}
				/>
			)}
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

export function LembarPerpanjang({
	open,
	onOpenChange,
	a,
	onKredensial,
}: {
	open: boolean;
	onOpenChange: (buka: boolean) => void;
	a: Anggota;
	onKredensial: (kredensial: Kredensial) => void;
}) {
	const usul = () =>
		geserHari(a.akhir > tanggalWib() ? a.akhir : tanggalWib(), 90);
	const [akhir, setAkhir] = React.useState(usul);
	const [salah, setSalah] = React.useState<string | null>(null);
	const aksi = useAksi(trpc.dt.extend, [trpc.dt.list], {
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
				error={salah ?? undefined}
			/>
		</LembarCatatan>
	);
}
