"use client";

import type { Icon } from "@phosphor-icons/react";
import {
	CalendarDots,
	ChartBar,
	CheckCircle,
	House,
	ShieldWarning,
	Sparkle,
	UsersThree,
} from "@phosphor-icons/react";
import type { ViolationType } from "@resora/api/modules/violations/violations.contracts";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import { SelectField } from "@resora/ui/components/field";
import { ModuleHeader } from "@resora/ui/components/module-header";
import { Segmented } from "@resora/ui/components/segmented";
import { Skeleton } from "@resora/ui/components/skeleton";
import type { StatusDotProps } from "@resora/ui/components/status-dot";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@resora/ui/components/table";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import * as React from "react";
import type { KeadaanQuery } from "@/components/pola/daftar-modul";
import { TabIkon } from "@/components/pola/tab-ikon";
import { RouteGuard } from "@/components/route-guard";
import { JENIS } from "@/features/violations/public";
import { namaGedung } from "@/lib/gedung";
import { useIngatan, useRouter } from "@/lib/navigasi";
import type { Keluaran } from "@/lib/tipe-api";
import { trpc } from "@/utils/trpc";

type Ringkasan = NonNullable<Keluaran["dashboard"]["ditmawaSummary"]>;
type ButirKegiatan = NonNullable<Ringkasan["kegiatan"]>["daftar"][number];

interface PropsBagian {
	d: Ringkasan;
	query: KeadaanQuery;
	setKebersihanId: (id: string) => void;
}

interface Batangan {
	nama: string;
	nilai: number | null;
	teks: string;
}

// Data yang belum ada tampil sebagai strip, bukan nol.
const angka = (n: number | null | undefined, desimal = 0) =>
	n == null
		? "—"
		: n.toLocaleString("id-ID", {
				minimumFractionDigits: desimal,
				maximumFractionDigits: desimal,
			});

const persen = (n: number | null | undefined) =>
	n == null ? "—" : `${angka(n)}%`;

const tanggal = (waktu: string) =>
	new Date(
		waktu.length > 10 ? waktu : `${waktu}T00:00:00+07:00`,
	).toLocaleDateString("id-ID", {
		day: "numeric",
		month: "short",
		year: "numeric",
		timeZone: "Asia/Jakarta",
	});

/** Batang mendatar satu warna. data: [{ nama, nilai, teks }]; tanpa `maks`, yang terbesar jadi acuan. */
function Batang({
	label,
	data,
	maks,
}: {
	label: string;
	data: readonly Batangan[];
	maks?: number;
}) {
	const acuan = maks ?? Math.max(1, ...data.map((d) => d.nilai ?? 0));
	return (
		<ul className="k-batang" aria-label={label}>
			{data.map((d) => (
				<li key={d.nama}>
					<span className="rs-text-support">{d.nama}</span>
					<span className="k-batang-rel" aria-hidden="true">
						{d.nilai !== null && d.nilai > 0 && (
							<span
								style={{ width: `${Math.min(100, (100 * d.nilai) / acuan)}%` }}
							/>
						)}
					</span>
					<span className="rs-text-item rs-tabular">{d.teks}</span>
				</li>
			))}
		</ul>
	);
}

const Angka = ({
	data,
}: {
	data: readonly { label: string; nilai: React.ReactNode }[];
}) => (
	<div className="k-hitung">
		{data.map((d) => (
			<div key={d.label}>
				<strong className="rs-text-section rs-tabular">{d.nilai}</strong>
				<span className="rs-text-meta text-[var(--rs-ink-muted)]">
					{d.label}
				</span>
			</div>
		))}
	</div>
);

const Kosong = ({ children }: { children: React.ReactNode }) => (
	<p className="rs-text-support text-[var(--rs-ink-muted)]">{children}</p>
);

/** Satu bagian; bila datanya gagal dimuat, bagian lain tetap tampil. ke: tautan ke rinciannya. */
function Kartu<T>({
	judul,
	ket,
	data,
	query,
	ke,
	label = "Lihat rincian",
	children,
}: {
	judul: string;
	ket?: React.ReactNode;
	data: T | null;
	query: KeadaanQuery;
	ke?: string;
	label?: string;
	children: (data: T) => React.ReactNode;
}) {
	const router = useRouter();
	return (
		<Card
			as="section"
			aria-label={judul}
			className="flex min-w-0 flex-col gap-4"
		>
			<header className="flex items-start justify-between gap-3">
				<div className="min-w-0">
					<h2 className="rs-text-card-title">{judul}</h2>
					{ket && (
						<p className="rs-text-meta text-[var(--rs-ink-muted)]">{ket}</p>
					)}
				</div>
				{ke && (
					<button
						type="button"
						className="k-tautan-rincian rs-text-action"
						aria-label={`${label}: ${judul}`}
						onClick={() => router.push(ke)}
					>
						{label}
					</button>
				)}
			</header>
			{data ? (
				children(data)
			) : (
				<div className="flex flex-col items-start gap-3">
					<Kosong>Bagian ini belum mau muncul. Coba lagi sebentar, ya.</Kosong>
					<Button
						size="sm"
						variant="secondary"
						loading={query.isFetching}
						onClick={() => query.refetch()}
					>
						Coba lagi
					</Button>
				</div>
			)}
		</Card>
	);
}

/** Dua sudut pandang untuk angka yang sama, misalnya per jenis dan per gedung. */
function Pilah({
	label,
	pilihan,
}: {
	label: string;
	pilihan: readonly {
		value: string;
		label: string;
		data: readonly Batangan[];
		maks?: number;
	}[];
}) {
	const [aktif, setAktif] = React.useState(pilihan[0]?.value ?? "");
	const p = pilihan.find((x) => x.value === aktif);
	if (!p) return null;
	return (
		<>
			<Segmented
				ariaLabel={label}
				value={aktif}
				onValueChange={setAktif}
				options={pilihan.map(({ value, label: nama }) => ({
					value,
					label: nama,
				}))}
				fullWidth
			/>
			<Batang
				label={`${label} ${p.label.toLowerCase()}`}
				data={p.data}
				maks={p.maks}
			/>
		</>
	);
}

/** kolom: [judul, isi(baris)]; kolom pertama nama, sisanya angka. */
const Tabel = <T,>({
	label,
	kolom,
	data,
}: {
	label: string;
	kolom: readonly [judul: string, isi: (baris: T) => React.ReactNode][];
	data: readonly T[];
}) => (
	<Table caption={label} bare className="k-tabel-rapat">
		<TableHeader>
			<tr>
				{kolom.map(([judul], i) => (
					<TableHead key={judul} className={i > 0 ? "text-right" : undefined}>
						{judul}
					</TableHead>
				))}
			</tr>
		</TableHeader>
		<TableBody>
			{data.map((x, n) => (
				<TableRow key={n}>
					{kolom.map(([judul, isi], i) => (
						<TableCell key={judul} numeric={i > 0}>
							{isi(x)}
						</TableCell>
					))}
				</TableRow>
			))}
		</TableBody>
	</Table>
);

const hitungan = <T,>(
	daftar: readonly { kunci: T; jumlah: number }[],
	nama: (kunci: T) => string,
) =>
	daftar.map((x) => ({
		nama: nama(x.kunci),
		nilai: x.jumlah,
		teks: angka(x.jumlah),
	}));

/** Seperti `hitungan`, ditambah persentasenya dari semua baris. */
const porsi = <T,>(
	daftar: readonly { kunci: T; jumlah: number }[],
	nama: (kunci: T) => string,
) => {
	const jumlah = daftar.reduce((n, x) => n + x.jumlah, 0);
	return daftar.map((x) => ({
		nama: nama(x.kunci),
		nilai: x.jumlah,
		teks: `${angka(x.jumlah)} (${persen((100 * x.jumlah) / jumlah)})`,
	}));
};

const gedung = (g: string | null) => namaGedung(g) ?? "Tanpa gedung";

const jenisPelanggaran = (x: string) => JENIS[x as ViolationType].label;

const KEADAAN: Record<string, { label: string; tone: StatusDotProps["tone"] }> =
	{
		BERJALAN: { label: "Berlangsung", tone: "success" },
		TERJADWAL: { label: "Terjadwal", tone: "info" },
		SELESAI: { label: "Selesai", tone: "neutral" },
	};

const DaftarKegiatan = ({ daftar }: { daftar: readonly ButirKegiatan[] }) => (
	<ul className="k-tamu">
		{daftar.map((x) => (
			<li key={x.id} className="k-tamu-baris">
				<div className="min-w-0 flex-1">
					<p className="rs-text-item">{x.judul}</p>
					<p className="rs-text-meta text-[var(--rs-ink-muted)]">
						{[
							tanggal(x.mulai),
							x.panitia,
							x.keadaan === "SELESAI"
								? `${angka(x.hadir)} dari ${angka(x.diundang)} hadir`
								: `${angka(x.diundang)} undangan`,
						]
							.filter(Boolean)
							.join(" · ")}
					</p>
				</div>
				{x.keadaan === "SELESAI" ? (
					<span className="rs-text-item rs-tabular">{persen(x.rasio)}</span>
				) : (
					<Badge tone={KEADAAN[x.keadaan]?.tone} showDot={false}>
						{KEADAAN[x.keadaan]?.label}
					</Badge>
				)}
			</li>
		))}
	</ul>
);

interface BagianDitmawa {
	id: string;
	label: string;
	Ikon: Icon;
	Isi: React.ComponentType<PropsBagian>;
}

function IsiRingkasan({ d, query }: PropsBagian) {
	const router = useRouter();
	const final = d.penilaian?.find((p) => p.final);
	const ubin: [id: string, label: string, nilai: string][] = [
		["organisasi", "SR menjabat", angka(d.organisasi?.jumlah)],
		["kegiatan", "Kegiatan", angka(d.kegiatan?.total)],
		["kehadiran", "Rasio hadir", persen(d.kehadiran?.rasio)],
		["penilaian", "Rata-rata nilai final", angka(final?.rata, 1)],
		["pelanggaran", "Catatan pelanggaran", angka(d.pelanggaran?.jumlah)],
		[
			"kebersihan",
			"Kebersihan (1–5)",
			angka(d.kebersihan?.nama ? d.kebersihan.nilai : null, 1),
		],
	];
	return (
		<>
			<ul className="k-ubin" aria-label="Angka utama">
				{ubin.map(([id, label, nilai]) => {
					const Ikon = BAGIAN.find((b) => b.id === id)?.Ikon ?? House;
					return (
						<li key={id}>
							<button type="button" onClick={() => router.push(alamat(id))}>
								<span className="k-ubin-ikon" aria-hidden="true">
									<Ikon size={20} weight="fill" />
								</span>
								<strong className="rs-text-section rs-tabular">{nilai}</strong>
								<span className="rs-text-meta text-[var(--rs-ink-muted)]">
									{label}
								</span>
							</button>
						</li>
					);
				})}
			</ul>
			<div className="k-kisi">
				<Kartu
					judul="Terbaru di inDorm"
					ket={
						d.beritaAcara &&
						`${angka(d.beritaAcara.jumlah)} postingan SR dan Dorm Team pada periode ini.`
					}
					data={d.beritaAcara}
					query={query}
					ke="/berita-acara"
					label="Lihat semua"
				>
					{(k) =>
						!k.jumlah ? (
							<Kosong>
								Belum ada postingan di periode ini. Masih adem ayem.
							</Kosong>
						) : (
							<ul className="k-teramai">
								{k.terbaru.map((b) => (
									<li key={b.id}>
										<button
											type="button"
											onClick={() => router.push(`/berita-acara/${b.id}`)}
										>
											{b.foto ? (
												<img src={b.foto} alt="" loading="lazy" />
											) : (
												<span className="k-galeri-kata" aria-hidden="true">
													“ ”
												</span>
											)}
											<span className="min-w-0">
												<span className="rs-text-support k-dua-baris">
													{b.teks || `Foto ${b.penulis}`}
												</span>
												<span className="rs-text-meta text-[var(--rs-ink-muted)]">
													{`${b.penulis} · ${tanggal(b.waktu)}`}
												</span>
											</span>
										</button>
									</li>
								))}
							</ul>
						)
					}
				</Kartu>
				<Kartu
					judul="Kegiatan terbaru"
					data={d.kegiatan}
					query={query}
					ke={alamat("kegiatan")}
					label="Lihat semua"
				>
					{(k) =>
						k.daftar.length === 0 ? (
							<Kosong>Belum ada kegiatan di periode ini.</Kosong>
						) : (
							<DaftarKegiatan daftar={k.daftar.slice(0, 5)} />
						)
					}
				</Kartu>
				<Kartu
					judul="Kehadiran per departemen"
					data={d.kehadiran}
					query={query}
					ke={alamat("kehadiran")}
				>
					{(k) => (
						<Batang
							label="Rasio hadir per departemen"
							maks={100}
							data={k.perDepartemen.map((x) => ({
								nama: x.nama,
								nilai: x.rasio,
								teks: persen(x.rasio),
							}))}
						/>
					)}
				</Kartu>
				<Kartu
					judul="Pelanggaran per jenis"
					data={d.pelanggaran}
					query={query}
					ke={alamat("pelanggaran")}
				>
					{(k) =>
						!k.jumlah ? (
							<Kosong>Nihil catatan di periode ini. Kabar baik!</Kosong>
						) : (
							<Batang
								label="Pelanggaran per jenis"
								data={hitungan(k.perJenis, jenisPelanggaran)}
							/>
						)
					}
				</Kartu>
			</div>
		</>
	);
}

function IsiOrganisasi({ d, query }: PropsBagian) {
	return (
		<Kartu
			judul="Struktur organisasi"
			ket="SR yang menjabat pada periode ini. Nama anggota tidak ditampilkan."
			data={d.organisasi}
			query={query}
		>
			{(k) => (
				<>
					<Angka
						data={[
							{ label: "Senior Resident", nilai: angka(k.jumlah) },
							{ label: "Departemen", nilai: angka(k.perDepartemen.length) },
							{ label: "Dorm Team aktif", nilai: angka(k.dt) },
						]}
					/>
					<Batang
						label="SR per departemen"
						data={k.perDepartemen.map((x) => ({
							nama: x.nama,
							nilai: x.nilai,
							teks: angka(x.nilai),
						}))}
					/>
					<Tabel
						label="Rincian departemen"
						data={k.perDepartemen}
						kolom={[
							["Departemen", (x) => x.nama],
							["SR", (x) => angka(x.nilai)],
							["Ketua", (x) => angka(x.ketua)],
						]}
					/>
				</>
			)}
		</Kartu>
	);
}

function IsiKegiatan({ d, query }: PropsBagian) {
	const [semua, setSemua] = React.useState(false);
	return (
		<>
			<Kartu
				judul="Kegiatan"
				ket="Kegiatan internal SR dan DT, ditambah kegiatan umum untuk peserta luar."
				data={d.kegiatan}
				query={query}
			>
				{(k) => (
					<Angka
						data={[
							{ label: "Selesai", nilai: k.selesai },
							{ label: "Berlangsung", nilai: k.berjalan },
							{ label: "Terjadwal", nilai: k.terjadwal },
							{ label: "Kegiatan umum", nilai: k.umum },
							{ label: "Peserta umum hadir", nilai: k.pesertaUmum },
						]}
					/>
				)}
			</Kartu>
			{d.kegiatan && (
				<Kartu
					judul="Daftar kegiatan"
					ket="Rasio hadir dihitung dari undangan pada kegiatan yang sudah selesai."
					data={d.kegiatan}
					query={query}
				>
					{(k) =>
						k.daftar.length === 0 ? (
							<Kosong>Belum ada kegiatan di periode ini.</Kosong>
						) : (
							<>
								<DaftarKegiatan
									daftar={k.daftar.slice(0, semua ? undefined : 8)}
								/>
								{!semua && k.daftar.length > 8 && (
									<Button variant="secondary" onClick={() => setSemua(true)}>
										{`Lihat ${k.daftar.length - 8} kegiatan lain`}
									</Button>
								)}
							</>
						)
					}
				</Kartu>
			)}
		</>
	);
}

function IsiKehadiran({ d, query }: PropsBagian) {
	return (
		<Kartu
			judul="Kehadiran dan poin"
			ket="Pada kegiatan selesai yang mengundang SR. Kehadiran per orang tidak ditampilkan."
			data={d.kehadiran}
			query={query}
		>
			{(k) => (
				<>
					<Angka
						data={[
							{ label: "Rasio hadir", nilai: persen(k.rasio) },
							{
								label: `Hadir dari ${angka(k.undangan)} undangan`,
								nilai: angka(k.hadir),
							},
							{
								label: `Poin dari ${angka(k.maks)} maksimal`,
								nilai: angka(k.dapat),
							},
						]}
					/>
					<Pilah
						label="Kehadiran"
						pilihan={(
							[
								["rasio", "Hadir"],
								["poin", "Poin"],
							] as const
						).map(([value, label]) => ({
							value,
							label,
							maks: 100,
							data: k.perDepartemen.map((x) => ({
								nama: x.nama,
								nilai: x[value],
								teks: persen(x[value]),
							})),
						}))}
					/>
					<Tabel
						label="Kehadiran per departemen"
						data={k.perDepartemen}
						kolom={[
							["Departemen", (x) => x.nama],
							["Hadir", (x) => angka(x.hadir)],
							["Undangan", (x) => angka(x.undangan)],
							["Poin", (x) => angka(x.dapat)],
						]}
					/>
				</>
			)}
		</Kartu>
	);
}

function IsiPenilaian({ d, query }: PropsBagian) {
	return (
		<Kartu
			judul="Penilaian SR"
			ket="Hanya nilai yang sudah final, skala 0 sampai 100. Nilai per orang dan komentar tidak ditampilkan."
			data={d.penilaian}
			query={query}
		>
			{(daftar) =>
				daftar.length === 0 ? (
					<Kosong>Belum ada penilaian di periode ini.</Kosong>
				) : (
					<>
						{daftar
							.filter((p) => p.final)
							.map((p) => (
								<div key={p.id} className="flex flex-col gap-4">
									<h3 className="rs-text-item">{p.nama}</h3>
									<Angka
										data={[
											{ label: "Rata-rata nilai", nilai: angka(p.rata, 1) },
											{ label: "SR dinilai", nilai: angka(p.dinilai) },
											{ label: "Memenuhi standar", nilai: angka(p.memenuhi) },
											{
												label: "Perlu peningkatan",
												nilai: angka(
													p.memenuhi == null ? null : p.dinilai - p.memenuhi,
												),
											},
										]}
									/>
									<Batang
										label={`Rata-rata nilai ${p.nama} per departemen`}
										maks={100}
										data={p.perDepartemen.map((x) => ({
											nama: x.nama,
											nilai: x.nilai,
											teks: angka(x.nilai, 1),
										}))}
									/>
								</div>
							))}
						{daftar.some((p) => !p.final) && (
							<div className="k-situs-kartu">
								<p className="rs-text-label">Belum final</p>
								{daftar
									.filter((p) => !p.final)
									.map((p) => (
										<p key={p.id} className="rs-text-support">
											{p.nama}
										</p>
									))}
							</div>
						)}
					</>
				)
			}
		</Kartu>
	);
}

function IsiPelanggaran({ d, query }: PropsBagian) {
	return (
		<Kartu
			judul="Pelanggaran"
			ket="Jumlah catatan. Pelanggar, pelapor, dan kronologinya tidak ditampilkan."
			data={d.pelanggaran}
			query={query}
		>
			{(k) =>
				!k.jumlah ? (
					<Kosong>Nihil catatan di periode ini. Kabar baik!</Kosong>
				) : (
					<>
						<Angka
							data={[
								{ label: "Catatan", nilai: angka(k.jumlah) },
								{
									label: "Jenis terbanyak",
									nilai: k.perJenis[0]
										? jenisPelanggaran(k.perJenis[0].kunci)
										: "—",
								},
								{
									label: "Gedung terbanyak",
									nilai: k.perGedung[0] ? gedung(k.perGedung[0].kunci) : "—",
								},
							]}
						/>
						<div className="k-kisi">
							{[
								{
									judul: "Per jenis",
									data: porsi(k.perJenis, jenisPelanggaran),
								},
								{ judul: "Per gedung", data: porsi(k.perGedung, gedung) },
							].map(({ judul, data }) => (
								<section key={judul} className="flex min-w-0 flex-col gap-3">
									<h3 className="rs-text-item">{judul}</h3>
									<Batang
										label={`Pelanggaran ${judul.toLowerCase()}`}
										data={data}
									/>
								</section>
							))}
						</div>
					</>
				)
			}
		</Kartu>
	);
}

function IsiKebersihan({ d, query, setKebersihanId }: PropsBagian) {
	return (
		<Kartu
			judul="Kebersihan kamar"
			ket={
				d.kebersihan?.nama &&
				`${d.kebersihan.nama}, ${tanggal(d.kebersihan.mulai)} sampai ${tanggal(d.kebersihan.selesai)}. Nomor kamar tidak ditampilkan.`
			}
			data={d.kebersihan}
			query={query}
		>
			{(k) =>
				!k.nama ? (
					<Kosong>Belum ada pemeriksaan di periode ini.</Kosong>
				) : (
					<>
						{k.pilihan.length > 1 && (
							<SelectField
								id="ditmawa-kebersihan"
								label="Periode pemeriksaan"
								value={k.id}
								onChange={(e) => setKebersihanId(e.target.value)}
								options={k.pilihan}
							/>
						)}
						<Angka
							data={[
								{ label: "Rata-rata nilai (1–5)", nilai: angka(k.nilai, 1) },
								{
									label: `Diperiksa dari ${angka(k.kamar)} kamar`,
									nilai: angka(k.diperiksa),
								},
								{ label: "Cakupan", nilai: persen(k.cakupan) },
							]}
						/>
						<Pilah
							label="Kebersihan"
							pilihan={[
								{
									value: "nilai",
									label: "Nilai",
									maks: 5,
									data: k.perGedung.map((x) => ({
										nama: gedung(x.gedung),
										nilai: x.nilai,
										teks: angka(x.nilai, 1),
									})),
								},
								{
									value: "cakupan",
									label: "Diperiksa",
									maks: 100,
									data: k.perGedung.map((x) => ({
										nama: gedung(x.gedung),
										nilai: x.cakupan,
										teks: persen(x.cakupan),
									})),
								},
							]}
						/>
						<Tabel
							label="Kebersihan per gedung"
							data={k.perGedung}
							kolom={[
								["Gedung", (x) => gedung(x.gedung)],
								["Kamar", (x) => angka(x.kamar)],
								["Diperiksa", (x) => angka(x.diperiksa)],
								["Nilai", (x) => angka(x.nilai, 1)],
							]}
						/>
					</>
				)
			}
		</Kartu>
	);
}

const RINGKASAN: BagianDitmawa = {
	id: "",
	label: "Ringkasan",
	Ikon: House,
	Isi: IsiRingkasan,
};

const BAGIAN: readonly BagianDitmawa[] = [
	RINGKASAN,
	{
		id: "organisasi",
		label: "Organisasi",
		Ikon: UsersThree,
		Isi: IsiOrganisasi,
	},
	{ id: "kegiatan", label: "Kegiatan", Ikon: CalendarDots, Isi: IsiKegiatan },
	{ id: "kehadiran", label: "Kehadiran", Ikon: CheckCircle, Isi: IsiKehadiran },
	{ id: "penilaian", label: "Penilaian", Ikon: ChartBar, Isi: IsiPenilaian },
	{
		id: "pelanggaran",
		label: "Pelanggaran",
		Ikon: ShieldWarning,
		Isi: IsiPelanggaran,
	},
	{ id: "kebersihan", label: "Kebersihan", Ikon: Sparkle, Isi: IsiKebersihan },
];

const alamat = (id: string) => (id ? `/ditmawa?bagian=${id}` : "/ditmawa");

function Ditmawa() {
	const router = useRouter();
	const bagian = useSearchParams().get("bagian");
	const { id, label, Isi } = BAGIAN.find((b) => b.id === bagian) ?? RINGKASAN;
	const [periodeId, setPeriodeId] = useIngatan<string | undefined>(
		"ditmawa-periode",
		undefined,
	);
	const [kebersihanId, setKebersihanId] = React.useState<string>();
	const query = useQuery({
		...trpc.dashboard.ditmawaSummary.queryOptions({ periodeId, kebersihanId }),
		retry: false,
		placeholderData: keepPreviousData,
	});
	const d = query.data;
	return (
		<div className="flex flex-col gap-4" data-testid="ditmawa-overview">
			<div className="k-dua-kepala">
				<ModuleHeader
					title={label}
					hero={{
						art: "/assets/tile-rekap.svg",
						eyebrow: d ? `${d.periode.name}, hanya dibaca` : "Hanya dibaca",
						note: "Kabar asrama dalam sekali lihat.",
					}}
				/>
			</div>
			<TabIkon
				label="Bagian ringkasan"
				pilihan={BAGIAN}
				nilai={id}
				ubah={(v) => router.replace(alamat(v), { scroll: false })}
			/>
			{query.isLoading ? (
				<Skeleton className="h-64" />
			) : query.isError ? (
				<ErrorState
					onRetry={() => query.refetch()}
					retrying={query.isFetching}
				/>
			) : !d ? (
				<EmptyState
					art="/assets/tile-rekap.svg"
					title="Belum ada periode SR"
					description="Ringkasannya muncul setelah periode pertama dibuat."
				/>
			) : (
				<>
					<div className="k-periode">
						<SelectField
							id="ditmawa-periode"
							label="Periode SR"
							value={d.periode.id}
							onChange={(e) => setPeriodeId(e.target.value)}
							options={d.pilihan}
						/>
					</div>
					<Isi
						key={`${id}-${d.periode.id}`}
						d={d}
						query={query}
						setKebersihanId={setKebersihanId}
					/>
				</>
			)}
		</div>
	);
}

export function HalamanDitmawa() {
	return (
		<RouteGuard title="Ringkasan">
			<Ditmawa />
		</RouteGuard>
	);
}
