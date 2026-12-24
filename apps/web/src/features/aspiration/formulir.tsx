"use client";

import { EyeSlash, Warning } from "@phosphor-icons/react";
import type { AspirationCategory } from "@resora/api/modules/aspiration/aspiration.contracts";
import { Button } from "@resora/ui/components/button";
import { SelectField, TextAreaField } from "@resora/ui/components/field";
import { Sheet } from "@resora/ui/components/sheet";
import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import {
	PILIHAN_GEDUNG,
	PilihanPil,
	Sakelar,
	Sorotan,
	useAksi,
} from "@/components/pola/lapor";
import { PILIHAN_JENIS } from "@/features/aspiration/jenis";
import { trpc } from "@/utils/trpc";

const MAKS = 2000;

/** Petunjuk identitas yang sering ikut tertulis: NIM, nomor HP, nomor kamar. */
const berisiIdentitas = (teks: string) =>
	/\d{8,}|\+?62\d|\b08\d{2}|\bkamar\s*(no\.?\s*)?\d+/i.test(teks);

interface Isian {
	jenis: AspirationCategory;
	cakupan: "SEMUA" | "GEDUNG";
	gedung: string;
	isi: string;
	setuju: boolean;
}
type Salah = Partial<Record<keyof Isian, string>>;

const KOSONG: Isian = {
	jenis: "SARAN",
	cakupan: "SEMUA",
	gedung: "",
	isi: "",
	setuju: false,
};

export function FormulirAspirasi({
	open,
	onOpenChange,
}: {
	open: boolean;
	onOpenChange: (buka: boolean) => void;
}) {
	const [nilai, setNilai] = React.useState(KOSONG);
	const [salah, setSalah] = React.useState<Salah>({});
	const [galat, setGalat] = React.useState<string | null>(null);
	const [terkirim, setTerkirim] = React.useState(false);
	const kuota = useQuery({
		...trpc.aspiration.quota.queryOptions(),
		enabled: open,
	});
	const kirim = useAksi(
		trpc.aspiration.submit,
		[trpc.aspiration.quota, trpc.aspiration.managed],
		{ onGalat: setGalat },
	);
	React.useEffect(() => {
		if (!open) return;
		setNilai(KOSONG);
		setSalah({});
		setGalat(null);
		setTerkirim(false);
	}, [open]);
	const ubah = <K extends keyof Isian>(kunci: K, isi: Isian[K]) => {
		setNilai((n) => ({ ...n, [kunci]: isi }));
		setSalah((s) => ({ ...s, [kunci]: undefined }));
	};
	const habis = kuota.data?.sisa === 0;
	async function serahkan(event: React.FormEvent) {
		event.preventDefault();
		const temuan: Salah = {};
		if (nilai.cakupan === "GEDUNG" && !nilai.gedung)
			temuan.gedung = "Pilih gedungnya.";
		if (nilai.isi.trim().length < 10)
			temuan.isi = "Sedikit lagi, minimal 10 karakter.";
		if (!nilai.setuju) temuan.setuju = "Nyalakan untuk mengirim.";
		setSalah(temuan);
		setGalat(null);
		if (Object.keys(temuan).length) return;
		if (
			await kirim.jalan({
				jenis: nilai.jenis,
				tujuan: nilai.cakupan === "GEDUNG" ? nilai.gedung : null,
				isi: nilai.isi.trim(),
			})
		)
			setTerkirim(true);
	}
	const tutup = (
		<Button key="tutup" variant="primary" onClick={() => onOpenChange(false)}>
			{terkirim ? "Selesai" : "Tutup"}
		</Button>
	);
	return (
		<Sheet
			open={open}
			onOpenChange={onOpenChange}
			side="right"
			tanpaJaga={terkirim}
			title={terkirim ? "Terkirim" : "Kirim aspirasi"}
			description={
				terkirim || habis || !kuota.data
					? undefined
					: `Sisa ${kuota.data.sisa} dari ${kuota.data.maksimal} kiriman hari ini.`
			}
			footer={
				terkirim || habis ? (
					tutup
				) : (
					<>
						<Button
							key="batal"
							variant="secondary"
							onClick={() => onOpenChange(false)}
						>
							Batal
						</Button>
						<Button
							key="kirim"
							type="submit"
							form="formulir-aspirasi"
							variant="primary"
							loading={kirim.tunggu}
							loadingLabel="Mengirim…"
						>
							Kirim tanpa nama
						</Button>
					</>
				)
			}
		>
			{terkirim || habis ? (
				<div className="k-berhasil" role="status">
					<img
						src={
							terkirim
								? "/assets/galih-makasih.webp"
								: "/assets/galih-kikuk.webp"
						}
						alt=""
						className="k-berhasil-galih"
					/>
					<h3 className="rs-text-card-title">
						{terkirim
							? "Terkirim! Aspirasimu sudah di tangan HCO"
							: "Jatah hari ini sudah habis"}
					</h3>
					<p className="rs-text-support text-[var(--rs-ink-muted)]">
						{terkirim
							? "Karena namamu tidak disimpan, kami tidak bisa mengirim kabar. Tanggapan yang diterbitkan muncul di halaman Aspirasi."
							: "Simpan dulu idenya, besok kirim lagi, ya."}
					</p>
				</div>
			) : (
				<form
					id="formulir-aspirasi"
					noValidate
					onSubmit={serahkan}
					className="flex flex-col gap-4"
				>
					<Sorotan Ikon={EyeSlash} judul="Namamu tidak ikut tersimpan">
						Jangan tulis nama, NIM, nomor kamar, atau nomor HP.
					</Sorotan>
					{galat && (
						<p
							role="alert"
							className="rs-text-support text-[var(--rs-danger-ink)]"
						>
							{galat}
						</p>
					)}
					<PilihanPil
						label="Jenis"
						nama="asp-jenis"
						nilai={nilai.jenis}
						ubah={(v) => ubah("jenis", v)}
						pilihan={PILIHAN_JENIS}
					/>
					<PilihanPil
						label="Untuk"
						nama="asp-cakupan"
						nilai={nilai.cakupan}
						ubah={(v) => ubah("cakupan", v)}
						pilihan={[
							{ value: "SEMUA", label: "Seluruh asrama" },
							{ value: "GEDUNG", label: "Satu gedung" },
						]}
					/>
					{nilai.cakupan === "GEDUNG" && (
						<SelectField
							id="asp-gedung"
							label="Gedung"
							value={nilai.gedung}
							onChange={(e) => ubah("gedung", e.target.value)}
							options={PILIHAN_GEDUNG}
							error={salah.gedung}
						/>
					)}
					<TextAreaField
						id="asp-isi"
						label="Aspirasi"
						rows={6}
						maxLength={MAKS}
						autoComplete="off"
						value={nilai.isi}
						onChange={(e) => ubah("isi", e.target.value)}
						error={salah.isi}
						counter={
							nilai.isi.length > MAKS * 0.8
								? `${nilai.isi.length}/${MAKS}`
								: undefined
						}
					/>
					{berisiIdentitas(nilai.isi) && (
						<p role="status" className="k-awas rs-text-support">
							<Warning size={18} weight="fill" aria-hidden="true" />
							Sepertinya ada NIM, nomor HP, atau nomor kamar. Hapus supaya kamu
							tidak dikenali.
						</p>
					)}
					<Sakelar
						id="asp-setuju"
						label="Saya setuju aspirasi ini dibaca HCO"
						keterangan="HCO boleh menerbitkan ringkasannya tanpa menyebut siapa pun."
						nilai={nilai.setuju}
						ubah={(v) => ubah("setuju", v)}
						error={salah.setuju}
					/>
				</form>
			)}
		</Sheet>
	);
}
