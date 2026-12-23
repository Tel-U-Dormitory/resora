"use client";

import {
	ArrowRight,
	CheckCircle,
	HourglassMedium,
	NotePencil,
	Prohibit,
	UserCircle,
	WarningCircle,
} from "@phosphor-icons/react";
import { Dialog } from "@resora/ui/components/dialog";
import { TextAreaField } from "@resora/ui/components/field";
import { StatusDot } from "@resora/ui/components/status-dot";
import * as React from "react";
import { IsiModul } from "@/components/pola/isi-modul";
import { waktuPenuh } from "@/components/pola/kabar-teks";
import {
	Bagian,
	FotoIsian,
	Sakelar,
	Sorotan,
	useAksi,
} from "@/components/pola/lapor";
import {
	IsianNilai,
	NILAI,
	NilaiTerbaca,
	STATUS,
	statusKamar,
} from "@/features/clean-dorm/bagian";
import { trpc } from "@/utils/trpc";

const FOTO = [
	["fotoToilet", "Foto toilet"],
	["fotoTidur", "Foto kamar tidur"],
];

const kosong = {
	toilet: 0,
	tidur: 0,
	aroma: 0,
	catatan: "",
	konflik: false,
	penjelasan: "",
	fotoToilet: [],
	fotoTidur: [],
};

const ambil = (l) =>
	Object.fromEntries(Object.keys(kosong).map((k) => [k, l?.[k] ?? kosong[k]]));

const Lalu = ({ l }) =>
	l && (
		<details className="k-asli">
			<summary className="rs-text-action">Hasil inspeksi sebelumnya</summary>
			<div className="grid gap-2 pt-2">
				<NilaiTerbaca l={l} />
				{l.catatan && <p className="rs-text-support k-isi-teks">{l.catatan}</p>}
			</div>
		</details>
	);

/** Laporan yang belum dikirim. Isiannya tersimpan sendiri sebagai draf. */
function IsiLaporan({ k, periode, aksiKamar, onKirim }) {
	const [nilai, setNilai] = React.useState(() => ambil(k.laporan));
	const [salah, setSalah] = React.useState({});
	const [yakin, setYakin] = React.useState(false);
	const [simpanan, setSimpanan] = React.useState(
		k.laporan ? "tersimpan" : "kosong",
	);
	const draf = useAksi(trpc.kebersihan.draf, [trpc.kebersihan.lihat]);
	const kirim = useAksi(trpc.kebersihan.kirim, [
		trpc.kebersihan.lihat,
		trpc.kebersihan.periode,
		trpc.kebersihan.tugas,
	]);
	const tunda = React.useRef({ jam: null, isi: null });
	const simpanDraf = () => {
		const { isi, jam } = tunda.current;
		clearTimeout(jam);
		tunda.current = { jam: null, isi: null };
		if (isi)
			draf
				.jalan({ ...isi, periodeId: periode.id, kamarId: k.id })
				.then((ok) =>
					setSimpanan((s) =>
						s === "menyimpan" ? (ok ? "tersimpan" : "gagal") : s,
					),
				);
	};
	// Berpindah kamar sebelum jedanya habis tetap menyimpan.
	React.useEffect(() => simpanDraf, []);
	const ubah = (kunci, isi) => {
		const baru = { ...nilai, [kunci]: isi };
		setNilai(baru);
		setSalah((s) => ({ ...s, [kunci]: undefined }));
		setSimpanan("menyimpan");
		clearTimeout(tunda.current.jam);
		tunda.current = { isi: baru, jam: setTimeout(simpanDraf, 600) };
	};
	function periksa() {
		const temuan = {};
		for (const { kunci, label } of NILAI)
			if (!nilai[kunci]) temuan[kunci] = `Beri nilai ${label.toLowerCase()}.`;
		for (const [kunci, label] of FOTO)
			if (!nilai[kunci].length)
				temuan[kunci] = `Tambahkan minimal satu ${label.toLowerCase()}.`;
		if (nilai.konflik && !nilai.penjelasan.trim())
			temuan.penjelasan = "Jelaskan konfliknya.";
		setSalah(temuan);
		if (Object.keys(temuan).length)
			requestAnimationFrame(() =>
				document
					.querySelector(".k-isi [role=alert], .k-isi [aria-invalid=true]")
					?.scrollIntoView({ block: "center" }),
			);
		else setYakin(true);
	}
	const terisi =
		NILAI.filter((n) => nilai[n.kunci]).length +
		FOTO.filter(([f]) => nilai[f].length).length;
	return (
		<IsiModul
			testId="kmr-isi"
			status={
				<StatusDot
					tone={
						simpanan === "kosong"
							? "neutral"
							: simpanan === "gagal"
								? "danger"
								: "warning"
					}
					label={
						{
							kosong: "Belum diperiksa",
							menyimpan: "Menyimpan draf…",
							tersimpan: "Draf tersimpan",
							gagal: "Draf belum tersimpan",
						}[simpanan]
					}
				/>
			}
			judul={`Kamar ${k.nomor}`}
			meta={`${terisi} dari 5 bagian wajib terisi`}
			aksi={[
				{
					label: "Kirim laporan",
					icon: <CheckCircle size={18} weight="bold" />,
					onClick: periksa,
					utama: true,
				},
				...aksiKamar,
			]}
		>
			{k.laporan?.status === "DRAF" && (
				<p className="rs-text-meta text-[var(--rs-ink-muted)]">
					{`Draf terakhir diisi ${k.laporan.oleh}`}
				</p>
			)}
			{NILAI.map((n) => (
				<IsianNilai
					key={n.kunci}
					{...n}
					nama={`kmr-${n.kunci}`}
					nilai={nilai[n.kunci]}
					ubah={(v) => ubah(n.kunci, v)}
					error={salah[n.kunci]}
				/>
			))}
			{FOTO.map(([kunci, label]) => (
				<FotoIsian
					key={kunci}
					label={label}
					foto={nilai[kunci]}
					maks={2}
					ubah={(v) => ubah(kunci, v)}
					error={salah[kunci]}
				/>
			))}
			<div className="grid gap-2">
				<Sakelar
					id="kmr-konflik"
					label="Ada konflik antarpenghuni"
					nilai={nilai.konflik}
					ubah={(v) => ubah("konflik", v)}
				/>
				{nilai.konflik && (
					<TextAreaField
						id="kmr-penjelasan"
						label="Penjelasan konflik"
						rows={3}
						maxLength={500}
						value={nilai.penjelasan}
						onChange={(e) => ubah("penjelasan", e.target.value)}
						error={salah.penjelasan}
					/>
				)}
			</div>
			<TextAreaField
				id="kmr-catatan"
				label="Catatan (opsional)"
				rows={3}
				maxLength={500}
				value={nilai.catatan}
				onChange={(e) => ubah("catatan", e.target.value)}
			/>
			<Lalu l={k.lalu} />
			<Dialog
				open={yakin}
				onOpenChange={setYakin}
				title={`Kirim laporan kamar ${k.nomor}?`}
				description="Laporan yang sudah dikirim tidak bisa diubah lagi."
				confirmLabel="Kirim"
				confirmLoading={kirim.tunggu}
				onConfirm={async () => {
					clearTimeout(tunda.current.jam);
					tunda.current = { jam: null, isi: null };
					const hasil = await kirim.jalan(
						{
							...nilai,
							catatan: nilai.catatan.trim(),
							penjelasan: nilai.konflik ? nilai.penjelasan.trim() : "",
							periodeId: periode.id,
							kamarId: k.id,
						},
						`Kamar ${k.nomor} beres!`,
					);
					setYakin(false);
					if (hasil) onKirim();
				}}
			/>
		</IsiModul>
	);
}

/** Isi satu kamar: formulir bila boleh diisi, selain itu hasilnya. */
export function LaporanKamar({ k, data, berikut, bukaBerikut, aksiKamar }) {
	const { periode, gedungku } = data;
	const status = statusKamar(k);
	const bisaIsi =
		gedungku && periode?.status === "BUKA" && status !== "TERKIRIM" && k.aktif;
	if (bisaIsi)
		return (
			<IsiLaporan
				k={k}
				periode={periode}
				aksiKamar={aksiKamar}
				onKirim={() => window.scrollTo(0, 0)}
			/>
		);
	const l = k.laporan;
	const lanjut = gedungku && periode?.status === "BUKA" && berikut;
	return (
		<IsiModul
			testId="kmr-hasil"
			status={<StatusDot {...STATUS[status]} />}
			judul={`Kamar ${k.nomor}`}
			meta={[`Lantai ${k.lantai}`, periode?.nama].filter(Boolean).join(" · ")}
			aksi={[
				lanjut && {
					label: `Lanjut kamar ${berikut.nomor}`,
					icon: <ArrowRight size={18} weight="bold" />,
					onClick: bukaBerikut,
					utama: true,
				},
				...aksiKamar,
			].filter(Boolean)}
		>
			{!k.aktif && (
				<Sorotan Ikon={Prohibit} judul="Kamar dinonaktifkan">
					{k.riwayat?.at(-1)?.catatan && `Alasan: ${k.riwayat.at(-1).catatan}`}
				</Sorotan>
			)}
			{l?.status === "TERKIRIM" ? (
				<>
					<NilaiTerbaca l={l} />
					{l.konflik && (
						<Sorotan Ikon={WarningCircle} judul="Ada konflik antarpenghuni">
							{l.penjelasan}
						</Sorotan>
					)}
					{l.catatan && (
						<Bagian judul="Catatan">
							<p className="rs-text-body k-isi-teks">{l.catatan}</p>
						</Bagian>
					)}
					<Bagian judul="Foto">
						<div className="k-foto-hasil">
							{FOTO.flatMap(([kunci, label]) =>
								l[kunci].map((f, i) => (
									<figure key={kunci + i}>
										<img src={f.url} alt="" loading="lazy" />
										<figcaption className="rs-text-meta">
											{label
												.replace("Foto ", "")
												.replace(/^./, (c) => c.toUpperCase())}
										</figcaption>
									</figure>
								)),
							)}
						</div>
					</Bagian>
					<p className="rs-text-meta flex items-center gap-1.5 text-[var(--rs-ink-muted)]">
						<UserCircle size={16} aria-hidden="true" />
						{`${l.oleh}, ${waktuPenuh(l.waktu)}`}
					</p>
				</>
			) : !k.aktif ? null : l ? (
				<Sorotan Ikon={NotePencil} judul="Masih draf">
					{`Sedang diisi ${l.oleh}. Isinya tampil setelah dikirim.`}
				</Sorotan>
			) : (
				<Sorotan
					Ikon={HourglassMedium}
					judul={
						periode?.status === "SELESAI"
							? "Tidak diperiksa pada periode ini"
							: "Belum diperiksa"
					}
				>
					{periode?.status === "NANTI"
						? `Bisa diisi mulai ${periode.nama.toLowerCase()} dibuka.`
						: !periode
							? "Belum ada periode inspeksi untuk gedung ini."
							: null}
				</Sorotan>
			)}
			<Lalu l={k.lalu} />
		</IsiModul>
	);
}
