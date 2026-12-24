"use client";

import type { Icon } from "@phosphor-icons/react";
import { CaretDown, Plus, Trash, X } from "@phosphor-icons/react";
import { Avatar } from "@resora/ui/components/avatar";
import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import {
	SelectField,
	TextAreaField,
	TextField,
} from "@resora/ui/components/field";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import { Segmented } from "@resora/ui/components/segmented";
import { Sheet } from "@resora/ui/components/sheet";
import { Skeleton } from "@resora/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import type { KeadaanQuery } from "@/components/pola/daftar-modul";
import { useLebar } from "@/components/pola/dua-panel";
import { Bagian, useAksi } from "@/components/pola/lapor";
import { Urutkan } from "@/components/pola/urutkan";
import { KendaliTerbit, useSuntingan } from "@/features/cms/bagian";
import { PilihMedia } from "@/features/cms/media";
import { entri } from "@/lib/entri";
import { namaGedung } from "@/lib/gedung";
import { perute } from "@/lib/navigasi";
import { officialDepartments, officialPositions } from "@/lib/organisasi";
import type { Keluaran } from "@/lib/tipe-api";
import { trpc } from "@/utils/trpc";

type Cms = Keluaran["cms"];
type FotoTur = Cms["photoTour"]["udara"][number];
type BagianTur = "udara" | "dekat";
type NamaInformasi = keyof Cms["information"];
type DataInformasi = Cms["information"][NamaInformasi];
type Gedung = Cms["buildings"][number];
type Sr = Cms["seniorResidents"]["daftar"][number];

const DASAR = "/cms";

const ikon = (Ikon: Icon) => <Ikon size={18} weight="bold" />;

const kembali = () => perute.kembaliKe(DASAR);

/** Memuat data satu bagian, lalu menampilkan isinya. */
function Muat<T>({
	query,
	children,
}: {
	query: KeadaanQuery & { data?: T };
	children: (data: T) => React.ReactNode;
}) {
	if (query.isLoading) return <Skeleton className="h-64" />;
	if (query.isError || !query.data)
		return (
			<ErrorState onRetry={() => query.refetch()} retrying={query.isFetching} />
		);
	return children(query.data);
}

// ---------- Tur foto ----------
const TUR: Record<BagianTur, { label: string; minimal: number; ket: string }> =
	{
		udara: {
			label: "Dari udara",
			minimal: 3,
			ket: "Tampil berurutan di beranda dan halaman Asrama. Yang pertama jadi foto pembuka.",
		},
		dekat: {
			label: "Dari dekat",
			minimal: 2,
			ket: "Foto suasana di bawah foto udara.",
		},
	};

const posisi = ([x, y]: readonly [number, number]) => `${x}% ${y}%`;

/** Titik yang tetap terlihat saat foto terpotong. Ketuk fotonya, atau pakai tombol panah. */
function TitikFokus({
	url,
	nilai,
	ubah,
}: {
	url?: string;
	nilai: FotoTur["fokus"];
	ubah: (nilai: FotoTur["fokus"]) => void;
}) {
	const batas = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
	const taruh = (e: React.MouseEvent) => {
		const r = e.currentTarget.getBoundingClientRect();
		ubah([
			batas((100 * (e.clientX - r.left)) / r.width),
			batas((100 * (e.clientY - r.top)) / r.height),
		]);
	};
	const geser: Record<string, [number, number]> = {
		ArrowLeft: [-2, 0],
		ArrowRight: [2, 0],
		ArrowUp: [0, -2],
		ArrowDown: [0, 2],
	};
	return (
		<div className="grid gap-2">
			<p className="rs-text-label">Titik fokus</p>
			<div
				className="k-situs-fokus"
				// biome-ignore lint/a11y/noNoninteractiveTabindex: digeser atau digulir dengan tombol panah
				tabIndex={0}
				role="application"
				aria-label={`Titik fokus, ${nilai[0]} persen dari kiri dan ${nilai[1]} persen dari atas. Pakai tombol panah untuk menggeser.`}
				onClick={taruh}
				onKeyDown={(e) => {
					const g = geser[e.key];
					if (!g) return;
					e.preventDefault();
					ubah([batas(nilai[0] + g[0]), batas(nilai[1] + g[1])]);
				}}
			>
				<img src={url} alt="" />
				<span
					style={{ left: `${nilai[0]}%`, top: `${nilai[1]}%` }}
					aria-hidden="true"
				/>
			</div>
			<p className="rs-text-meta text-[var(--rs-ink-muted)]">
				Ketuk bagian foto yang harus selalu terlihat. Hasil potongannya:
			</p>
			<div className="k-situs-potong">
				{(
					[
						["HP", "hp"],
						["Desktop", "desktop"],
					] as const
				).map(([label, bentuk]) => (
					<figure key={bentuk}>
						<img
							src={url}
							alt=""
							data-bentuk={bentuk}
							style={{ objectPosition: posisi(nilai) }}
						/>
						<figcaption className="rs-text-meta">{label}</figcaption>
					</figure>
				))}
			</div>
		</div>
	);
}

type SalahTur = { judul?: string; alt?: string };

const IsianTur = ({
	nilai,
	ubah,
	salah = {},
}: {
	nilai: FotoTur;
	ubah: (isi: Partial<FotoTur>) => void;
	salah?: SalahTur;
}) => (
	<>
		<TextField
			id="tur-judul"
			label="Judul"
			maxLength={60}
			value={nilai.judul}
			error={salah.judul}
			onChange={(e) => ubah({ judul: e.target.value })}
		/>
		<TextAreaField
			id="tur-alt"
			label="Deskripsi foto"
			rows={2}
			maxLength={200}
			value={nilai.alt}
			error={salah.alt}
			helper="Dibacakan untuk pengunjung yang memakai pembaca layar."
			onChange={(e) => ubah({ alt: e.target.value })}
		/>
		<TextAreaField
			id="tur-narasi"
			label="Cerita singkat (opsional)"
			rows={3}
			maxLength={240}
			value={nilai.narasi}
			onChange={(e) => ubah({ narasi: e.target.value })}
		/>
		<TitikFokus
			url={nilai.media.url ?? undefined}
			nilai={nilai.fokus}
			ubah={(fokus) => ubah({ fokus })}
		/>
	</>
);

/** Foto beserta letaknya dalam daftar. */
type FotoDisunting = FotoTur & { indeks: number };

function LembarTur({
	item,
	onOpenChange,
	onSimpan,
}: {
	item: FotoDisunting | null;
	onOpenChange: (buka: boolean) => void;
	onSimpan: (foto: FotoDisunting) => void;
}) {
	const [nilai, setNilai] = React.useState(item);
	const [salah, setSalah] = React.useState<SalahTur>({});
	React.useEffect(() => {
		if (item) setNilai(item);
		setSalah({});
	}, [item]);
	return (
		<Sheet
			open={Boolean(item)}
			onOpenChange={onOpenChange}
			side="right"
			title="Foto tur"
			footer={
				<>
					<Button variant="secondary" onClick={() => onOpenChange(false)}>
						Batal
					</Button>
					<Button variant="primary" type="submit" form="formulir-tur">
						Selesai
					</Button>
				</>
			}
		>
			{nilai && (
				<form
					id="formulir-tur"
					noValidate
					className="flex flex-col gap-4"
					onSubmit={(e) => {
						e.preventDefault();
						const temuan: SalahTur = {
							...(!nilai.judul.trim() && { judul: "Isi judul fotonya." }),
							...(!nilai.alt.trim() && { alt: "Isi deskripsi fotonya." }),
						};
						setSalah(temuan);
						if (Object.keys(temuan).length) return;
						onSimpan({
							...nilai,
							judul: nilai.judul.trim(),
							alt: nilai.alt.trim(),
							narasi: nilai.narasi.trim(),
						});
						onOpenChange(false);
					}}
				>
					<IsianTur
						nilai={nilai}
						salah={salah}
						ubah={(isi) => setNilai({ ...nilai, ...isi })}
					/>
				</form>
			)}
		</Sheet>
	);
}

export function TurFoto() {
	const query = useQuery({
		...trpc.cms.photoTour.queryOptions(),
		retry: false,
	});
	return <Muat query={query}>{(data) => <IsiTur data={data} />}</Muat>;
}

const MAKS_TUR = 20;

function IsiTur({ data }: { data: Cms["photoTour"] }) {
	const lebar = useLebar();
	const asal = React.useMemo(
		() => ({ udara: data.udara, dekat: data.dekat }),
		[data],
	);
	const s = useSuntingan(asal, kembali);
	const [bagian, setBagian] = React.useState<BagianTur>("udara");
	const [sunting, setSunting] = React.useState<FotoDisunting | null>(null);
	const [pilih, setPilih] = React.useState(false);
	const daftar = s.nilai[bagian];
	const ganti = (baru: FotoTur[]) => s.ubah({ ...s.nilai, [bagian]: baru });
	const kurangFoto = entri(TUR).find(
		([k, t]) => s.nilai[k].length < t.minimal,
	)?.[1];
	const belumLengkap = [...s.nilai.udara, ...s.nilai.dekat].some(
		(t) => !t.judul || !t.alt,
	);
	const isi = (x: readonly FotoTur[]) =>
		x.map((t) => ({ ...t, media: t.media.id }));
	const terbuka = Math.max(
		0,
		daftar.findIndex((t) => t.media.id === sunting?.media.id),
	);
	const aktif = lebar && daftar[terbuka];
	const sunting1 = (i: number, isi: Partial<FotoTur>) =>
		ganti(daftar.map((x, n) => (n === i ? { ...x, ...isi } : x)));
	return (
		<div className="k-situs-meja">
			<div className="k-daftar">
				<KendaliTerbit
					s={s}
					segar={[trpc.cms.photoTour, trpc.cms.media]}
					status={data.status}
					diubah={data.diubah}
					halangan={
						kurangFoto
							? `Foto ${kurangFoto.label.toLowerCase()} minimal ${kurangFoto.minimal}.`
							: belumLengkap && "Lengkapi judul dan deskripsi setiap foto."
					}
					susun={(n) => ({
						nama: "tur",
						isi: { udara: isi(n.udara), dekat: isi(n.dekat) },
					})}
				/>
				<div className="k-lapis k-lengket min-w-0 p-1.5">
					<Segmented
						ariaLabel="Bagian tur"
						value={bagian}
						onValueChange={(v) => {
							setBagian(v);
							setSunting(null);
						}}
						fullWidth
						options={entri(TUR).map(([value, t]) => ({
							value,
							label: `${t.label} (${s.nilai[value].length})`,
						}))}
					/>
				</div>
				<div className="k-situs-baris">
					<p className="rs-text-support min-w-0 flex-1">{TUR[bagian].ket}</p>
					{daftar.length < MAKS_TUR && (
						<Button
							size="sm"
							variant="secondary"
							leadingIcon={ikon(Plus)}
							onClick={() => setPilih(true)}
						>
							Tambah
						</Button>
					)}
				</div>
				{daftar.length > 0 && (
					<div className="k-situs-petaktur">
						<Urutkan
							key={bagian}
							items={daftar}
							kunci={(t) => t.media.id}
							nama={(t) => t.judul || "foto"}
							onUbah={ganti}
							label={`Foto ${TUR[bagian].label.toLowerCase()}`}
							className="k-situs-daftar"
						>
							{(t, i, pegangan) => (
								<>
									{pegangan}
									<button
										type="button"
										className="k-situs-buka"
										aria-current={aktif === t || undefined}
										onClick={() => setSunting({ ...t, indeks: i })}
									>
										<img
											src={t.media.url ?? undefined}
											alt=""
											style={{ objectPosition: posisi(t.fokus) }}
										/>
										<span className="min-w-0">
											<span className="rs-text-item block">
												{t.judul || "Beri judul"}
											</span>
											<span className="rs-text-meta k-situs-potongteks">
												{t.alt
													? t.narasi || "Tanpa cerita"
													: "Deskripsi belum diisi"}
											</span>
										</span>
									</button>
									<button
										type="button"
										className="k-situs-lepas"
										aria-label={`Lepas ${t.judul || "foto"} dari tur`}
										onClick={() => ganti(daftar.filter((_, n) => n !== i))}
									>
										<X size={16} weight="bold" />
									</button>
								</>
							)}
						</Urutkan>
					</div>
				)}
			</div>
			{aktif && (
				<section aria-label="Foto terpilih" className="k-situs-samping">
					<Card
						key={aktif.media.id}
						as="div"
						className="k-muncul flex flex-col gap-4"
					>
						<div>
							<h2 className="rs-text-section">{aktif.judul || "Foto baru"}</h2>
							<p className="rs-text-meta text-[var(--rs-ink-muted)]">
								{`${TUR[bagian].label}, urutan ${terbuka + 1} dari ${daftar.length}`}
							</p>
						</div>
						<IsianTur nilai={aktif} ubah={(isi) => sunting1(terbuka, isi)} />
					</Card>
				</section>
			)}
			<PilihMedia
				open={pilih}
				onOpenChange={setPilih}
				judul={`Tambah foto ${TUR[bagian].label.toLowerCase()}`}
				tanpa={daftar.map((t) => t.media.id)}
				maks={1}
				onPilih={([m]) => {
					if (!m) return;
					const baru: FotoTur = {
						media: m,
						alt: "",
						fokus: [50, 50],
						judul: "",
						narasi: "",
					};
					ganti([...daftar, baru]);
					setSunting({ ...baru, indeks: daftar.length });
				}}
			/>
			{!lebar && (
				<LembarTur
					item={sunting}
					onOpenChange={(b) => !b && setSunting(null)}
					onSimpan={({ indeks, ...t }) => sunting1(indeks, t)}
				/>
			)}
		</div>
	);
}

// ---------- Informasi ----------
const INFORMASI: Record<NamaInformasi, { label: string; tempat: string }> = {
	kehidupan: {
		label: "Kehidupan",
		tempat: "Tampil di halaman Asrama, bagian Kehidupan Asrama.",
	},
	organisasi: {
		label: "Organisasi",
		tempat: "Tampil di halaman Asrama, bagian Organisasi SR.",
	},
	peran: { label: "Peran SR", tempat: "Tampil di halaman Senior Resident." },
};

const MAKS_KARTU = 20;

export function Informasi() {
	const query = useQuery({
		...trpc.cms.information.queryOptions(),
		retry: false,
	});
	const [nama, setNama] = React.useState<NamaInformasi>("kehidupan");
	const pindah = (v: NamaInformasi) => {
		if (!perute.penjaga?.(() => setNama(v))) setNama(v);
	};
	return (
		<Muat query={query}>
			{(data) => (
				<div className="k-daftar">
					<div className="k-lapis k-lengket k-situs-sempit min-w-0 p-1.5">
						<Segmented
							ariaLabel="Bagian informasi"
							value={nama}
							onValueChange={pindah}
							fullWidth
							options={entri(INFORMASI).map(([value, t]) => ({
								value,
								label: t.label,
							}))}
						/>
					</div>
					<IsiInformasi key={nama} nama={nama} data={data[nama]} />
				</div>
			)}
		</Muat>
	);
}

let nomorKartu = 0;

/** Kartu tidak punya id di data; diberi nomor sementara supaya bisa digeser. */
const bernomor = (k: { judul: string; teks: string }) => ({
	...k,
	no: ++nomorKartu,
});
type Kartu = ReturnType<typeof bernomor>;

const PratinjauInformasi = ({
	intro,
	kartu,
}: {
	intro: string;
	kartu: readonly Kartu[];
}) => (
	<div className="k-situs-pratinjau">
		<p className="rs-text-body">{intro || "Teks pengantar belum diisi."}</p>
		<div className="k-situs-kartukartu">
			{kartu.map((k) => (
				<div key={k.no} className="k-situs-kartu">
					<p className="rs-text-item">{k.judul || "Tanpa judul"}</p>
					{k.teks && <p className="rs-text-support k-isi-teks">{k.teks}</p>}
				</div>
			))}
		</div>
	</div>
);

function IsiInformasi({
	nama,
	data,
}: {
	nama: NamaInformasi;
	data: DataInformasi;
}) {
	const asal = React.useMemo(
		() => ({ intro: data.intro, kartu: data.kartu.map(bernomor) }),
		[data],
	);
	const s = useSuntingan(asal, kembali);
	const lebar = useLebar();
	const [lihat, setLihat] = React.useState(false);
	const [buka, setBuka] = React.useState<number | null>(null);
	const { intro, kartu } = s.nilai;
	const ganti = (isi: Partial<typeof s.nilai>) =>
		s.ubah({ ...s.nilai, ...isi });
	const gantiKartu = (no: number, isi: Partial<Kartu>) =>
		ganti({ kartu: kartu.map((k) => (k.no === no ? { ...k, ...isi } : k)) });
	return (
		<div className="k-situs-meja">
			<div className="k-daftar">
				<KendaliTerbit
					s={s}
					segar={[trpc.cms.information]}
					status={data.status}
					diubah={data.diubah}
					halangan={
						!intro.trim()
							? "Isi teks pengantarnya."
							: kartu.some((k) => !k.judul.trim()) && "Ada kartu tanpa judul."
					}
					susun={(n) => ({
						nama,
						isi: {
							intro: n.intro,
							kartu: n.kartu.map(({ judul, teks }) => ({ judul, teks })),
						},
					})}
				/>
				<Card className="flex flex-col gap-4">
					<TextAreaField
						id="intro"
						label="Teks pengantar"
						rows={3}
						maxLength={1000}
						value={intro}
						helper={INFORMASI[nama].tempat}
						onChange={(e) => ganti({ intro: e.target.value })}
					/>
					{!lebar && (
						<Button variant="secondary" onClick={() => setLihat(true)}>
							Lihat pratinjau
						</Button>
					)}
				</Card>
				<div className="k-situs-baris">
					<h2 className="rs-text-label min-w-0 flex-1">
						{`Kartu (${kartu.length}/${MAKS_KARTU})`}
					</h2>
					{kartu.length < MAKS_KARTU && (
						<Button
							size="sm"
							variant="secondary"
							leadingIcon={ikon(Plus)}
							onClick={() => {
								const baru = bernomor({ judul: "", teks: "" });
								ganti({ kartu: [...kartu, baru] });
								setBuka(baru.no);
							}}
						>
							Tambah kartu
						</Button>
					)}
				</div>
				{kartu.length > 0 && (
					<Urutkan
						items={kartu}
						kunci={(k) => String(k.no)}
						nama={(k, i) => k.judul || `Kartu ${i + 1}`}
						onUbah={(baru) => ganti({ kartu: baru })}
						label="Kartu informasi"
						className="k-situs-lipat"
					>
						{(k, i, pegangan) => (
							<>
								<div className="k-situs-baris">
									{pegangan}
									<button
										type="button"
										className="k-situs-buka"
										aria-expanded={buka === k.no}
										onClick={() => setBuka(buka === k.no ? null : k.no)}
									>
										<span className="min-w-0 flex-1">
											<span className="rs-text-item block">
												{k.judul || "Beri judul"}
											</span>
											{buka !== k.no && (
												<span className="rs-text-meta k-situs-potongteks">
													{k.teks || "Hanya judul"}
												</span>
											)}
										</span>
										<CaretDown
											size={16}
											weight="bold"
											className="k-situs-panah"
											aria-hidden="true"
										/>
									</button>
								</div>
								{buka === k.no && (
									<div className="k-situs-dalam k-muncul">
										<TextField
											id={`kartu-judul-${i}`}
											label="Judul"
											maxLength={120}
											value={k.judul}
											onChange={(e) =>
												gantiKartu(k.no, { judul: e.target.value })
											}
										/>
										<TextAreaField
											id={`kartu-teks-${i}`}
											label="Isi (opsional)"
											rows={4}
											maxLength={2000}
											value={k.teks}
											helper={
												k.teks
													? undefined
													: "Selama kosong, hanya judulnya yang tampil."
											}
											onChange={(e) =>
												gantiKartu(k.no, { teks: e.target.value })
											}
										/>
										<div>
											<Button
												size="sm"
												variant="danger"
												leadingIcon={ikon(Trash)}
												onClick={() =>
													ganti({ kartu: kartu.filter((x) => x.no !== k.no) })
												}
											>
												Hapus kartu
											</Button>
										</div>
									</div>
								)}
							</>
						)}
					</Urutkan>
				)}
			</div>
			{lebar && (
				<section aria-label="Pratinjau" className="k-situs-samping">
					<Card as="div" className="flex flex-col gap-4">
						<div>
							<h2 className="rs-text-section">Pratinjau</h2>
							<p className="rs-text-meta text-[var(--rs-ink-muted)]">
								Berubah langsung selama kamu mengetik.
							</p>
						</div>
						<PratinjauInformasi intro={intro} kartu={kartu} />
					</Card>
				</section>
			)}
			<Sheet
				open={lihat}
				onOpenChange={setLihat}
				side="right"
				title="Pratinjau"
				description={INFORMASI[nama].tempat}
			>
				<PratinjauInformasi intro={intro} kartu={kartu} />
			</Sheet>
		</div>
	);
}

// ---------- Gedung ----------
function LembarGedung({
	item,
	daftar,
	tunggu,
	onOpenChange,
	onSimpan,
}: {
	item: Gedung | null;
	daftar: readonly Gedung[];
	tunggu: boolean;
	onOpenChange: (buka: boolean) => void;
	onSimpan: (gedung: Gedung) => void;
}) {
	const [nilai, setNilai] = React.useState(item);
	const [salah, setSalah] = React.useState<string | null>(null);
	React.useEffect(() => {
		if (item) setNilai(item);
		setSalah(null);
	}, [item]);
	return (
		<Sheet
			open={Boolean(item)}
			onOpenChange={onOpenChange}
			side="compact"
			title={nilai ? `Gedung ${nilai.kode}` : ""}
			description={
				nilai
					? `Asrama ${nilai.kelompok}. Kode dan kelompok berasal dari data organisasi.`
					: undefined
			}
			footer={
				<>
					<Button variant="secondary" onClick={() => onOpenChange(false)}>
						Batal
					</Button>
					<Button
						variant="primary"
						type="submit"
						form="formulir-gedung"
						loading={tunggu}
						loadingLabel="Menyimpan…"
					>
						Simpan
					</Button>
				</>
			}
		>
			{nilai && (
				<form
					id="formulir-gedung"
					noValidate
					className="flex flex-col gap-4"
					onSubmit={(e) => {
						e.preventDefault();
						const kampus = nilai.kampus.trim();
						if (
							kampus &&
							daftar.some((g) => g.kode !== nilai.kode && g.kampus === kampus)
						)
							return setSalah("Kode kampus ini sudah dipakai gedung lain.");
						onSimpan({ ...nilai, resmi: nilai.resmi.trim(), kampus });
					}}
				>
					<TextField
						id="gedung-resmi"
						label="Nama resmi (opsional)"
						placeholder="Contoh: Dana"
						maxLength={120}
						value={nilai.resmi}
						onChange={(e) => setNilai({ ...nilai, resmi: e.target.value })}
					/>
					<TextField
						id="gedung-kampus"
						label="Kode kampus (opsional)"
						placeholder="Contoh: B01"
						maxLength={32}
						autoCapitalize="characters"
						value={nilai.kampus}
						error={salah ?? undefined}
						onChange={(e) => {
							setNilai({ ...nilai, kampus: e.target.value.toUpperCase() });
							setSalah(null);
						}}
					/>
				</form>
			)}
		</Sheet>
	);
}

export function DaftarGedung() {
	const query = useQuery({
		...trpc.cms.buildings.queryOptions(),
		retry: false,
	});
	const sr = useQuery({
		...trpc.cms.seniorResidents.queryOptions(),
		retry: false,
	});
	const simpan = useAksi(trpc.cms.saveBuildings, [trpc.cms.buildings]);
	const [sunting, setSunting] = React.useState<Gedung | null>(null);
	return (
		<Muat query={query}>
			{(semua) => (
				<div className="k-daftar">
					<div className="k-kisi">
						{["Putra", "Putri"].map((kelompok) => {
							const milik = semua.filter((g) => g.kelompok === kelompok);
							// Semua gedung disimpan dalam satu daftar; hanya urutan kelompok ini yang berubah.
							const susun = async (baru: Gedung[]) =>
								Boolean(
									await simpan.jalan({
										gedung: [
											...semua.filter((g) => g.kelompok !== kelompok),
											...baru,
										],
									}),
								);
							return (
								<Bagian
									key={kelompok}
									judul={`Asrama ${kelompok} (${milik.length})`}
								>
									<Card padding="none" className="k-situs-wadah">
										<Urutkan
											items={milik}
											kunci={(g) => g.kode}
											nama={(g) => `Gedung ${g.kode}`}
											onUbah={susun}
											label={`Urutan gedung ${kelompok}`}
											className="k-situs-daftar"
										>
											{(g, _i, pegangan) => {
												const penghuni = (sr.data?.daftar ?? []).filter(
													(a) => a.gedung === g.kode,
												);
												return (
													<>
														{pegangan}
														<button
															type="button"
															className="k-situs-buka"
															onClick={() => setSunting(g)}
														>
															<span className="k-situs-kode rs-tabular">
																{g.kode}
															</span>
															<span className="min-w-0 flex-1">
																<span className="rs-text-item block">
																	{g.resmi || `Gedung ${g.kode}`}
																</span>
																<span className="rs-text-meta">
																	{g.kampus
																		? `Kode kampus ${g.kampus}`
																		: "Kode kampus belum diisi"}
																</span>
															</span>
															{penghuni.length > 0 && (
																<span className="k-situs-tumpuk">
																	{penghuni.slice(0, 3).map((a) => (
																		<Avatar
																			key={a.id}
																			name={a.nama}
																			size="sm"
																		/>
																	))}
																	<span className="rs-text-meta rs-tabular">
																		{`${penghuni.length} SR`}
																	</span>
																</span>
															)}
														</button>
													</>
												);
											}}
										</Urutkan>
									</Card>
								</Bagian>
							);
						})}
					</div>
					<LembarGedung
						item={sunting}
						daftar={semua}
						tunggu={simpan.tunggu}
						onOpenChange={(b) => !b && setSunting(null)}
						onSimpan={async (g) => {
							if (
								await simpan.jalan(
									{ gedung: semua.map((x) => (x.kode === g.kode ? g : x)) },
									"Data gedung disimpan.",
								)
							)
								setSunting(null);
						}}
					/>
				</div>
			)}
		</Muat>
	);
}

// ---------- Senior Resident ----------

function peranSr({ departemen, jabatan }: Pick<Sr, "departemen" | "jabatan">) {
	const nama =
		officialPositions.find((p) => p.code === jabatan)?.name ?? "Anggota";
	return departemen === "INTI"
		? nama
		: `${nama} ${officialDepartments.find((d) => d.code === departemen)?.name ?? ""}`.trim();
}

export function DaftarSr() {
	const query = useQuery({
		...trpc.cms.seniorResidents.queryOptions(),
		retry: false,
	});
	const [kata, setKata] = React.useState("");
	const [gedung, setGedung] = React.useState("");
	return (
		<Muat query={query}>
			{({ periode, daftar: semua }) => {
				const cocok = semua.filter(
					(a) =>
						(!gedung || a.gedung === gedung) &&
						`${a.nama} ${peranSr(a)}`
							.toLowerCase()
							.includes(kata.trim().toLowerCase()),
				);
				const urutKode = (daftar: readonly Sr[]) =>
					[...new Set(daftar.map((a) => a.gedung ?? ""))].sort((a, b) =>
						a.localeCompare(b, "id", { numeric: true }),
					);
				const reset = () => {
					setKata("");
					setGedung("");
				};
				return (
					<div className="k-daftar">
						<div className="k-situs-bilah">
							<SearchFilterBar
								ariaLabel="Cari Senior Resident"
								placeholder="Cari nama atau peran"
								value={kata}
								onValueChange={setKata}
								filter={{
									activeCount: gedung ? 1 : 0,
									onReset: () => setGedung(""),
									content: (
										<SelectField
											id="sr-gedung"
											label="Gedung"
											value={gedung}
											onChange={(e) => setGedung(e.target.value)}
											options={[
												{ value: "", label: "Semua gedung" },
												...urutKode(semua)
													.filter(Boolean)
													.map((k) => ({
														value: k,
														label: namaGedung(k) ?? k,
													})),
											]}
										/>
									),
								}}
							/>
							<p className="rs-text-meta text-[var(--rs-ink-muted)]">
								{`${periode ?? "Tidak ada periode aktif"}. Hanya dibaca, diambil dari akun SR aktif.`}
							</p>
						</div>
						{cocok.length === 0 ? (
							<EmptyState
								art="/assets/tile-jabatan.svg"
								{...(semua.length
									? {
											title: "Hmm, nggak ketemu",
											description: "Coba kata lain atau hapus pencarian.",
											action: (
												<Button variant="secondary" onClick={reset}>
													Hapus pencarian
												</Button>
											),
										}
									: {
											title: "Belum ada SR aktif",
											description:
												"Daftar terisi sendiri dari akun SR yang masa jabatannya berjalan.",
										})}
							/>
						) : (
							<div className="k-situs-kolom">
								{urutKode(cocok).map((kode) => {
									const anggota = cocok.filter(
										(a) => (a.gedung ?? "") === kode,
									);
									return (
										<Card
											key={kode}
											as="section"
											aria-label={namaGedung(kode) ?? "Tanpa gedung"}
										>
											<div className="k-situs-baris">
												<h2 className="rs-text-item min-w-0 flex-1">
													{namaGedung(kode) ?? "Tanpa gedung"}
												</h2>
												<span className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
													{`${anggota.length} SR`}
												</span>
											</div>
											<ul>
												{anggota.map((a) => (
													<li key={a.id}>
														<Avatar name={a.nama} />
														<div className="min-w-0">
															<p className="rs-text-item">{a.nama}</p>
															<p className="rs-text-meta text-[var(--rs-ink-muted)]">
																{peranSr(a)}
															</p>
														</div>
													</li>
												))}
											</ul>
										</Card>
									);
								})}
							</div>
						)}
					</div>
				);
			}}
		</Muat>
	);
}
