"use client";

import type { Icon } from "@phosphor-icons/react";
import {
	ArrowCounterClockwise,
	CalendarBlank,
	CheckCircle,
	Clock,
	Copy,
	DownloadSimple,
	MapPin,
	PencilSimple,
	Plus,
	Prohibit,
	QrCode,
	ShareNetwork,
	UserMinus,
	UserPlus,
	Users,
	X,
} from "@phosphor-icons/react";
import { ActionMenu } from "@resora/ui/components/action-menu";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Dialog } from "@resora/ui/components/dialog";
import { ProgressBar } from "@resora/ui/components/gauge";
import { ModuleHeader } from "@resora/ui/components/module-header";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import { StatusDot } from "@resora/ui/components/status-dot";
import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import { DaftarModul } from "@/components/pola/daftar-modul";
import { DaftarData } from "@/components/pola/data-profil";
import { DuaPanel, usePilihan } from "@/components/pola/dua-panel";
import type { AksiGeser } from "@/components/pola/geser-aksi";
import { GeserAksi } from "@/components/pola/geser-aksi";
import { IsiModul } from "@/components/pola/isi-modul";
import {
	Bagian,
	HalamanLapor,
	IsiCadangan,
	LembarCatatan,
	Sorotan,
	useAksi,
	useAksiAlamat,
} from "@/components/pola/lapor";
import { TombolMelayang } from "@/components/pola/tombol-melayang";
import { useAccess } from "@/components/providers";
import { FormulirAcara, TambahPeserta } from "@/features/activity/atur";
import type { Acara, Peserta } from "@/features/activity/bagian";
import {
	hari,
	hariJam,
	jadwal,
	jam,
	LembarBagikan,
	STATUS,
	salin,
	tautan,
} from "@/features/activity/bagian";
import { downloadCsv } from "@/lib/download";
import { useRouter } from "@/lib/navigasi";
import { hasPermission } from "@/lib/rbac";
import { trpc } from "@/utils/trpc";

const DASAR = "/peserta-luar";

const ART = "/assets/tile-qr.svg";

const ikon = (Ikon: Icon) => <Ikon size={18} weight="bold" />;

/** Sel yang diawali tanda rumus diberi kutip supaya tidak dijalankan aplikasi tabel. */
const sel = (v: string | null | undefined | false) =>
	`"${String(v ?? "")
		.replace(/^([=+\-@])/, "'$1")
		.replaceAll('"', '""')}"`;

function unduhPeserta(d: Acara) {
	const baris = [
		[
			"Nama",
			"NIM/ID",
			"Email",
			"WhatsApp",
			"Kode tiket",
			"Waktu daftar",
			"Status",
			"Waktu hadir",
			"Dicatat oleh",
		],
		...d.peserta.map((p) => [
			p.nama,
			p.nim,
			p.email,
			p.wa,
			p.kode,
			hariJam(p.waktu),
			p.batal ? "Batal" : p.hadir ? "Hadir" : "Belum hadir",
			p.hadir && hariJam(p.hadir.waktu),
			p.hadir?.oleh,
		]),
	];
	downloadCsv(
		`peserta-luar-${d.token}.csv`,
		baris.map((b) => b.map(sel).join(",")).join("\r\n"),
	);
}

/** Rekap satu kegiatan. Email, NIM, dan koreksi hanya untuk pengelolanya. */
function DaftarPeserta({
	d,
	onKoreksi,
}: {
	d: Acara;
	onKoreksi: (jenis: JenisKoreksi, peserta: Peserta) => void;
}) {
	const [kata, setKata] = React.useState("");
	const aktif = d.peserta.filter((p) => !p.batal || d.bolehKelola);
	const cocok = aktif.filter((p) =>
		`${p.nama} ${p.nim ?? ""} ${p.email ?? ""} ${p.kode ?? ""}`
			.toLowerCase()
			.includes(kata.trim().toLowerCase()),
	);
	if (!aktif.length)
		return (
			<p className="rs-text-support text-[var(--rs-ink-muted)]">
				Belum ada yang daftar. Sebar tautannya, yuk!
			</p>
		);
	const hadir = (p: Peserta): AksiGeser[] => [
		{
			label: "Batalkan kehadiran",
			pendek: "Batal",
			icon: ikon(ArrowCounterClockwise),
			onSelect: () => onKoreksi("hapus", p),
		},
	];
	const belumHadir = (p: Peserta): AksiGeser[] => [
		{
			label: "Catat hadir",
			pendek: "Hadir",
			tone: "utama",
			icon: ikon(CheckCircle),
			onSelect: () => onKoreksi("hadir", p),
		},
		{
			label: "Batalkan pendaftaran",
			pendek: "Batal",
			icon: ikon(UserMinus),
			tone: "danger",
			onSelect: () => onKoreksi("keluarkan", p),
		},
	];
	const aksiTamu = (p: Peserta): AksiGeser[] => [
		{
			label: "Salin tautan tiket",
			pendek: "Salin",
			icon: ikon(Copy),
			onSelect: () => salin(tautan(`/tiket/${p.id}`), "Tautan tiket disalin."),
		},
		...(p.hadir ? hadir(p) : belumHadir(p)),
	];
	return (
		<>
			{aktif.length > 8 && (
				<SearchFilterBar
					ariaLabel="Cari peserta"
					placeholder={
						d.bolehKelola ? "Cari nama, email, atau NIM" : "Cari nama"
					}
					value={kata}
					onValueChange={setKata}
				/>
			)}
			{!cocok.length && (
				<p className="rs-text-support text-[var(--rs-ink-muted)]">
					Hmm, nggak ada peserta yang cocok.
				</p>
			)}
			<ul className="k-tamu">
				{cocok.map((p) => (
					<li key={p.id}>
						<GeserAksi
							items={d.bolehKelola && !p.batal && !d.batal ? aksiTamu(p) : []}
							nama={p.nama}
						>
							<div className="k-tamu-baris">
								<div className="min-w-0 flex-1">
									<p className="rs-text-item">{p.nama}</p>
									<p className="rs-text-meta text-[var(--rs-ink-muted)]">
										{d.bolehKelola
											? `${p.email} · ${p.nim}`
											: p.hadir
												? `Hadir ${jam(p.hadir.waktu)}`
												: "Terdaftar"}
									</p>
								</div>
								<Badge
									tone={p.batal ? "neutral" : p.hadir ? "success" : "info"}
									showDot={false}
								>
									{p.batal ? "Batal" : p.hadir ? "Hadir" : "Terdaftar"}
								</Badge>
								{d.bolehKelola && !p.batal && !d.batal && (
									<ActionMenu
										label={`Aksi untuk ${p.nama}`}
										items={aksiTamu(p)}
									/>
								)}
							</div>
						</GeserAksi>
					</li>
				))}
			</ul>
		</>
	);
}

type JenisKoreksi = "hadir" | "hapus" | "keluarkan";

const KOREKSI: Record<
	JenisKoreksi,
	{
		judul: string;
		ket: (p: Peserta) => string;
		aksi: string;
		pesan: string;
		bahaya?: boolean;
	}
> = {
	hadir: {
		judul: "Catat hadir?",
		ket: (p) => `${p.nama} dicatat hadir tanpa scan.`,
		aksi: "Catat hadir",
		pesan: "Kehadiran dicatat.",
	},
	hapus: {
		judul: "Batalkan kehadiran?",
		ket: (p) => `${p.nama} kembali berstatus terdaftar.`,
		aksi: "Batalkan kehadiran",
		pesan: "Kehadiran dibatalkan.",
		bahaya: true,
	},
	keluarkan: {
		judul: "Batalkan pendaftaran?",
		ket: (p) =>
			`Tiket ${p.nama} tidak berlaku lagi dan tempatnya kembali kosong.`,
		aksi: "Batalkan pendaftaran",
		pesan: "Pendaftaran dibatalkan.",
		bahaya: true,
	},
};

function PesertaLuar() {
	const { access } = useAccess();
	const router = useRouter();
	const pilihan = usePilihan(DASAR);
	const panel = React.useRef<HTMLDivElement>(null);
	const query = useQuery({
		...trpc.guestEvent.list.queryOptions(),
		retry: false,
	});
	const bolehBuat = useQuery({
		...trpc.guestEvent.access.queryOptions(),
		retry: false,
	}).data?.bolehBuat;
	const [kata, setKata] = React.useState("");
	const [formulir, setFormulir] = React.useState<{
		buka: boolean;
		lama: Acara | null;
	}>({ buka: false, lama: null });
	const [bagikan, setBagikan] = React.useState(false);
	const [tambah, setTambah] = React.useState(false);
	const [batal, setBatal] = React.useState(false);
	const [tutupBuka, setTutupBuka] = React.useState(false);
	const [koreksi, setKoreksi] = React.useState<{
		buka: boolean;
		jenis: JenisKoreksi;
		peserta: Peserta | null;
	}>({
		buka: false,
		jenis: "hadir",
		peserta: null,
	});
	const segar = [trpc.guestEvent.list];
	const pendaftaran = useAksi(trpc.guestEvent.setRegistration, segar);
	const batalkan = useAksi(trpc.guestEvent.cancelEvent, segar);
	const catat = useAksi(trpc.guestEvent.correctAttendance, segar);
	const keluarkan = useAksi(trpc.guestEvent.removeGuest, segar);
	const buat = () => setFormulir({ buka: true, lama: null });
	useAksiAlamat(DASAR, (aksi) => {
		if (aksi === "baru") buat();
	});

	const semua = query.data ?? [];
	const cocok = semua.filter((d) =>
		d.judul.toLowerCase().includes(kata.trim().toLowerCase()),
	);
	const d = semua.find((x) => x.id === pilihan.id) ?? null;
	const bolehScan = hasPermission(access, "attendance.scan");
	const scan = (id: string) => router.push(`/scan?peserta=${id}`);
	const kini = semua.find((x) => x.berlangsung);

	const kepala = (
		<div ref={panel}>
			<ModuleHeader
				title="Peserta luar"
				hero={{
					art: ART,
					eyebrow: "Kegiatan umum",
					stats: query.data && [
						{
							label: "Dibuka",
							value: semua.filter((x) => x.status === "BUKA").length,
						},
						{
							label: "Terdaftar",
							value: semua
								.filter((x) => !x.lewat)
								.reduce((n, x) => n + x.jumlah, 0),
						},
						...(kini ? [{ label: "Hadir", value: kini.jumlahHadir }] : []),
					],
				}}
				primaryAction={
					bolehBuat
						? {
								label: "Buat kegiatan",
								icon: ikon(Plus),
								onClick: buat,
								testId: "tmu-buat",
							}
						: kini && bolehScan
							? {
									label: "Scan peserta",
									icon: ikon(QrCode),
									onClick: () => scan(kini.id),
									testId: "tmu-scan",
								}
							: undefined
				}
			/>
		</div>
	);

	const daftar = (
		<DaftarModul
			label="Kegiatan peserta luar"
			cari={
				semua.length > 5
					? {
							label: "Cari kegiatan",
							contoh: "Cari kegiatan",
							nilai: kata,
							ubah: setKata,
						}
					: undefined
			}
			query={query}
			items={cocok}
			art={ART}
			kelompok={(x) =>
				x.berlangsung ? "Hari ini" : x.lewat ? "Selesai" : "Akan datang"
			}
			terpilih={pilihan.id}
			onBuka={pilihan.buka}
			baris={(x) => ({
				ikon: <UserPlus size={20} />,
				judul: x.judul,
				meta: `${hariJam(x.mulai)} · ${x.berlangsung || x.lewat ? `${x.jumlahHadir} dari ${x.jumlah} hadir` : x.kuota ? `${x.jumlah} dari ${x.kuota} terisi` : `${x.jumlah} terdaftar`}`,
				penanda: (!x.lewat || x.batal) && (
					<Badge tone={STATUS[x.status].tone} showDot={false}>
						{STATUS[x.status].label}
					</Badge>
				),
				aksi: [
					x.berlangsung &&
						bolehScan && {
							label: "Scan peserta",
							pendek: "Scan",
							icon: ikon(QrCode),
							tone: "utama",
							onSelect: () => scan(x.id),
						},
					["BUKA", "PENUH", "NANTI"].includes(x.status) && {
						label: "Bagikan",
						icon: ikon(ShareNetwork),
						onSelect: () => {
							pilihan.buka(x.id);
							setBagikan(true);
						},
					},
					x.bolehKelola &&
						!x.lewat && {
							label: "Ubah kegiatan",
							pendek: "Ubah",
							icon: ikon(PencilSimple),
							onSelect: () => setFormulir({ buka: true, lama: x }),
						},
				],
			})}
			kosong={{
				title: "Belum ada kegiatan, nih",
				description: bolehBuat
					? "Buat kegiatan untuk peserta di luar SR dan DT."
					: "Kegiatan umum yang dibuat pengurus muncul di sini.",
				action: bolehBuat && (
					<Button variant="primary" leadingIcon={ikon(Plus)} onClick={buat}>
						Buat kegiatan
					</Button>
				),
			}}
		/>
	);

	let isi = null;
	if (d) {
		const terbuka = ["BUKA", "PENUH", "NANTI"].includes(d.status);
		isi = (
			<IsiModul
				testId="tmu-isi"
				status={<StatusDot {...STATUS[d.status]} />}
				judul={d.judul}
				meta={
					d.batal
						? `Dibatalkan ${hariJam(d.batal.waktu)}`
						: d.lewat
							? "Kegiatan sudah selesai"
							: d.status === "NANTI"
								? `Dibuka ${hariJam(d.buka)}`
								: terbuka
									? `Ditutup ${hariJam(d.tutup)}`
									: "Tautannya tidak menerima pendaftar baru"
				}
				aksi={[
					d.berlangsung &&
						bolehScan && {
							label: "Scan peserta",
							icon: ikon(QrCode),
							onClick: () => scan(d.id),
							utama: true,
						},
					terbuka && {
						label: "Bagikan",
						icon: ikon(ShareNetwork),
						onClick: () => setBagikan(true),
					},
					d.bolehKelola &&
						!d.lewat && {
							label: "Tambah peserta",
							icon: ikon(UserPlus),
							onClick: () => setTambah(true),
							diMenu: true,
						},
					d.bolehKelola &&
						!d.lewat && {
							label: "Ubah kegiatan",
							icon: ikon(PencilSimple),
							onClick: () => setFormulir({ buka: true, lama: d }),
							diMenu: true,
						},
					d.bolehKelola &&
						d.peserta.length > 0 && {
							label: "Unduh CSV",
							icon: ikon(DownloadSimple),
							onClick: () => unduhPeserta(d),
							diMenu: !d.lewat,
						},
					d.bolehKelola &&
						!d.lewat &&
						(terbuka
							? {
									label: "Tutup pendaftaran",
									icon: ikon(X),
									onClick: () => setTutupBuka(true),
									diMenu: true,
								}
							: {
									label: "Buka lagi pendaftaran",
									icon: ikon(ArrowCounterClockwise),
									onClick: () =>
										pendaftaran.jalan(
											{ id: d.id, aktif: true },
											"Pendaftaran dibuka lagi.",
										),
									diMenu: d.berlangsung,
								}),
					d.bolehKelola &&
						!d.lewat && {
							label: "Batalkan kegiatan",
							icon: ikon(Prohibit),
							onClick: () => setBatal(true),
							diMenu: true,
							tone: "danger",
						},
				]}
			>
				{d.batal && (
					<Sorotan Ikon={Prohibit} judul="Kegiatan dibatalkan">
						{d.batal.alasan}
					</Sorotan>
				)}
				{d.poster[0] && (
					<img
						src={d.poster[0].url}
						alt={`Poster ${d.judul}`}
						className="k-poster"
					/>
				)}
				{d.keterangan && <p className="rs-text-body">{d.keterangan}</p>}
				<div className="k-isian-kuota">
					{d.berlangsung || d.lewat ? (
						<>
							<p className="rs-text-item">
								{`${d.jumlahHadir} dari ${d.jumlah} hadir`}
							</p>
							<ProgressBar
								ariaLabel="Peserta yang hadir"
								value={d.jumlah ? (100 * d.jumlahHadir) / d.jumlah : 0}
							/>
						</>
					) : d.kuota ? (
						<>
							<p className="rs-text-item">
								{`${d.jumlah} dari ${d.kuota} tempat terisi`}
							</p>
							<ProgressBar
								ariaLabel="Tempat terisi"
								value={(100 * d.jumlah) / d.kuota}
							/>
						</>
					) : (
						<p className="rs-text-item">{`${d.jumlah} terdaftar`}</p>
					)}
				</div>
				<DaftarData
					className="k-data-rapat"
					data={[
						{ label: "Tanggal", nilai: hari(d.mulai), Ikon: CalendarBlank },
						{ label: "Waktu", nilai: jadwal(d), Ikon: Clock },
						{ label: "Lokasi", nilai: d.lokasi, Ikon: MapPin },
						{
							label: "Kuota",
							nilai: d.kuota ? `${d.kuota} orang` : "Tanpa batas",
							Ikon: Users,
						},
					]}
				/>
				<Bagian judul="Peserta">
					<DaftarPeserta
						key={d.id}
						d={d}
						onKoreksi={(jenis, peserta) =>
							setKoreksi({ buka: true, jenis, peserta })
						}
					/>
				</Bagian>
			</IsiModul>
		);
	} else if (pilihan.id)
		isi = (
			<IsiCadangan
				query={query}
				art={ART}
				tutup={pilihan.tutup}
				judul="Peserta luar"
			/>
		);

	const k = KOREKSI[koreksi.jenis];
	return (
		<>
			<DuaPanel
				testId="screen-TMU-01"
				kepala={kepala}
				daftar={daftar}
				isi={isi}
				terpilih={pilihan.id}
				art={ART}
				ajakan={{
					title: "Pilih kegiatan",
					description: "Peserta dan pengaturan pendaftarannya tampil di sini.",
				}}
			/>
			{!pilihan.lebar && !pilihan.id && bolehBuat && (
				<TombolMelayang
					panel={panel}
					label="Buat kegiatan"
					icon={<Plus size={20} weight="bold" />}
					onClick={buat}
				/>
			)}
			<FormulirAcara
				open={formulir.buka}
				lama={formulir.lama}
				onOpenChange={(b) => setFormulir((f) => ({ ...f, buka: b }))}
				onSelesai={(id) => {
					if (id !== pilihan.id) pilihan.buka(id);
				}}
			/>
			{d && <LembarBagikan open={bagikan} onOpenChange={setBagikan} data={d} />}
			{d && (
				<Dialog
					open={tutupBuka}
					onOpenChange={setTutupBuka}
					title="Tutup pendaftaran?"
					description="Tautannya tidak menerima pendaftar baru. Tiket yang sudah ada tetap berlaku."
					confirmLabel="Tutup"
					confirmLoading={pendaftaran.tunggu}
					onConfirm={async () => {
						await pendaftaran.jalan(
							{ id: d.id, aktif: false },
							"Pendaftaran ditutup.",
						);
						setTutupBuka(false);
					}}
				/>
			)}
			{d && <TambahPeserta open={tambah} onOpenChange={setTambah} d={d} />}
			{d && (
				<LembarCatatan
					open={batal}
					onOpenChange={setBatal}
					judul="Batalkan kegiatan?"
					keterangan={`${d.jumlah ? `${d.jumlah} tiket` : "Semua tiket"} tidak berlaku lagi. Ini tidak bisa diurungkan.`}
					label="Alasan"
					aksi="Batalkan kegiatan"
					bahaya
					baris={3}
					tunggu={batalkan.tunggu}
					onKirim={async (alasan) => {
						if (
							await batalkan.jalan({ id: d.id, alasan }, "Kegiatan dibatalkan.")
						)
							setBatal(false);
					}}
				/>
			)}
			<LembarCatatan
				open={koreksi.buka}
				onOpenChange={(b) => setKoreksi((x) => ({ ...x, buka: b }))}
				judul={k.judul}
				keterangan={koreksi.peserta ? k.ket(koreksi.peserta) : undefined}
				label="Alasan"
				aksi={k.aksi}
				bahaya={k.bahaya}
				baris={3}
				tunggu={catat.tunggu || keluarkan.tunggu}
				onKirim={async (alasan) => {
					const id = koreksi.peserta?.id;
					if (!id) return;
					if (
						await (koreksi.jenis === "keluarkan"
							? keluarkan.jalan({ id, alasan }, k.pesan)
							: catat.jalan(
									{ id, hadir: koreksi.jenis === "hadir", alasan },
									k.pesan,
								))
					)
						setKoreksi((x) => ({ ...x, buka: false }));
				}}
			/>
		</>
	);
}

export function HalamanPesertaLuar() {
	return (
		<HalamanLapor title="Peserta luar">
			<PesertaLuar />
		</HalamanLapor>
	);
}
