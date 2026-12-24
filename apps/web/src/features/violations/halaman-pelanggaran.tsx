"use client";

import {
	Buildings,
	CalendarBlank,
	Eye,
	EyeSlash,
	IdentificationCard,
	PencilSimple,
	Plus,
	SquaresFour,
	Trash,
	UserCircle,
} from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { SelectField } from "@resora/ui/components/field";
import { ModuleHeader } from "@resora/ui/components/module-header";
import { Skeleton } from "@resora/ui/components/skeleton";
import { StatusDot } from "@resora/ui/components/status-dot";
import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import type { TabDaftar } from "@/components/pola/daftar-modul";
import { DaftarModul, TabModul } from "@/components/pola/daftar-modul";
import { DaftarData } from "@/components/pola/data-profil";
import { DuaPanel, usePilihan } from "@/components/pola/dua-panel";
import { IsiModul } from "@/components/pola/isi-modul";
import { waktuPenuh } from "@/components/pola/kabar-teks";
import {
	Bagian,
	HalamanLapor,
	hariLabel,
	IsiCadangan,
	LembarCatatan,
	PILIHAN_GEDUNG,
	Riwayat,
	Sorotan,
	tanggalPenuh,
	useAksi,
	useAksiAlamat,
} from "@/components/pola/lapor";
import { TombolMelayang } from "@/components/pola/tombol-melayang";
import { useAccess } from "@/components/providers";
import { FormulirPelanggaran } from "@/features/violations/formulir";
import {
	JENIS,
	type Laporan,
	PILIHAN_JENIS,
} from "@/features/violations/jenis";
import { Rekap } from "@/features/violations/rekap";
import { geserHari, tanggalWib } from "@/lib/tanggal";
import { trpc } from "@/utils/trpc";

const DASAR = "/pelanggaran";

const ART = "/assets/tile-tugas.svg";

const TANPA_SARING = { jenis: "", gedung: "", pelapor: "" };

/** Disamarkan sampai diketuk, dan kembali samar saat laporan lain dibuka. */
function FotoKtm({ url }: { url: string }) {
	const [buka, setBuka] = React.useState(false);
	return (
		<button
			type="button"
			className="k-ktm"
			aria-pressed={buka}
			onClick={() => setBuka(!buka)}
		>
			<img src={url} alt={buka ? "Foto KTM" : ""} />
			<span className="rs-text-chip">
				{React.createElement(buka ? EyeSlash : Eye, {
					size: 16,
					weight: "bold",
					"aria-hidden": "true",
				})}
				{buka ? "Samarkan" : "Lihat foto KTM"}
			</span>
		</button>
	);
}

function Pelanggaran() {
	const { access } = useAccess();
	const superadmin = Boolean(access.session?.isSuperadmin);
	const pilihan = usePilihan(DASAR);
	const panel = React.useRef<HTMLDivElement>(null);
	const query = useQuery({
		...trpc.violations.list.queryOptions(),
		retry: false,
	});
	const [tab, setTab] = React.useState<"LAPORAN" | "REKAP" | "DIHAPUS">(
		"LAPORAN",
	);
	const [kata, setKata] = React.useState("");
	const [saring, setSaring] = React.useState(TANPA_SARING);
	const [formulir, setFormulir] = React.useState<{
		buka: boolean;
		lama: Laporan | null;
	}>({ buka: false, lama: null });
	const [hapusBuka, setHapusBuka] = React.useState(false);
	const hapus = useAksi(trpc.violations.remove, [trpc.violations.list]);
	const lapor = () => setFormulir({ buka: true, lama: null });
	useAksiAlamat(DASAR, (aksi) => {
		if (aksi === "baru") lapor();
	});

	const semua: Laporan[] = (query.data ?? []).flatMap(({ isi, ...p }) =>
		isi ? [{ ...p, ...isi }] : [],
	);
	const aktif = semua.filter((p) => !p.dihapus);
	const dihapus = superadmin ? semua.filter((p) => p.dihapus) : [];
	const cocok = (tab === "DIHAPUS" ? dihapus : aktif).filter(
		(p) =>
			(!saring.jenis || p.jenis === saring.jenis) &&
			(!saring.gedung || p.gedung === saring.gedung) &&
			(!saring.pelapor || p.milikku) &&
			`${p.nama} ${p.nim} ${p.kode} ${p.pelapor} ${JENIS[p.jenis].label}`
				.toLowerCase()
				.includes(kata.trim().toLowerCase()),
	);
	const terpilih = semua.find((p) => p.id === pilihan.id) ?? null;
	// Laporan terhapus yang isinya tidak boleh dibaca akun ini.
	const tertutup =
		query.data?.find((p) => p.id === pilihan.id && !p.isi) ?? null;
	const rincian = useQuery({
		...trpc.violations.detail.queryOptions({ id: terpilih?.id ?? "" }),
		enabled: Boolean(terpilih),
	});
	const baru = aktif.filter(
		(p) => p.tanggal > geserHari(tanggalWib(), -7),
	).length;
	const aturSaring =
		(kunci: keyof typeof TANPA_SARING) => (e: { target: { value: string } }) =>
			setSaring({ ...saring, [kunci]: e.target.value });
	const pilihanTab: TabDaftar<typeof tab> = {
		label: "Bagian",
		nilai: tab,
		ubah: (t: typeof tab) => {
			setTab(t);
			if (pilihan.id) pilihan.tutup();
		},
		pilihan: [
			{ value: "LAPORAN", label: "Laporan" },
			{ value: "REKAP", label: "Rekap" },
			superadmin && { value: "DIHAPUS", label: "Dihapus" },
		],
	};

	const kepala = (
		<div ref={panel}>
			<ModuleHeader
				title="Pelanggaran"
				hero={{
					art: ART,
					eyebrow: "Lintas gedung",
					stats: query.data && [
						{ label: "7 hari ini", value: baru },
						{ label: "Semua", value: aktif.length },
						{
							label: "Laporanku",
							value: aktif.filter((p) => p.milikku).length,
						},
					],
				}}
				primaryAction={{
					label: "Lapor pelanggaran",
					icon: <Plus size={18} weight="bold" />,
					onClick: lapor,
					testId: "plg-lapor",
				}}
			/>
		</div>
	);

	const daftar = (
		<DaftarModul
			label="Laporan pelanggaran"
			tab={pilihanTab}
			cari={{
				label: "Cari pelanggaran",
				contoh: "Cari nama, NIM, atau kode",
				nilai: kata,
				ubah: setKata,
				filter: {
					activeCount: Object.values(saring).filter(Boolean).length,
					onReset: () => setSaring(TANPA_SARING),
					content: (
						<>
							<SelectField
								label="Jenis"
								value={saring.jenis}
								onChange={aturSaring("jenis")}
								placeholder="Semua jenis"
								options={[
									{ value: "", label: "Semua jenis" },
									...PILIHAN_JENIS.map(({ value, label }) => ({
										value,
										label,
									})),
								]}
							/>
							<SelectField
								label="Gedung"
								value={saring.gedung}
								onChange={aturSaring("gedung")}
								placeholder="Semua gedung"
								options={[
									{ value: "", label: "Semua gedung" },
									...PILIHAN_GEDUNG,
								]}
							/>
							<SelectField
								label="Pelapor"
								value={saring.pelapor}
								onChange={aturSaring("pelapor")}
								placeholder="Semua SR"
								options={[
									{ value: "", label: "Semua SR" },
									{ value: "saya", label: "Saya sendiri" },
								]}
							/>
						</>
					),
				},
			}}
			query={query}
			items={cocok}
			art={ART}
			kelompok={(p) => hariLabel(p.tanggal)}
			terpilih={pilihan.id}
			onBuka={pilihan.buka}
			baris={(p) => ({
				ikon: React.createElement(JENIS[p.jenis].Ikon, { size: 20 }),
				judul: p.nama,
				meta: `${JENIS[p.jenis].label} · ${p.gedungNama} · ${p.milikku ? "Kamu" : p.pelapor}`,
				penanda: !p.dihapus && p.tercatat > 1 && (
					<Badge tone="warning" showDot={false}>
						<span className="sr-only">{"Tercatat "}</span>
						{`${p.tercatat}×`}
					</Badge>
				),
				aksi: p.bolehUbah && [
					{
						label: "Ubah",
						icon: <PencilSimple size={20} weight="bold" />,
						onSelect: () => setFormulir({ buka: true, lama: p }),
					},
					{
						label: "Hapus",
						icon: <Trash size={20} weight="bold" />,
						tone: "danger",
						onSelect: () => {
							pilihan.buka(p.id);
							setHapusBuka(true);
						},
					},
				],
			})}
			kosong={
				tab === "DIHAPUS"
					? {
							title: "Tidak ada yang dihapus",
							description:
								"Laporan yang dihapus tetap meninggalkan catatan di sini.",
						}
					: {
							title: "Belum ada laporan",
							description:
								"Laporkan pelanggaran langsung dari tempat kejadian.",
							action: (
								<Button
									variant="primary"
									leadingIcon={<Plus size={18} weight="bold" />}
									onClick={lapor}
								>
									Lapor pelanggaran
								</Button>
							),
						}
			}
		/>
	);

	let isi = null;
	const penghapusan = (terpilih ?? tertutup)?.dihapus;
	const catatanHapus = penghapusan && (
		<Sorotan
			Ikon={Trash}
			judul={`Dihapus ${penghapusan.oleh}, ${waktuPenuh(penghapusan.waktu)}`}
		>
			{`Alasan: ${penghapusan.alasan}`}
		</Sorotan>
	);
	if (tertutup)
		isi = (
			<IsiModul
				status={<StatusDot tone="neutral" label="Dihapus" />}
				judul={`Laporan ${tertutup.kode}`}
			>
				{catatanHapus}
				<p className="rs-text-support text-[var(--rs-ink-muted)]">
					Isinya hanya bisa dibuka superadmin.
				</p>
			</IsiModul>
		);
	else if (terpilih) {
		const p = terpilih;
		const lain = aktif.filter((x) => x.nim === p.nim && x.id !== pilihan.id);
		isi = (
			<IsiModul
				testId="plg-isi"
				status={
					p.dihapus ? (
						<StatusDot tone="neutral" label="Dihapus" />
					) : (
						<StatusDot
							tone={p.tercatat > 1 ? "danger" : "neutral"}
							label={
								p.tercatat > 1
									? `Tercatat ${p.tercatat} kali`
									: "Pertama kali tercatat"
							}
						/>
					)
				}
				judul={p.nama}
				meta={`${JENIS[p.jenis].label} · ${p.kode}`}
				aksi={
					p.bolehUbah
						? [
								{
									label: "Ubah",
									icon: <PencilSimple size={18} weight="bold" />,
									onClick: () => setFormulir({ buka: true, lama: p }),
								},
								{
									label: "Hapus",
									icon: <Trash size={18} weight="bold" />,
									onClick: () => setHapusBuka(true),
								},
							]
						: []
				}
			>
				{catatanHapus}
				<p className="rs-text-body k-isi-teks">{p.kronologi}</p>
				{rincian.data?.ktm && <FotoKtm url={rincian.data.ktm} />}
				<DaftarData
					className="k-data-rapat"
					data={[
						{ label: "NIM", nilai: p.nim, Ikon: IdentificationCard },
						{ label: "Jenis", nilai: JENIS[p.jenis].label, Ikon: SquaresFour },
						{
							label: "Tanggal kejadian",
							nilai: tanggalPenuh(p.tanggal),
							Ikon: CalendarBlank,
						},
						{ label: "Gedung", nilai: p.gedungNama, Ikon: Buildings },
						{ label: "Pelapor", nilai: p.pelapor, Ikon: UserCircle },
					]}
				/>
				{lain.length > 0 && (
					<Bagian judul="Laporan lain dengan NIM ini">
						<ul className="k-terkait">
							{lain.map((x) => (
								<li key={x.id}>
									<button type="button" onClick={() => pilihan.buka(x.id)}>
										<span className="rs-text-item">{JENIS[x.jenis].label}</span>
										<span className="rs-text-meta text-[var(--rs-ink-muted)]">
											{hariLabel(x.tanggal)}
										</span>
									</button>
								</li>
							))}
						</ul>
					</Bagian>
				)}
				<Bagian judul="Riwayat">
					<Riwayat items={rincian.data?.riwayat ?? []} />
				</Bagian>
			</IsiModul>
		);
	} else if (pilihan.id)
		isi = (
			<IsiCadangan
				query={query}
				art={ART}
				tutup={pilihan.tutup}
				judul="Pelanggaran"
			/>
		);

	const penuh = tab === "REKAP" && !pilihan.id && (
		<div className="k-daftar">
			<TabModul tab={pilihanTab} />
			{query.isLoading ? (
				<Skeleton className="h-28" />
			) : query.isError ? (
				<IsiCadangan
					query={query}
					art={ART}
					tutup={pilihan.tutup}
					judul="Pelanggaran"
				/>
			) : (
				<Rekap
					items={aktif}
					onSaring={(s) => {
						setSaring({ ...TANPA_SARING, ...s });
						setKata("");
						setTab("LAPORAN");
						window.scrollTo(0, 0);
					}}
				/>
			)}
		</div>
	);

	return (
		<>
			<DuaPanel
				testId="screen-PLG-01"
				kepala={kepala}
				daftar={daftar}
				isi={isi}
				penuh={penuh}
				terpilih={pilihan.id}
				art={ART}
				ajakan={{
					title: "Pilih laporan",
					description: "Isinya tampil di sini.",
				}}
			/>
			{!pilihan.lebar && !pilihan.id && tab !== "REKAP" && (
				<TombolMelayang
					panel={panel}
					label="Lapor pelanggaran"
					icon={<Plus size={20} weight="bold" />}
					onClick={lapor}
				/>
			)}
			<FormulirPelanggaran
				open={formulir.buka}
				lama={formulir.lama}
				semua={semua}
				onOpenChange={(buka) => setFormulir((f) => ({ ...f, buka }))}
				onSelesai={(id) => {
					setTab("LAPORAN");
					setKata("");
					setSaring(TANPA_SARING);
					if (id !== pilihan.id) pilihan.buka(id);
				}}
			/>
			<LembarCatatan
				open={hapusBuka}
				onOpenChange={setHapusBuka}
				judul="Hapus laporan ini?"
				keterangan="Laporan hilang dari daftar. Nama kamu, waktu, dan alasannya tetap tercatat."
				label="Alasan"
				aksi="Hapus laporan"
				bahaya
				tunggu={hapus.tunggu}
				onKirim={async (alasan) => {
					if (!terpilih) return;
					if (
						!(await hapus.jalan(
							{ id: terpilih.id, alasan },
							"Laporan dihapus.",
						))
					)
						return;
					setHapusBuka(false);
					pilihan.tutup();
				}}
			/>
		</>
	);
}

export function HalamanPelanggaran() {
	return (
		<HalamanLapor title="Pelanggaran">
			<Pelanggaran />
		</HalamanLapor>
	);
}
