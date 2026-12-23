"use client";

import {
	ArrowCounterClockwise,
	Buildings,
	CalendarBlank,
	CheckCircle,
	ImageSquare,
	Info,
	MapPin,
	NotePencil,
	PencilSimple,
	Plus,
	Trash,
	UsersThree,
} from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Dialog } from "@resora/ui/components/dialog";
import { SelectField, TextField } from "@resora/ui/components/field";
import { ModuleHeader } from "@resora/ui/components/module-header";
import { StatusDot } from "@resora/ui/components/status-dot";
import { useQuery } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import * as React from "react";
import { DaftarModul } from "@/components/pola/daftar-modul";
import { DuaPanel, usePilihan } from "@/components/pola/dua-panel";
import { IsiModul } from "@/components/pola/isi-modul";
import {
	Bagian,
	HalamanLapor,
	IsiCadangan,
	Riwayat,
	useAksi,
	useAksiAlamat,
} from "@/components/pola/lapor";
import { TabIkon, useArah } from "@/components/pola/tab-ikon";
import { TombolMelayang } from "@/components/pola/tombol-melayang";
import {
	HAPUS,
	JENIS,
	Pratinjau,
	STATUS,
	tanggalSitus,
} from "@/features/cms/bagian";
import {
	DaftarGedung,
	DaftarSr,
	Informasi,
	TurFoto,
} from "@/features/cms/halaman";
import { Galeri } from "@/features/cms/media";
import { perute, useIngatan, useRouter } from "@/lib/navigasi";
import { trpc } from "@/utils/trpc";

const DASAR = "/cms";

const ART = "/assets/tile-dokumen.svg";

const ikon = (Ikon) => <Ikon size={18} weight="bold" />;

const hitung = (daftar, cocok) => daftar?.filter(cocok).length ?? "–";

const angkaStatus =
	(jenis) =>
	({ konten }) =>
		["TERBIT", "DRAF", "DITARIK"].map((s) => ({
			label: STATUS[s].label,
			value: hitung(
				konten,
				(k) => (k.jenis === "KEGIATAN") === jenis && k.status === s,
			),
		}));

/** angka: isi panel judul, dari data semua bagian. */
const BAGIAN = [
	{
		alamat: DASAR,
		label: "Artikel & prestasi",
		Ikon: NotePencil,
		art: ART,
		angka: angkaStatus(false),
		baru: `${DASAR}/baru/ubah`,
		tulis: "Tulis artikel",
		kosong: "Halaman kosong ini menunggu cerita pertamamu.",
	},
	{
		alamat: `${DASAR}/kegiatan`,
		label: "Kegiatan",
		Ikon: CalendarBlank,
		art: "/assets/tile-kegiatan.svg",
		angka: angkaStatus(true),
		baru: `${DASAR}/kegiatan-baru/ubah`,
		tulis: "Tambah kegiatan",
		kosong: "Tambahkan agenda atau dokumentasi kegiatan pertama.",
	},
	{
		alamat: `${DASAR}/galeri`,
		label: "Galeri",
		Ikon: ImageSquare,
		art: "/assets/tile-galeri.svg",
		Isi: Galeri,
		angka: ({ media }) => [
			{ label: "Foto", value: hitung(media, (m) => m.jenis === "FOTO") },
			{ label: "Video", value: hitung(media, (m) => m.jenis === "VIDEO") },
			{ label: "Dipakai", value: hitung(media, (m) => m.dipakai.length > 0) },
		],
	},
	{
		alamat: `${DASAR}/tur`,
		label: "Tur foto",
		Ikon: MapPin,
		art: "/assets/tile-tur.svg",
		Isi: TurFoto,
		angka: ({ tur }) => [
			{ label: "Dari udara", value: hitung(tur?.udara, Boolean) },
			{ label: "Dari dekat", value: hitung(tur?.dekat, Boolean) },
		],
	},
	{
		alamat: `${DASAR}/informasi`,
		label: "Informasi",
		Ikon: Info,
		art: "/assets/tile-spotlight.svg",
		Isi: Informasi,
		angka: ({ informasi }) => [
			{
				label: "Bagian terbit",
				value: hitung(
					informasi && Object.values(informasi),
					(x) => x.status === "TERBIT",
				),
			},
			{
				label: "Kartu",
				value: hitung(
					informasi && Object.values(informasi).flatMap((x) => x.kartu),
					Boolean,
				),
			},
		],
	},
	{
		alamat: `${DASAR}/gedung`,
		label: "Gedung",
		Ikon: Buildings,
		art: "/assets/tile-gedung.svg",
		Isi: DaftarGedung,
		angka: ({ gedung }) => [
			{ label: "Putra", value: hitung(gedung, (g) => g.kelompok === "Putra") },
			{ label: "Putri", value: hitung(gedung, (g) => g.kelompok === "Putri") },
		],
	},
	{
		alamat: `${DASAR}/sr`,
		label: "Senior Resident",
		Ikon: UsersThree,
		art: "/assets/tile-jabatan.svg",
		Isi: DaftarSr,
		angka: ({ sr }) => [
			{ label: "SR aktif", value: hitung(sr?.daftar, Boolean) },
			{
				label: "Gedung",
				value: sr
					? new Set(sr.daftar.map((a) => a.gedung).filter(Boolean)).size
					: "–",
			},
		],
	},
];

const TAB = BAGIAN.map((b) => ({ id: b.alamat, label: b.label, Ikon: b.Ikon }));

/** Semua bagian dimuat sejak awal, jadi pindah tab tidak menunggu. */
function useSemuaData() {
	const baca = (prosedur) =>
		useQuery({ ...prosedur.queryOptions(), retry: false }).data;
	return {
		konten: baca(trpc.cms.contents),
		media: baca(trpc.cms.media),
		tur: baca(trpc.cms.photoTour),
		informasi: baca(trpc.cms.information),
		gedung: baca(trpc.cms.buildings),
		sr: baca(trpc.cms.seniorResidents),
	};
}

const bagianDari = (a) =>
	BAGIAN.find((b) => b.alamat === a) ??
	BAGIAN[a.startsWith(`${DASAR}/kegiatan`) ? 1 : 0];

const TANYA = {
	TERBIT: {
		title: "Terbitkan ke website?",
		description: "Konten ini langsung terlihat oleh siapa saja.",
		confirmLabel: "Terbitkan",
		pesan: "Kontennya tayang di website!",
	},
	DITARIK: {
		title: "Tarik dari website?",
		description:
			"Isi dan gambarnya berhenti tampil. Salinan yang sudah dibagikan orang lain tidak bisa ditarik.",
		confirmLabel: "Tarik",
		pesan: "Konten ditarik dari website.",
	},
};

function Cms() {
	const router = useRouter();
	const alamatKini = usePathname();
	const bagian = bagianDari(alamatKini);
	const kegiatan = bagian === BAGIAN[1];
	const pilihan = usePilihan(bagian.alamat);
	const panel = React.useRef(null);
	const query = useQuery({ ...trpc.cms.contents.queryOptions(), retry: false });
	const [kata, setKata] = useIngatan("cms-kata", "");
	const [tab, setTab] = useIngatan("cms-tab", "");
	const [jenis, setJenis] = useIngatan("cms-jenis", "");
	const [tanya, setTanya] = React.useState(null);
	const [ketik, setKetik] = React.useState("");
	const segar = [trpc.cms.contents, trpc.cms.media];
	const status = useAksi(trpc.cms.setContentStatus, segar);
	const hapus = useAksi(trpc.cms.deleteContent, segar);
	const tulis = () => router.push(bagian.baru);
	useAksiAlamat(DASAR, (aksi) => aksi === "baru" && tulis());
	const data = useSemuaData();
	// Isi masuk dari sisi yang sama dengan letak tabnya.
	const arah = useArah(TAB, bagian.alamat);
	const pindah = (tujuan) => {
		const jalan = () => {
			setKata("");
			setTab("");
			setJenis("");
			router.replace(tujuan, { scroll: false });
		};
		if (!perute.penjaga?.(jalan)) jalan();
	};

	const semua = (query.data ?? []).filter(
		(k) => (k.jenis === "KEGIATAN") === kegiatan,
	);
	const cocok = semua.filter(
		(k) =>
			(!tab || k.status === tab) &&
			(kegiatan || !jenis || k.jenis === jenis) &&
			`${k.judul} ${k.ringkasan}`
				.toLowerCase()
				.includes(kata.trim().toLowerCase()),
	);
	// Di layar lebar, isi pertama langsung tampil supaya panel kanan tidak kosong.
	const terpilih =
		pilihan.id ?? ((pilihan.lebar && !bagian.Isi && cocok[0]?.id) || null);
	const k = semua.find((x) => x.id === terpilih) ?? null;

	const kepala = (
		<div ref={panel} className="flex min-w-0 flex-col gap-4">
			<TabIkon
				label="Bagian website"
				pilihan={TAB}
				nilai={bagian.alamat}
				ubah={pindah}
			/>
			<div key={bagian.alamat} className="k-muncul">
				<ModuleHeader
					title={bagian.label}
					hero={{
						art: bagian.art,
						eyebrow: "Website asrama",
						stats: bagian.angka(data),
					}}
					primaryAction={
						bagian.baru
							? {
									label: bagian.tulis,
									icon: ikon(Plus),
									onClick: tulis,
									testId: "cms-tulis",
								}
							: undefined
					}
				/>
			</div>
		</div>
	);

	const daftar = (
		<DaftarModul
			label={bagian.label}
			tab={{
				label: "Status konten",
				nilai: tab,
				ubah: setTab,
				pilihan: [
					{ value: "", label: "Semua" },
					...Object.entries(STATUS).map(([value, s]) => ({
						value,
						label: s.label,
					})),
				],
			}}
			cari={{
				label: "Cari konten",
				contoh: "Cari judul",
				nilai: kata,
				ubah: setKata,
				filter: kegiatan
					? undefined
					: {
							activeCount: jenis ? 1 : 0,
							onReset: () => setJenis(""),
							content: (
								<SelectField
									id="cms-saring"
									label="Jenis konten"
									value={jenis}
									onChange={(e) => setJenis(e.target.value)}
									options={[
										{ value: "", label: "Semua jenis" },
										...Object.entries(JENIS)
											.filter(([v]) => v !== "KEGIATAN")
											.map(([value, j]) => ({ value, label: j.label })),
									]}
								/>
							),
						},
			}}
			query={query}
			items={cocok}
			art={ART}
			terpilih={terpilih}
			onBuka={pilihan.buka}
			baris={(x) => ({
				ikon: x.foto[0] ? (
					<img src={x.foto[0].media.url} alt="" className="k-situs-mini" />
				) : (
					React.createElement(kegiatan ? CalendarBlank : NotePencil, {
						size: 20,
					})
				),
				judul: x.judul,
				meta: kegiatan
					? tanggalSitus(x.mulai)
					: [JENIS[x.jenis].label, x.terbitPada && tanggalSitus(x.terbitPada)]
							.filter(Boolean)
							.join(" · "),
				penanda: x.status !== "TERBIT" && (
					<Badge tone={STATUS[x.status].tone} showDot={false}>
						{STATUS[x.status].label}
					</Badge>
				),
			})}
			kosong={
				tab
					? {
							title: `Tidak ada yang berstatus ${STATUS[tab].label.toLowerCase()}`,
						}
					: {
							title: "Belum ada konten, nih",
							description: bagian.kosong,
							action: bagian.baru && (
								<Button
									variant="primary"
									leadingIcon={ikon(Plus)}
									onClick={tulis}
								>
									{bagian.tulis}
								</Button>
							),
						}
			}
		/>
	);

	let isi = null;
	if (k) {
		const terbit = k.status === "TERBIT";
		isi = (
			<IsiModul
				testId="cms-isi"
				status={<StatusDot {...STATUS[k.status]} />}
				judul={k.judul}
				meta={`${JENIS[k.jenis].alamat}/${k.slug}`}
				aksi={[
					!terbit && {
						label: "Terbitkan",
						icon: ikon(CheckCircle),
						utama: true,
						onClick: () => setTanya("TERBIT"),
					},
					{
						label: "Ubah",
						icon: ikon(PencilSimple),
						utama: terbit,
						onClick: () => router.push(`${DASAR}/${k.id}/ubah`),
					},
					terbit && {
						label: "Tarik dari website",
						icon: ikon(ArrowCounterClockwise),
						onClick: () => setTanya("DITARIK"),
						diMenu: true,
					},
					{
						label: k.status === "DRAF" ? "Hapus draf" : "Hapus permanen",
						icon: ikon(Trash),
						tone: "danger",
						diMenu: true,
						onClick: () => {
							setKetik("");
							setTanya("HAPUS");
						},
					},
				].filter(Boolean)}
			>
				<Pratinjau k={k} tanpaJudul />
				<Bagian judul="Riwayat">
					<Riwayat items={k.riwayat} />
				</Bagian>
			</IsiModul>
		);
	} else if (pilihan.id)
		isi = (
			<IsiCadangan
				query={query}
				art={ART}
				tutup={pilihan.tutup}
				judul="Website asrama"
			/>
		);

	const tutup = (b) => !b && setTanya(null);
	const wajibKetik = k && k.status !== "DRAF";
	return (
		<>
			<DuaPanel
				testId="screen-CMS-01"
				kepala={kepala}
				daftar={daftar}
				isi={isi}
				kunci={bagian.alamat}
				arah={arah}
				penuh={
					bagian.Isi && (
						<div key={bagian.alamat} className="k-dua-penuh" data-arah={arah}>
							<bagian.Isi />
						</div>
					)
				}
				terpilih={terpilih}
				art={ART}
				ajakan={{
					title: "Pilih konten",
					description: "Pilih kontennya, nanti pratinjaunya muncul di sini.",
				}}
			/>
			{!pilihan.lebar && !pilihan.id && bagian.baru && (
				<TombolMelayang
					panel={panel}
					label={bagian.tulis}
					icon={<Plus size={20} weight="bold" />}
					onClick={tulis}
				/>
			)}
			{k && (
				<>
					{Object.entries(TANYA).map(([tujuan, { pesan, ...d }]) => (
						<Dialog
							key={tujuan}
							open={tanya === tujuan}
							onOpenChange={tutup}
							{...d}
							confirmLoading={status.tunggu}
							onConfirm={async () => {
								await status.jalan({ id: k.id, status: tujuan }, pesan);
								setTanya(null);
							}}
						/>
					))}
					<Dialog
						open={tanya === "HAPUS"}
						onOpenChange={tutup}
						title={wajibKetik ? "Hapus permanen?" : "Hapus draf ini?"}
						description={`"${k.judul}" beserta riwayatnya dihapus dan tidak bisa dikembalikan. Foto dan videonya tetap ada di galeri.`}
						confirmLabel="Hapus"
						confirmTone="danger"
						confirmDisabled={wajibKetik && ketik.trim().toLowerCase() !== HAPUS}
						confirmLoading={hapus.tunggu}
						onConfirm={async () => {
							if (
								(await hapus.jalan({ id: k.id }, "Konten dihapus.")) &&
								pilihan.id
							)
								pilihan.tutup();
							setTanya(null);
						}}
					>
						{wajibKetik && (
							<TextField
								id="cms-ketik"
								label={`Ketik "${HAPUS}" untuk melanjutkan`}
								autoComplete="off"
								autoCapitalize="none"
								value={ketik}
								onChange={(e) => setKetik(e.target.value)}
							/>
						)}
					</Dialog>
				</>
			)}
		</>
	);
}

export function HalamanCms() {
	return (
		<HalamanLapor title={bagianDari(usePathname()).label}>
			<Cms />
		</HalamanLapor>
	);
}
