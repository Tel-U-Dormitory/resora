"use client";

import type { Icon } from "@phosphor-icons/react";
import { Check, Play, Trash, UploadSimple, X } from "@phosphor-icons/react";
import { Button, type ButtonProps } from "@resora/ui/components/button";
import { Dialog } from "@resora/ui/components/dialog";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import { Segmented } from "@resora/ui/components/segmented";
import { Sheet } from "@resora/ui/components/sheet";
import { Skeleton } from "@resora/ui/components/skeleton";
import { useKembali } from "@resora/ui/hooks/use-kembali";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { type Foto, LembarCatatan, useAksi } from "@/components/pola/lapor";
import { Urutkan } from "@/components/pola/urutkan";
import { type Konten, type Media, tanggalSitus } from "@/features/cms/bagian";
import { adminErrorMessage } from "@/lib/admin-errors";
import { entri } from "@/lib/entri";
import { notify } from "@/lib/notify";
import type { Masukan } from "@/lib/tipe-api";
import { putWithProgress } from "@/lib/unggah";
import { trpc } from "@/utils/trpc";

const SEGAR = [trpc.cms.media, trpc.cms.contents, trpc.cms.photoTour];

const ikon = (Ikon: Icon) => <Ikon size={18} weight="bold" />;

const MAKS_HAPUS = 50;

type JenisMedia = Media["jenis"];

const JENIS_MEDIA: Record<
	JenisMedia,
	{
		label: string;
		kata: string;
		terima: string;
		aturan: string;
		batas: number;
	}
> = {
	FOTO: {
		label: "Foto",
		kata: "foto",
		terima: "image/jpeg,image/png,image/webp",
		aturan: "JPG, PNG, atau WebP, maksimal 10 MB.",
		batas: 10,
	},
	VIDEO: {
		label: "Video",
		kata: "video",
		terima: "video/mp4",
		aturan: "MP4, maksimal 100 MB dan 5 menit.",
		batas: 100,
	},
};

/** Berkas yang tidak memenuhi aturan; dilewati tanpa menggagalkan yang lain. */
class BerkasDitolak extends Error {}

/** Satu gambar dari awal video, dipakai sebagai sampulnya di galeri. */
function cuplikan(berkas: File) {
	return new Promise<Foto>((selesai, tolak) => {
		const video = document.createElement("video");
		const alamatBerkas = URL.createObjectURL(berkas);
		const jam = setTimeout(() => tolak(new BerkasDitolak()), 8000);
		video.muted = true;
		video.preload = "auto";
		video.onerror = () => tolak(new BerkasDitolak());
		video.onloadeddata = () => {
			if (video.duration > 300) return tolak(new BerkasDitolak());
			const kanvas = document.createElement("canvas");
			const skala = Math.min(1, 640 / video.videoWidth);
			kanvas.width = video.videoWidth * skala;
			kanvas.height = video.videoHeight * skala;
			kanvas
				.getContext("2d")
				?.drawImage(video, 0, 0, kanvas.width, kanvas.height);
			clearTimeout(jam);
			URL.revokeObjectURL(alamatBerkas);
			selesai({
				url: kanvas.toDataURL("image/jpeg", 0.65),
				rasio: kanvas.width / kanvas.height,
			});
		};
		video.src = alamatBerkas;
	});
}

/** Tombol unggah; `onSelesai` menerima media yang baru masuk galeri. */
function TombolUnggah({
	jenis,
	onSelesai,
	...tombol
}: {
	jenis: JenisMedia;
	onSelesai?: (media: Media[]) => void;
} & Pick<ButtonProps, "block" | "size" | "variant">) {
	const masukan = React.useRef<HTMLInputElement>(null);
	const queryClient = useQueryClient();
	const siapkan = useMutation(trpc.cms.createUpload.mutationOptions());
	const selesaikan = useMutation(trpc.cms.completeUpload.mutationOptions());
	const [mengunggah, setMengunggah] = React.useState(false);
	const { kata, terima, aturan, batas } = JENIS_MEDIA[jenis];
	/** Berkas dikirim langsung ke penyimpanan; server lalu memeriksa dan mendaftarkannya. */
	async function unggah(b: File) {
		if (b.size > batas * 1024 * 1024 || !terima.split(",").includes(b.type))
			throw new BerkasDitolak();
		const sampul = jenis === "VIDEO" ? await cuplikan(b) : null;
		const { id, upload } = await siapkan.mutateAsync({
			tipe: b.type as Masukan["cms"]["createUpload"]["tipe"],
		});
		await putWithProgress(upload, b);
		return selesaikan.mutateAsync({
			id,
			...(sampul && { nama: b.name, cuplikan: sampul.url }),
		});
	}
	async function pilih(e: React.ChangeEvent<HTMLInputElement>) {
		const berkas = [...(e.target.files ?? [])];
		e.target.value = "";
		if (!berkas.length) return;
		setMengunggah(true);
		const hasil = await Promise.allSettled(berkas.map(unggah));
		await Promise.all(
			SEGAR.map((q) =>
				queryClient.invalidateQueries({ queryKey: q.queryKey() }),
			),
		);
		setMengunggah(false);
		const media = hasil.flatMap((x) =>
			x.status === "fulfilled" ? [x.value] : [],
		);
		const gagal = hasil.flatMap((x) =>
			x.status === "rejected" ? [x.reason as unknown] : [],
		);
		const ditolak = gagal.filter((x) => x instanceof BerkasDitolak).length;
		const galat = gagal.find((x) => !(x instanceof BerkasDitolak));
		if (ditolak) notify.error(`${ditolak} berkas dilewati. ${aturan}`);
		if (galat) notify.error(adminErrorMessage(galat));
		if (!media.length) return;
		notify.success(`${media.length} ${kata} ditambahkan ke galeri.`);
		onSelesai?.(media);
	}
	return (
		<>
			<input
				ref={masukan}
				type="file"
				accept={terima}
				multiple
				hidden
				aria-label={`Unggah ${kata} ke galeri`}
				onChange={pilih}
			/>
			<Button
				variant="secondary"
				leadingIcon={ikon(UploadSimple)}
				loading={mengunggah}
				loadingLabel="Mengunggah…"
				{...tombol}
				onClick={() => masukan.current?.click()}
			>
				{`Unggah ${kata}`}
			</Button>
		</>
	);
}

function Petak({
	m,
	dipilih,
	...tombol
}: {
	m: Media;
	dipilih?: boolean;
} & Omit<React.ComponentProps<"button">, "type" | "children">) {
	return (
		<button type="button" aria-pressed={dipilih} {...tombol}>
			{m.url && <img src={m.url} alt="" loading="lazy" />}
			{m.jenis === "VIDEO" && (
				<span className="k-situs-putar">
					<Play size={18} weight="fill" />
				</span>
			)}
			{dipilih && (
				<span className="k-situs-centang">
					<Check size={14} weight="bold" />
				</span>
			)}
		</button>
	);
}

const namaMedia = (m: Media, i: number) =>
	m.nama ?? `${JENIS_MEDIA[m.jenis].label} ${i + 1}, ${tanggalSitus(m.waktu)}`;

/** Memilih dari galeri. `terpilih` berisi id; `tanpa` tidak ditawarkan. Dengan maks 1, satu ketukan sudah selesai. */
export function PilihMedia({
	open,
	onOpenChange,
	jenis = "FOTO",
	judul,
	terpilih = [],
	tanpa = [],
	maks,
	onPilih,
}: {
	open: boolean;
	onOpenChange: (buka: boolean) => void;
	jenis?: JenisMedia;
	judul: string;
	terpilih?: readonly string[];
	tanpa?: readonly (string | undefined)[];
	maks: number;
	onPilih: (media: Media[]) => void;
}) {
	const query = useQuery({
		...trpc.cms.media.queryOptions(),
		retry: false,
		enabled: open,
	});
	const [ids, setIds] = React.useState<readonly string[]>(terpilih);
	const { kata } = JENIS_MEDIA[jenis];
	React.useEffect(() => {
		if (open) setIds(terpilih);
	}, [open]);
	const semua = (query.data ?? []).filter(
		(m) => m.jenis === jenis && !tanpa.includes(m.id),
	);
	const selesai = (
		pilih: readonly string[],
		tambahan: readonly Media[] = [],
	) => {
		onPilih(
			pilih.flatMap(
				(id) => [...tambahan, ...semua].find((m) => m.id === id) ?? [],
			),
		);
		onOpenChange(false);
	};
	const ketuk = (id: string) =>
		maks === 1
			? selesai([id])
			: setIds((x) =>
					x.includes(id) ? x.filter((y) => y !== id) : [...x, id],
				);
	return (
		<Sheet
			open={open}
			onOpenChange={onOpenChange}
			side="right"
			tanpaJaga
			title={judul}
			description={
				maks > 1
					? `${ids.length} dari maksimal ${maks} ${kata} dipilih.`
					: `Ketuk satu ${kata} dari galeri.`
			}
			footer={
				maks > 1 && (
					<>
						<Button variant="secondary" onClick={() => onOpenChange(false)}>
							Batal
						</Button>
						<Button variant="primary" onClick={() => selesai(ids)}>
							{`Pakai ${kata}`}
						</Button>
					</>
				)
			}
		>
			<div className="flex flex-col gap-4">
				<TombolUnggah
					jenis={jenis}
					block
					onSelesai={(baru) =>
						maks === 1
							? selesai(
									baru.slice(0, 1).map((m) => m.id),
									baru,
								)
							: setIds((x) => [...x, ...baru.map((m) => m.id)].slice(0, maks))
					}
				/>
				{query.isLoading ? (
					<Skeleton className="h-40" />
				) : semua.length === 0 ? (
					<p className="rs-text-support">
						{`Belum ada ${kata} yang bisa dipilih.`}
					</p>
				) : (
					<div className="k-situs-galeri">
						{semua.map((m, i) => (
							<Petak
								key={m.id}
								m={m}
								dipilih={maks > 1 ? ids.includes(m.id) : undefined}
								aria-label={namaMedia(m, i)}
								disabled={maks > 1 && ids.length >= maks && !ids.includes(m.id)}
								onClick={() => ketuk(m.id)}
							/>
						))}
					</div>
				)}
			</div>
		</Sheet>
	);
}

/** Foto terpilih pada penyunting, berurutan. Yang pertama jadi sampul. */
export function SusunFoto({
	foto,
	ubah,
}: {
	foto: Konten["foto"];
	ubah: (foto: Konten["foto"]) => void;
}) {
	const [sunting, setSunting] = React.useState<number | null>(null);
	const f = sunting === null ? undefined : foto[sunting];
	return (
		<>
			<Urutkan
				items={foto}
				kunci={(x) => x.media.id}
				nama={(_, i) => (i === 0 ? "Sampul" : `Foto ${i + 1}`)}
				onUbah={ubah}
				label="Foto konten"
				className="k-situs-daftar"
			>
				{(x, i, pegangan) => (
					<>
						{pegangan}
						<button
							type="button"
							className="k-situs-buka"
							onClick={() => setSunting(i)}
						>
							<img src={x.media.url ?? undefined} alt="" />
							<span className="min-w-0">
								<span className="rs-text-item block">
									{i === 0 ? "Sampul" : `Foto ${i + 1}`}
								</span>
								<span className="rs-text-meta k-situs-potongteks">
									{x.alt || "Isi deskripsi foto"}
								</span>
							</span>
						</button>
						<button
							type="button"
							className="k-situs-lepas"
							aria-label={`Lepas foto ${i + 1}`}
							onClick={() => ubah(foto.filter((_, n) => n !== i))}
						>
							<X size={16} weight="bold" />
						</button>
					</>
				)}
			</Urutkan>
			<LembarCatatan
				open={Boolean(f)}
				onOpenChange={(b) => !b && setSunting(null)}
				judul="Deskripsi foto"
				keterangan="Dibacakan untuk pengunjung yang memakai pembaca layar."
				label="Apa yang terlihat di foto ini?"
				awal={f?.alt}
				wajib={false}
				maks={200}
				baris={3}
				aksi="Simpan"
				onKirim={(alt) => {
					ubah(foto.map((x, i) => (i === sunting ? { ...x, alt } : x)));
					setSunting(null);
				}}
			>
				{f && (
					<img src={f.media.url ?? undefined} alt="" className="k-poster" />
				)}
			</LembarCatatan>
		</>
	);
}

export function Galeri() {
	const query = useQuery({ ...trpc.cms.media.queryOptions(), retry: false });
	const hapus = useAksi(trpc.cms.deleteMedia, SEGAR);
	const [jenis, setJenis] = React.useState<JenisMedia>("FOTO");
	const [memilih, setMemilih] = React.useState(false);
	const [ids, setIds] = React.useState<string[]>([]);
	const [buka, setBuka] = React.useState<string | null>(null);
	const [tanya, setTanya] = React.useState(false);
	const selesai = () => {
		setMemilih(false);
		setIds([]);
	};
	useKembali(memilih, selesai);
	if (query.isLoading) return <Skeleton className="h-64" />;
	if (query.isError || !query.data)
		return (
			<ErrorState onRetry={() => query.refetch()} retrying={query.isFetching} />
		);
	const tampil = query.data.filter((m) => m.jenis === jenis);
	const m = query.data.find((x) => x.id === buka);
	const { kata, aturan } = JENIS_MEDIA[jenis];
	const target = memilih ? ids : buka ? [buka] : [];
	const lepas = tampil.filter((x) => !x.dipakai.length);
	return (
		<div className="k-daftar">
			<div className="k-situs-bilah">
				<div className="k-lapis min-w-0 p-1.5">
					<Segmented
						ariaLabel="Jenis media"
						value={jenis}
						onValueChange={(v) => {
							setJenis(v);
							selesai();
						}}
						fullWidth
						options={entri(JENIS_MEDIA).map(([value, j]) => ({
							value,
							label: j.label,
						}))}
					/>
				</div>
				<div className="k-situs-baris">
					<p className="rs-text-support min-w-0 flex-1" role="status">
						{memilih ? `${ids.length} dipilih` : `${tampil.length} ${kata}`}
					</p>
					{memilih ? (
						<>
							<Button size="sm" variant="secondary" onClick={selesai}>
								Selesai
							</Button>
							<Button
								size="sm"
								variant="danger"
								disabled={!ids.length}
								onClick={() => setTanya(true)}
							>
								Hapus
							</Button>
						</>
					) : (
						<>
							{lepas.length > 0 && (
								<Button
									size="sm"
									variant="secondary"
									onClick={() => setMemilih(true)}
								>
									Pilih
								</Button>
							)}
							<TombolUnggah jenis={jenis} size="sm" variant="primary" />
						</>
					)}
				</div>
			</div>
			<p className="rs-text-meta text-[var(--rs-ink-muted)]">
				{memilih
					? `Pilih maksimal ${MAKS_HAPUS}. Yang masih dipakai konten tidak bisa dipilih.`
					: aturan}
			</p>
			{tampil.length ? (
				<div className="k-situs-galeri">
					{tampil.map((x, i) => {
						const dipilih = ids.includes(x.id);
						return (
							<Petak
								key={x.id}
								m={x}
								dipilih={memilih ? dipilih : undefined}
								disabled={
									memilih &&
									(x.dipakai.length > 0 ||
										(!dipilih && ids.length >= MAKS_HAPUS))
								}
								aria-label={`${namaMedia(x, i)}${x.dipakai.length ? ", sedang dipakai" : ""}`}
								onClick={() =>
									memilih
										? setIds(
												dipilih
													? ids.filter((y) => y !== x.id)
													: [...ids, x.id],
											)
										: setBuka(x.id)
								}
							/>
						);
					})}
				</div>
			) : (
				<EmptyState
					art="/assets/tile-dokumen.svg"
					title={`Belum ada ${kata}`}
					description="Unggah sekali, pakai berkali-kali di artikel, kegiatan, dan tur."
				/>
			)}
			<Sheet
				open={Boolean(m)}
				onOpenChange={(b) => !b && setBuka(null)}
				side="right"
				title={m?.nama ?? `Pratinjau ${kata}`}
				description={
					m && `Diunggah ${m.oleh ?? "RESORA"}, ${tanggalSitus(m.waktu)}`
				}
				footer={
					m &&
					!m.dipakai.length && (
						<Button
							variant="danger"
							leadingIcon={ikon(Trash)}
							onClick={() => setTanya(true)}
						>
							{`Hapus ${kata}`}
						</Button>
					)
				}
			>
				{m && (
					<div className="flex flex-col gap-4">
						{m.url && (
							<img
								src={m.url}
								alt={`Pratinjau ${kata}`}
								className="k-situs-besar"
							/>
						)}
						<div>
							<p className="rs-text-label">Dipakai di</p>
							{m.dipakai.length ? (
								<ul>
									{m.dipakai.map((d) => (
										<li key={d} className="rs-text-support">
											{d}
										</li>
									))}
								</ul>
							) : (
								<p className="rs-text-support">Belum dipakai.</p>
							)}
						</div>
						{m.dipakai.length > 0 && (
							<p className="rs-text-meta text-[var(--rs-ink-muted)]">
								Lepas dulu dari semua tempat itu untuk menghapusnya.
							</p>
						)}
					</div>
				)}
			</Sheet>
			<Dialog
				open={tanya}
				onOpenChange={setTanya}
				title={`Hapus ${target.length > 1 ? `${target.length} ${kata}` : `${kata} ini`}?`}
				description={
					"Dihapus permanen dari galeri dan tidak bisa dikembalikan."
				}
				confirmLabel="Hapus"
				confirmTone="danger"
				confirmLoading={hapus.tunggu}
				onConfirm={async () => {
					if (
						await hapus.jalan(
							{ ids: target },
							`${target.length} ${kata} dihapus.`,
						)
					) {
						setBuka(null);
						selesai();
					}
					setTanya(false);
				}}
			/>
		</div>
	);
}
