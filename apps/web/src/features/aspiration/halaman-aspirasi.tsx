"use client";

import {
	ArrowRight,
	Buildings,
	CalendarBlank,
	CheckCircle,
	ClockCountdown,
	EyeSlash,
	Lock,
	Megaphone,
	NotePencil,
	Plus,
	SquaresFour,
	XCircle,
} from "@phosphor-icons/react";
import { Dialog } from "@resora/ui/components/dialog";
import { SelectField } from "@resora/ui/components/field";
import { ModuleHeader } from "@resora/ui/components/module-header";
import {
	StatusDot,
	type StatusDotProps,
} from "@resora/ui/components/status-dot";
import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import type { BarisDaftar } from "@/components/pola/daftar-modul";
import { DaftarModul } from "@/components/pola/daftar-modul";
import { DaftarData } from "@/components/pola/data-profil";
import { DuaPanel, usePilihan } from "@/components/pola/dua-panel";
import { IsiModul } from "@/components/pola/isi-modul";
import {
	Bagian,
	HalamanLapor,
	hariLabel,
	IsiCadangan,
	LembarCatatan,
	Riwayat,
	Sorotan,
	tanggalPenuh,
	useAksi,
	useAksiAlamat,
} from "@/components/pola/lapor";
import { TombolMelayang } from "@/components/pola/tombol-melayang";
import { useAccess } from "@/components/providers";
import { FormulirAspirasi } from "@/features/aspiration/formulir";
import { JENIS, PILIHAN_JENIS } from "@/features/aspiration/jenis";
import { hasPermission } from "@/lib/rbac";
import type { Keluaran } from "@/lib/tipe-api";
import { trpc } from "@/utils/trpc";

const DASAR = "/aspirasi";

const ART = "/assets/tile-spotlight.svg";

type Dikelola = Keluaran["aspiration"]["managed"][number];
type Tanggapan = Keluaran["aspiration"]["published"][number];
type StatusAspirasi = Dikelola["status"];
type BagianDaftar = "ANTREAN" | "PUBLIKASI" | "ARSIP";
type Lembar =
	| "lanjut"
	| "tolak"
	| "catat"
	| "susun"
	| "tarik"
	| "terbitkan"
	| "sensitif";

const STATUS: Record<
	StatusAspirasi,
	{ label: string; tone: StatusDotProps["tone"] }
> = {
	MASUK: { label: "Baru masuk", tone: "warning" },
	DITINJAU: { label: "Ditinjau", tone: "info" },
	DITINDAKLANJUTI: { label: "Ditindaklanjuti", tone: "info" },
	SELESAI: { label: "Selesai", tone: "success" },
	DITOLAK: { label: "Ditolak", tone: "neutral" },
};

const PUBLIK = {
	DRAF: "Menunggu diterbitkan",
	TERBIT: "Terbit",
	DITARIK: "Ditarik",
};

/** Langkah berikutnya tiap status. */
const LANJUT: Partial<
	Record<
		StatusAspirasi,
		{
			status: StatusAspirasi;
			label: string;
			pendek?: string;
			pesan: string;
			tanya?: string;
		}
	>
> = {
	MASUK: {
		status: "DITINJAU",
		label: "Mulai tinjau",
		pendek: "Tinjau",
		pesan: "Aspirasi mulai ditinjau.",
	},
	DITINJAU: {
		status: "DITINDAKLANJUTI",
		label: "Tindak lanjuti",
		pesan: "Ditandai sedang ditindaklanjuti.",
		tanya: "Apa yang akan dilakukan?",
	},
	DITINDAKLANJUTI: {
		status: "SELESAI",
		label: "Selesaikan",
		pesan: "Aspirasi selesai.",
		tanya: "Apa hasilnya?",
	},
};

const Status = ({ a }: { a: Dikelola }) => (
	<StatusDot tone={STATUS[a.status].tone} label={STATUS[a.status].label} />
);

const selesai = (a: Dikelola) =>
	a.status === "SELESAI" || a.status === "DITOLAK";

const ISI_TAB: Record<BagianDaftar, (a: Dikelola) => boolean> = {
	ANTREAN: (a) => !selesai(a),
	PUBLIKASI: (a) => a.publik !== null && a.publik.status !== "DITARIK",
	ARSIP: selesai,
};

const teksCari = (a: Dikelola | Tanggapan) =>
	"isi" in a
		? `${a.isi} ${a.publik?.teks ?? ""} ${a.kode} ${a.tujuanNama}`
		: `${a.teks} ${a.tujuanNama}`;

function Aspirasi() {
	const { access } = useAccess();
	const mengelola = hasPermission(access, "aspiration.manage");
	const bolehKirim = hasPermission(access, "aspiration.submit");
	const pilihan = usePilihan(DASAR);
	const panel = React.useRef<HTMLDivElement>(null);
	const antrean = useQuery({
		...trpc.aspiration.managed.queryOptions(),
		enabled: mengelola,
		retry: false,
	});
	const terbitan = useQuery({
		...trpc.aspiration.published.queryOptions(),
		enabled: !mengelola,
		retry: false,
	});
	const query = mengelola ? antrean : terbitan;
	const [tab, setTab] = React.useState<BagianDaftar>("ANTREAN");
	const [kata, setKata] = React.useState("");
	const [jenis, setJenis] = React.useState("");
	const [formulir, setFormulir] = React.useState(false);
	const [lembar, setLembar] = React.useState<Lembar | null>(null);
	const data = [trpc.aspiration.managed, trpc.aspiration.published];
	const status = useAksi(trpc.aspiration.changeStatus, data);
	const catat = useAksi(trpc.aspiration.note, data);
	const sensitif = useAksi(trpc.aspiration.toggleSensitivity, data);
	const susun = useAksi(trpc.aspiration.draft, data);
	const terbitkan = useAksi(trpc.aspiration.publish, data);
	const tarik = useAksi(trpc.aspiration.withdraw, data);
	const kirim = () => setFormulir(true);
	useAksiAlamat(DASAR, (aksi) => {
		if (aksi === "baru" && bolehKirim) kirim();
	});

	const semua = (mengelola && antrean.data) || [];
	const tanggapan = (!mengelola && terbitan.data) || [];
	const terpilih = semua.find((a) => a.id === pilihan.id) ?? null;
	const dibaca = tanggapan.find((a) => a.id === pilihan.id) ?? null;
	const baru = semua.filter((a) => a.status === "MASUK").length;
	const siapTerbit = semua.filter(
		(a) => a.publik?.status === "DRAF" && !a.publik.susunanku,
	).length;
	const isiTab: readonly (Dikelola | Tanggapan)[] = mengelola
		? semua.filter(ISI_TAB[tab])
		: tanggapan;
	const cocok = isiTab.filter(
		(a) =>
			(!jenis || a.jenis === jenis) &&
			teksCari(a).toLowerCase().includes(kata.trim().toLowerCase()),
	);
	const tutupLembar = (nama: Lembar) => (buka: boolean) =>
		setLembar(buka ? nama : null);
	const selesaikan = async <M extends { id: string }, H>(
		aksi: {
			jalan: (
				masukan: M,
				pesan: string | ((hasil: H) => string),
			) => Promise<H | null>;
		},
		masukan: Omit<M, "id">,
		pesan: string | ((hasil: H) => string),
	) => {
		if (!terpilih) return;
		if (await aksi.jalan({ ...masukan, id: terpilih.id } as M, pesan))
			setLembar(null);
	};

	const kepala = (
		<div ref={panel}>
			<ModuleHeader
				title="Aspirasi"
				hero={{
					art: ART,
					eyebrow: mengelola ? "Dikelola HCO" : "Tanpa nama",
					note: mengelola
						? undefined
						: "Ada saran, kritik, atau unek-unek? Tumpahkan saja, namamu nggak ikut tersimpan.",
					stats:
						mengelola && query.data
							? [
									{ label: "Baru", value: baru },
									{
										label: "Diproses",
										value: semua.filter((a) => !selesai(a)).length - baru,
									},
									{ label: "Siap terbit", value: siapTerbit },
								]
							: undefined,
				}}
				primaryAction={
					bolehKirim
						? {
								label: "Kirim aspirasi",
								icon: <Plus size={18} weight="bold" />,
								onClick: kirim,
								testId: "asp-kirim",
							}
						: undefined
				}
			/>
		</div>
	);

	/** Aksi singkat di baris; yang butuh isian membuka aspirasinya dulu. */
	const aksiBaris = (a: Dikelola): BarisDaftar["aksi"] => {
		const berikut = LANJUT[a.status];
		const siap = a.publik?.status === "DRAF" && !a.publik.susunanku;
		const buka = (nama: Lembar) => () => {
			pilihan.buka(a.id);
			setLembar(nama);
		};
		return [
			siap && {
				label: "Terbitkan",
				pendek: "Terbit",
				icon: <Megaphone size={20} weight="bold" />,
				tone: "utama",
				onSelect: buka("terbitkan"),
			},
			berikut && {
				label: berikut.label,
				pendek: berikut.pendek,
				icon: <ArrowRight size={20} weight="bold" />,
				tone: siap ? undefined : "utama",
				onSelect: berikut.tanya
					? buka("lanjut")
					: () =>
							status.jalan({ id: a.id, status: berikut.status }, berikut.pesan),
			},
			berikut &&
				a.publik?.status !== "TERBIT" && {
					label: "Tolak",
					icon: <XCircle size={20} weight="bold" />,
					tone: "danger",
					onSelect: buka("tolak"),
				},
		];
	};
	const daftar = (
		<DaftarModul
			label={mengelola ? "Aspirasi" : "Tanggapan yang diterbitkan"}
			tab={
				mengelola
					? {
							label: "Bagian",
							nilai: tab,
							ubah: setTab,
							pilihan: [
								{
									value: "ANTREAN",
									label: "Antrean",
									badge: baru || undefined,
								},
								{
									value: "PUBLIKASI",
									label: "Publikasi",
									badge: siapTerbit || undefined,
								},
								{ value: "ARSIP", label: "Arsip" },
							],
						}
					: undefined
			}
			cari={{
				label: "Cari aspirasi",
				contoh: mengelola ? "Cari isi atau kode" : "Cari tanggapan",
				nilai: kata,
				ubah: setKata,
				filter: {
					activeCount: jenis ? 1 : 0,
					onReset: () => setJenis(""),
					content: (
						<SelectField
							label="Jenis"
							value={jenis}
							onChange={(e) => setJenis(e.target.value)}
							placeholder="Semua jenis"
							options={[
								{ value: "", label: "Semua jenis" },
								...PILIHAN_JENIS.map(({ value, label }) => ({ value, label })),
							]}
						/>
					),
				},
			}}
			catatan={
				mengelola ? undefined : { teks: "Tanggapan untuk aspirasi yang masuk" }
			}
			query={query}
			items={cocok}
			art={ART}
			kelompok={mengelola ? (a) => hariLabel(a.tanggal) : undefined}
			terpilih={pilihan.id}
			onBuka={pilihan.buka}
			baris={(a) => ({
				ikon: React.createElement(JENIS[a.jenis].Ikon, { size: 20 }),
				judul:
					"isi" in a ? (tab === "PUBLIKASI" ? a.publik?.teks : a.isi) : a.teks,
				meta:
					"isi" in a ? (
						<span className="k-meta-status">
							{tab === "PUBLIKASI" && a.publik ? (
								<StatusDot
									tone={a.publik.status === "TERBIT" ? "success" : "warning"}
									label={PUBLIK[a.publik.status]}
								/>
							) : (
								<Status a={a} />
							)}
							<span>{`${JENIS[a.jenis].label} · ${a.tujuanNama}`}</span>
						</span>
					) : (
						`${JENIS[a.jenis].label} · ${a.tujuanNama} · ${hariLabel(a.tanggal)}`
					),
				penanda: "isi" in a && a.sensitif && (
					<Lock
						size={16}
						weight="bold"
						aria-label="Sensitif"
						className="text-[var(--rs-ink-muted)]"
					/>
				),
				aksi: "isi" in a ? aksiBaris(a) : undefined,
			})}
			kosong={
				!mengelola
					? {
							title: "Belum ada tanggapan, sabar ya",
							description:
								"Begitu HCO menerbitkan tanggapan, langsung muncul di sini.",
						}
					: {
							ANTREAN: {
								title: "Antrean kosong",
								description: "Aspirasi baru bakal nongol di sini.",
							},
							PUBLIKASI: {
								title: "Belum ada publikasi",
								description:
									"Susun teks publik dari aspirasi yang sedang ditinjau.",
							},
							ARSIP: {
								title: "Arsipnya masih kosong melompong",
								description:
									"Aspirasi yang selesai atau ditolak pindah ke sini.",
							},
						}[tab]
			}
		/>
	);

	let isi = null;
	const lanjut = terpilih && LANJUT[terpilih.status];
	if (dibaca)
		isi = (
			<IsiModul
				status={
					<StatusDot
						tone={dibaca.status === "SELESAI" ? "success" : "info"}
						label={dibaca.status === "SELESAI" ? "Selesai" : "Sedang ditangani"}
					/>
				}
				judul={`${JENIS[dibaca.jenis].label} untuk ${dibaca.tujuanNama.replace("Seluruh", "seluruh")}`}
				meta={`Diterbitkan HCO, ${tanggalPenuh(dibaca.tanggal)}`}
			>
				<p className="rs-text-body k-isi-teks">{dibaca.teks}</p>
			</IsiModul>
		);
	else if (terpilih) {
		const a = terpilih;
		const terbit = a.publik?.status === "TERBIT";
		const draf = a.publik?.status === "DRAF";
		const bolehSusun =
			!terbit && !a.sensitif && !["MASUK", "DITOLAK"].includes(a.status);
		const siap = draf && !a.publik?.susunanku;
		isi = (
			<IsiModul
				testId="asp-isi"
				status={<Status a={a} />}
				judul={`${JENIS[a.jenis].label} untuk ${a.tujuan ? a.tujuanNama : "seluruh asrama"}`}
				meta={`${a.kode} · Pengirim tidak dikenal`}
				aksi={[
					siap && {
						label: "Terbitkan",
						utama: true,
						icon: <Megaphone size={18} weight="bold" />,
						onClick: () => setLembar("terbitkan"),
					},
					lanjut && {
						label: lanjut.label,
						utama: !siap,
						icon: <ArrowRight size={18} weight="bold" />,
						onClick: () =>
							lanjut.tanya
								? setLembar("lanjut")
								: selesaikan(status, { status: lanjut.status }, lanjut.pesan),
					},
					bolehSusun && {
						label: draf ? "Ubah teks" : "Teks publik",
						icon: <NotePencil size={18} weight="bold" />,
						onClick: () => setLembar("susun"),
					},
					terbit && {
						label: "Tarik",
						icon: <EyeSlash size={18} weight="bold" />,
						onClick: () => setLembar("tarik"),
					},
					{
						diMenu: true,
						label: a.catatan
							? "Ubah catatan internal"
							: "Tambah catatan internal",
						icon: <NotePencil size={18} weight="bold" />,
						onClick: () => setLembar("catat"),
					},
					!terbit &&
						a.status !== "DITOLAK" && {
							diMenu: true,
							label: a.sensitif ? "Lepas tanda sensitif" : "Tandai sensitif",
							icon: <Lock size={18} weight="bold" />,
							onClick: () =>
								draf
									? setLembar("sensitif")
									: selesaikan(sensitif, {}, (r) =>
											r.sensitif
												? "Ditandai sensitif."
												: "Tanda sensitif dilepas.",
										),
						},
					lanjut &&
						!terbit && {
							diMenu: true,
							label: "Tolak",
							icon: <XCircle size={18} weight="bold" />,
							tone: "danger",
							onClick: () => setLembar("tolak"),
						},
				]}
			>
				{a.sensitif && (
					<Sorotan Ikon={Lock} judul="Aspirasi sensitif">
						Tidak bisa diterbitkan selama ditandai sensitif.
					</Sorotan>
				)}
				<p className="rs-text-body k-isi-teks">{a.isi}</p>
				<DaftarData
					className="k-data-rapat"
					data={[
						{ label: "Jenis", nilai: JENIS[a.jenis].label, Ikon: SquaresFour },
						{ label: "Untuk", nilai: a.tujuanNama, Ikon: Buildings },
						{
							label: "Tanggal masuk",
							nilai: tanggalPenuh(a.tanggal),
							Ikon: CalendarBlank,
						},
					]}
				/>
				{a.publik && (
					<Bagian judul="Teks publik">
						<div className="k-publik">
							<StatusDot
								tone={terbit ? "success" : draf ? "warning" : "neutral"}
								label={PUBLIK[a.publik.status]}
							/>
							<p className="rs-text-body k-isi-teks">{a.publik.teks}</p>
							<p className="rs-text-meta text-[var(--rs-ink-muted)]">
								{draf && a.publik.susunanku
									? "Kamu yang menyusun, jadi pengelola lain yang menerbitkan."
									: `Disusun ${a.publik.penyusun}`}
							</p>
						</div>
					</Bagian>
				)}
				{a.catatan && (
					<Bagian judul="Catatan internal">
						<p className="rs-text-support k-isi-teks">{a.catatan}</p>
					</Bagian>
				)}
				{a.riwayat.length > 0 && (
					<Bagian judul="Riwayat">
						<Riwayat items={a.riwayat} />
					</Bagian>
				)}
			</IsiModul>
		);
	} else if (pilihan.id)
		isi = (
			<IsiCadangan
				query={query}
				art={ART}
				tutup={pilihan.tutup}
				judul="Aspirasi"
			/>
		);

	return (
		<>
			<DuaPanel
				testId="screen-ASP-01"
				kepala={kepala}
				daftar={daftar}
				isi={isi}
				terpilih={pilihan.id}
				art={ART}
				ajakan={{
					title: mengelola ? "Pilih aspirasi" : "Pilih tanggapan",
					description: "Isinya tampil di sini.",
				}}
			/>
			{bolehKirim && !pilihan.lebar && !pilihan.id && (
				<TombolMelayang
					panel={panel}
					label="Kirim aspirasi"
					icon={<Plus size={20} weight="bold" />}
					onClick={kirim}
				/>
			)}
			{bolehKirim && (
				<FormulirAspirasi open={formulir} onOpenChange={setFormulir} />
			)}
			{mengelola && terpilih && (
				<>
					<LembarCatatan
						open={lembar === "lanjut"}
						onOpenChange={tutupLembar("lanjut")}
						judul={lanjut?.label ?? ""}
						label={lanjut?.tanya ?? ""}
						wajib={false}
						aksi={lanjut?.label ?? ""}
						tunggu={status.tunggu}
						onKirim={(catatan) =>
							lanjut &&
							selesaikan(
								status,
								{ status: lanjut.status, catatan },
								lanjut.pesan,
							)
						}
					/>
					<LembarCatatan
						open={lembar === "tolak"}
						onOpenChange={tutupLembar("tolak")}
						judul="Tolak aspirasi ini?"
						keterangan="Aspirasi pindah ke Arsip dan tidak bisa diproses lagi."
						label="Alasan"
						aksi="Tolak"
						bahaya
						tunggu={status.tunggu}
						onKirim={(catatan) =>
							selesaikan(
								status,
								{ status: "DITOLAK", catatan },
								"Aspirasi ditolak.",
							)
						}
					/>
					<LembarCatatan
						open={lembar === "catat"}
						onOpenChange={tutupLembar("catat")}
						judul="Catatan internal"
						keterangan="Hanya terlihat oleh pengelola aspirasi."
						label="Catatan"
						awal={terpilih.catatan}
						wajib={false}
						maks={1000}
						aksi="Simpan"
						tunggu={catat.tunggu}
						onKirim={(catatan) =>
							selesaikan(catat, { catatan }, "Catatan disimpan.")
						}
					/>
					<LembarCatatan
						open={lembar === "susun"}
						onOpenChange={tutupLembar("susun")}
						judul="Teks publik"
						keterangan="Pengelola lain memeriksa dan menerbitkannya."
						label="Teks yang akan dibaca semua"
						awal={terpilih.publik?.teks ?? ""}
						minimal={10}
						maks={1000}
						baris={6}
						aksi="Ajukan"
						tunggu={susun.tunggu}
						onKirim={(teks) =>
							selesaikan(susun, { teks }, "Teks diajukan untuk diterbitkan.")
						}
					>
						<details className="k-asli rs-text-support">
							<summary>Lihat aspirasi aslinya</summary>
							<p className="k-isi-teks">{terpilih.isi}</p>
						</details>
					</LembarCatatan>
					<LembarCatatan
						open={lembar === "tarik"}
						onOpenChange={tutupLembar("tarik")}
						judul="Tarik dari publikasi?"
						keterangan="Teksnya langsung hilang dari halaman Aspirasi."
						label="Alasan"
						aksi="Tarik"
						bahaya
						tunggu={tarik.tunggu}
						onKirim={(alasan) =>
							selesaikan(tarik, { alasan }, "Ditarik dari publikasi.")
						}
					/>
					<Dialog
						open={lembar === "terbitkan"}
						onOpenChange={tutupLembar("terbitkan")}
						icon={<CheckCircle size={26} weight="bold" />}
						title="Terbitkan teks ini?"
						description="Semua SR dan DT bisa membacanya. Pastikan tidak ada petunjuk tentang pengirimnya."
						confirmLabel="Terbitkan"
						confirmLoading={terbitkan.tunggu}
						onConfirm={() => selesaikan(terbitkan, {}, "Teks terbit.")}
					/>
					<Dialog
						open={lembar === "sensitif"}
						onOpenChange={tutupLembar("sensitif")}
						icon={<ClockCountdown size={26} weight="bold" />}
						title="Tandai sensitif?"
						description="Teks publik yang menunggu diterbitkan akan dihapus."
						confirmLabel="Tandai sensitif"
						confirmLoading={sensitif.tunggu}
						onConfirm={() => selesaikan(sensitif, {}, "Ditandai sensitif.")}
					/>
				</>
			)}
		</>
	);
}

export function HalamanAspirasi() {
	return (
		<HalamanLapor title="Aspirasi">
			<Aspirasi />
		</HalamanLapor>
	);
}
