"use client";

import type { Icon } from "@phosphor-icons/react";
import { Plus, Warning, X } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { DateField, TimeField } from "@resora/ui/components/date-time-field";
import { Dialog } from "@resora/ui/components/dialog";
import { TextAreaField, TextField } from "@resora/ui/components/field";
import { ModuleHeader } from "@resora/ui/components/module-header";
import { Segmented } from "@resora/ui/components/segmented";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import * as React from "react";
import { createPortal } from "react-dom";
import { useLebar } from "@/components/pola/dua-panel";
import {
	IsiCadangan,
	PilihanPil,
	Sorotan,
	useAksi,
} from "@/components/pola/lapor";
import { Urutkan } from "@/components/pola/urutkan";
import { RouteGuard } from "@/components/route-guard";
import type { Media } from "@/features/cms/bagian";
import {
	alamatKonten,
	type IsiKonten,
	JENIS,
	type JenisKonten,
	type Konten,
	kurang,
	Pratinjau,
	STATUS,
	useJagaKeluar,
} from "@/features/cms/bagian";
import { PilihMedia, SusunFoto } from "@/features/cms/media";
import { entri } from "@/lib/entri";
import { perute } from "@/lib/navigasi";
import { trpc } from "@/utils/trpc";

const DASAR = "/cms";

const ikon = (Ikon: Icon) => <Ikon size={18} weight="bold" />;

const MAKS_FOTO = 10;

const MAKS_VIDEO = 3;

const KOSONG: IsiKonten = {
	jenis: "BERITA",
	judul: "",
	ringkasan: "",
	isi: "",
	foto: [],
	video: [],
	mulai: null,
};

const PILIHAN_JENIS = entri(JENIS)
	.filter(([v]) => v !== "KEGIATAN")
	.map(([value, j]) => ({ value, label: j.label }));

const kodeYoutube = (teks: string) =>
	teks
		.trim()
		.match(
			/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})(?![\w-])/,
		)?.[1] ?? null;

const potongWaktu = (waktu: string | null) =>
	waktu ? new Date(new Date(waktu).getTime() + 7 * 3600000).toISOString() : "";

function Penyunting({ lama, jenis }: { lama?: Konten; jenis: JenisKonten }) {
	const lebar = useLebar();
	const awal = React.useMemo(
		(): IsiKonten =>
			lama
				? {
						jenis: lama.jenis,
						judul: lama.judul,
						ringkasan: lama.ringkasan,
						isi: lama.isi,
						foto: lama.foto,
						video: lama.video,
						mulai: lama.mulai,
					}
				: { ...KOSONG, jenis },
		[],
	);
	const [k, setK] = React.useState(awal);
	const [lihat, setLihat] = React.useState<"ISIAN" | "HASIL">("ISIAN");
	const [pilih, setPilih] = React.useState<Media["jenis"] | null>(null);
	const [tanya, setTanya] = React.useState(false);
	const [salah, setSalah] = React.useState(false);
	const [tautan, setTautan] = React.useState("");
	const [salahTautan, setSalahTautan] = React.useState<string>();
	const simpan = useAksi(trpc.cms.saveContent, [
		trpc.cms.contents,
		trpc.cms.media,
	]);
	const kegiatan = k.jenis === "KEGIATAN";
	const kotor = JSON.stringify(k) !== JSON.stringify(awal);
	const dasar = alamatKonten(k);
	const tujuan = lama ? `${dasar}/${lama.id}` : dasar;
	const kembali = () => perute.kembaliKe(tujuan);
	const jaga = useJagaKeluar(kotor, kembali);
	const terbit = lama?.status === "TERBIT";
	const ubah = (isi: Partial<IsiKonten>) => setK((x) => ({ ...x, ...isi }));
	const teks =
		(nama: "judul" | "ringkasan" | "isi") =>
		(e: { target: { value: string } }) =>
			ubah({ [nama]: e.target.value });
	const belum = kurang(k);
	const wajib = <P,>(nama: (typeof belum)[number], pesan: P) =>
		salah && belum.includes(nama) ? pesan : undefined;
	const [hari, jam] = [
		potongWaktu(k.mulai).slice(0, 10),
		potongWaktu(k.mulai).slice(11, 16) || "08:00",
	];
	const waktu = (tanggal: string, pukul: string) =>
		ubah({
			mulai: tanggal
				? new Date(`${tanggal}T${pukul || "08:00"}:00+07:00`).toISOString()
				: null,
		});
	async function kirim(tampil: boolean) {
		const hasil = await simpan.jalan(
			{
				id: lama?.id,
				...k,
				judul: k.judul.trim(),
				foto: k.foto.map((f) => ({ alt: f.alt, media: f.media.id })),
				video: k.video.map((v) => ({ ...v, media: v.media?.id ?? null })),
				terbit: tampil,
			},
			!tampil
				? lama
					? "Perubahan disimpan."
					: "Draf disimpan."
				: terbit
					? "Perubahannya sudah tayang di website!"
					: "Kontennya tayang di website!",
		);
		setTanya(false);
		if (!hasil) return;
		jaga.lepas();
		if (lama) kembali();
		else perute.gantiHalaman(`${dasar}/${hasil.id}`);
	}
	/** Menjalankan `lanjut` bila isian lengkap; kalau belum, menunjukkan yang kurang. */
	function periksa(lanjut: () => void) {
		if (!belum.length) return lanjut();
		setSalah(true);
		setLihat("ISIAN");
		window.scrollTo({ top: 0, behavior: "smooth" });
	}
	const ubahVideo = (i: number, isi: Partial<IsiKonten["video"][number]>) =>
		ubah({ video: k.video.map((v, n) => (n === i ? { ...v, ...isi } : v)) });
	function tambahVideo() {
		const kode = kodeYoutube(tautan);
		if (!kode || k.video.some((v) => v.kode === kode))
			return setSalahTautan(
				kode
					? "Video ini sudah ditambahkan."
					: "Tautan YouTube tidak dikenali.",
			);
		ubah({ video: [...k.video, { kode, media: null, judul: "", ket: "" }] });
		setTautan("");
		setSalahTautan(undefined);
	}
	const ukuran = lebar ? "sm" : "md";
	const aksi = (
		<>
			{!terbit && (
				<Button
					variant="secondary"
					size={ukuran}
					disabled={!kotor}
					loading={simpan.tunggu && !tanya}
					onClick={() => periksa(() => kirim(false))}
				>
					Simpan draf
				</Button>
			)}
			<Button
				variant="primary"
				size={ukuran}
				disabled={terbit && !kotor}
				onClick={() => periksa(() => setTanya(true))}
			>
				{terbit ? "Perbarui" : "Terbitkan"}
			</Button>
		</>
	);

	const isian = (
		<Card as="div" className="flex flex-col gap-5">
			{salah && belum.length > 0 && (
				<div id="cms-kurang" role="alert">
					<Sorotan Ikon={Warning} judul="Lengkapi dulu">
						{`Yang belum diisi: ${belum.join(", ").toLowerCase()}.`}
					</Sorotan>
				</div>
			)}
			{!kegiatan && (
				<PilihanPil
					label="Jenis"
					nama="cms-jenis"
					nilai={k.jenis}
					ubah={(baru) => ubah({ jenis: baru })}
					pilihan={PILIHAN_JENIS}
				/>
			)}
			<TextField
				id="cms-judul"
				label="Judul"
				maxLength={200}
				value={k.judul}
				onChange={teks("judul")}
				error={wajib("Judul", "Judul minimal 3 karakter.")}
			/>
			{kegiatan && (
				<div className="k-dua-isian">
					<DateField
						label="Tanggal"
						value={hari}
						onValueChange={(v) => waktu(v, jam)}
						error={wajib("Tanggal", "Pilih tanggalnya.")}
					/>
					<TimeField
						label="Mulai pukul"
						value={jam}
						disabled={!hari}
						onValueChange={(v) => waktu(hari, v)}
					/>
				</div>
			)}
			<TextAreaField
				id="cms-ringkasan"
				label="Ringkasan (opsional)"
				rows={2}
				maxLength={400}
				value={k.ringkasan}
				onChange={teks("ringkasan")}
				helper="Satu atau dua kalimat yang tampil di daftar."
			/>
			<TextAreaField
				id="cms-teks"
				label={kegiatan ? "Deskripsi" : "Isi"}
				rows={lebar ? 12 : 8}
				maxLength={50000}
				value={k.isi}
				onChange={teks("isi")}
				helper="Pisahkan paragraf dengan satu baris kosong."
				error={wajib("Isi", kegiatan ? "Isi deskripsinya." : "Isi kontennya.")}
			/>
			<div className="grid gap-2">
				<div className="k-situs-baris">
					<h2 className="rs-text-label min-w-0 flex-1">
						{`Foto (${k.foto.length}/${MAKS_FOTO})`}
					</h2>
					<Button
						size="sm"
						variant="secondary"
						leadingIcon={ikon(Plus)}
						onClick={() => setPilih("FOTO")}
					>
						{k.foto.length ? "Atur" : "Tambah"}
					</Button>
				</div>
				{k.foto.length ? (
					<SusunFoto foto={k.foto} ubah={(foto) => ubah({ foto })} />
				) : (
					<p className="rs-text-meta text-[var(--rs-ink-muted)]">
						Foto pertama menjadi sampul.
					</p>
				)}
				{wajib(
					"Deskripsi sampul",
					<p role="alert" className="rs-text-meta text-[var(--rs-danger-ink)]">
						Ketuk foto sampul untuk mengisi deskripsinya.
					</p>,
				)}
			</div>
			{kegiatan && (
				<div className="grid gap-3">
					<div className="k-situs-baris">
						<h2 className="rs-text-label min-w-0 flex-1">
							{`Video (${k.video.length}/${MAKS_VIDEO})`}
						</h2>
						{k.video.length < MAKS_VIDEO && (
							<Button
								size="sm"
								variant="secondary"
								leadingIcon={ikon(Plus)}
								onClick={() => setPilih("VIDEO")}
							>
								Dari galeri
							</Button>
						)}
					</div>
					{k.video.length > 0 && (
						<Urutkan
							items={k.video}
							kunci={(v) => v.kode ?? v.media?.id ?? ""}
							nama={(_, i) => `Video ${i + 1}`}
							onUbah={(video) => ubah({ video })}
							label="Video kegiatan"
							className="k-situs-lipat"
						>
							{(v, i, pegangan) => (
								<div className="k-situs-kartu">
									<div className="k-situs-baris">
										{pegangan}
										<p className="rs-text-support k-tautan-kiri min-w-0 flex-1">
											{v.kode ? `YouTube: ${v.kode}` : v.media?.nama}
										</p>
										<button
											type="button"
											className="k-situs-lepas"
											aria-label={`Lepas video ${i + 1}`}
											onClick={() =>
												ubah({ video: k.video.filter((_, n) => n !== i) })
											}
										>
											<X size={16} weight="bold" />
										</button>
									</div>
									<div className="k-dua-isian">
										<TextField
											id={`video-judul-${i}`}
											label="Judul (opsional)"
											maxLength={120}
											value={v.judul}
											onChange={(e) => ubahVideo(i, { judul: e.target.value })}
										/>
										<TextField
											id={`video-ket-${i}`}
											label="Keterangan (opsional)"
											maxLength={200}
											value={v.ket}
											onChange={(e) => ubahVideo(i, { ket: e.target.value })}
										/>
									</div>
								</div>
							)}
						</Urutkan>
					)}
					{k.video.length < MAKS_VIDEO && (
						<div className="k-situs-tautan">
							<TextField
								id="cms-video"
								label="Tautan YouTube (opsional)"
								inputMode="url"
								autoComplete="off"
								placeholder="Tempel tautannya"
								value={tautan}
								error={salahTautan}
								onChange={(e) => {
									setTautan(e.target.value);
									setSalahTautan(undefined);
								}}
								onKeyDown={(e) => {
									if (e.key === "Enter") {
										e.preventDefault();
										tambahVideo();
									}
								}}
							/>
							<Button
								variant="secondary"
								disabled={!tautan.trim()}
								onClick={tambahVideo}
							>
								Tambah
							</Button>
						</div>
					)}
				</div>
			)}
		</Card>
	);
	const pratinjau = (
		<section aria-label="Pratinjau" className="k-situs-tempel">
			<Card as="div">
				<Pratinjau
					k={{ ...k, terbitPada: lama?.terbitPada ?? new Date().toISOString() }}
				/>
			</Card>
		</section>
	);

	return (
		<div className="flex flex-col gap-4" data-testid="cms-penyunting">
			<ModuleHeader
				title={
					lama
						? kegiatan
							? "Ubah kegiatan"
							: "Ubah artikel"
						: kegiatan
							? "Kegiatan baru"
							: "Artikel baru"
				}
				meta={`${STATUS[lama?.status ?? "DRAF"].label}${kotor ? ", ada perubahan belum disimpan" : ""}`}
				onBack={kembali}
				context={lebar && <div className="flex gap-2">{aksi}</div>}
			/>
			{lebar ? (
				<div className="k-kisi">
					{isian}
					{pratinjau}
				</div>
			) : (
				<>
					<div className="min-w-0">
						<Segmented
							ariaLabel="Tampilan"
							value={lihat}
							onValueChange={setLihat}
							fullWidth
							options={[
								{ value: "ISIAN", label: "Tulis" },
								{ value: "HASIL", label: "Pratinjau" },
							]}
						/>
					</div>
					{lihat === "ISIAN" ? isian : pratinjau}
					<div className="k-situs-ruang" aria-hidden="true" />
					{createPortal(
						// biome-ignore lint/a11y/useSemanticElements: elemen bawaan membawa gaya dan perilaku lain; tampilan harus sama dengan desain
						<div
							className="k-bilah-aksi k-lapis"
							role="group"
							aria-label="Aksi"
						>
							{aksi}
						</div>,
						document.body,
					)}
				</>
			)}
			<PilihMedia
				open={pilih === "FOTO"}
				onOpenChange={(b) => !b && setPilih(null)}
				judul="Pilih foto"
				maks={MAKS_FOTO}
				terpilih={k.foto.map((f) => f.media.id)}
				onPilih={(media) =>
					ubah({
						foto: media.map(
							(m) =>
								k.foto.find((f) => f.media.id === m.id) ?? {
									media: m,
									alt: "",
								},
						),
					})
				}
			/>
			<PilihMedia
				open={pilih === "VIDEO"}
				onOpenChange={(b) => !b && setPilih(null)}
				jenis="VIDEO"
				judul="Pilih video"
				maks={1}
				tanpa={k.video.map((v) => v.media?.id)}
				onPilih={([m]) =>
					m &&
					ubah({
						video: [...k.video, { kode: null, media: m, judul: "", ket: "" }],
					})
				}
			/>
			<Dialog
				open={tanya}
				onOpenChange={setTanya}
				title={terbit ? "Perbarui di website?" : "Terbitkan ke website?"}
				description={
					terbit
						? "Perubahannya langsung terlihat oleh pengunjung."
						: "Konten ini langsung terlihat oleh siapa saja."
				}
				confirmLabel={terbit ? "Perbarui" : "Terbitkan"}
				confirmLoading={simpan.tunggu}
				onConfirm={() => kirim(true)}
			/>
			{jaga.dialog}
		</div>
	);
}

/** Alamat untuk menulis dari nol, beserta jenis awalnya. */
const KONTEN_BARU: Record<string, JenisKonten | undefined> = {
	baru: "BERITA",
	"kegiatan-baru": "KEGIATAN",
};

function UbahKonten() {
	const { id } = useParams<{ id: string }>();
	const baru = KONTEN_BARU[id];
	const query = useQuery({
		...trpc.cms.contents.queryOptions(),
		retry: false,
		enabled: !baru,
	});
	const lama = query.data?.find((k) => k.id === id);
	return baru || lama ? (
		<Penyunting key={id} lama={lama} jenis={baru ?? KOSONG.jenis} />
	) : (
		<IsiCadangan
			query={query}
			art="/assets/tile-dokumen.svg"
			tutup={() => perute.gantiHalaman(DASAR)}
			judul="Website asrama"
		/>
	);
}

export function HalamanUbahKonten() {
	return (
		<RouteGuard
			title="Website asrama"
			trail={[{ label: "Penyunting" }]}
			hideBottomNav
		>
			<UbahKonten />
		</RouteGuard>
	);
}
