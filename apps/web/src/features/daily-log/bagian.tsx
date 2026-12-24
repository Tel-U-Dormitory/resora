"use client";

import {
	ArrowUp,
	CaretLeft,
	CaretRight,
	ChatCircleText,
	PencilSimple,
	ShareNetwork,
	Trash,
} from "@phosphor-icons/react";
import {
	ActionMenu,
	type ActionMenuItem,
} from "@resora/ui/components/action-menu";
import { Avatar } from "@resora/ui/components/avatar";
import { Button } from "@resora/ui/components/button";
import { SelectField, TextAreaField } from "@resora/ui/components/field";
import { Sheet } from "@resora/ui/components/sheet";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import {
	FotoIsian,
	PILIHAN_GEDUNG,
	PilihanPil,
	useAksi,
} from "@/components/pola/lapor";
import { useAccess } from "@/components/providers";
import { adminErrorMessage } from "@/lib/admin-errors";
import { notify } from "@/lib/notify";
import type { Keluaran, Masukan } from "@/lib/tipe-api";
import { trpc } from "@/utils/trpc";

export const DASAR = "/berita-acara";

export type Momen = Keluaran["dailyLog"]["list"][number];
export type Komentar = Momen["komentar"][number];
type Topik = Momen["topik"];

export const TOPIK: readonly { value: Topik; label: string }[] = [
	{ value: "SERU", label: "Seru-seruan" },
	{ value: "TUGAS", label: "Bertugas" },
	{ value: "KEGIATAN", label: "Kegiatan" },
	{ value: "BEBAS", label: "Bebas" },
];

export const NAMA_JENIS = { SR: "SR", DT: "Dorm Team" };

export const namaTopik = (nilai: string) =>
	TOPIK.find((t) => t.value === nilai)?.label;

/** Waktu ringkas ala linimasa: "12 mnt", "3 jam", "2 hari", lalu tanggal. */
function waktuRingkas(waktu: string) {
	const menit = Math.floor((Date.now() - Date.parse(waktu)) / 60000);
	if (menit < 1) return "Baru saja";
	if (menit < 60) return `${menit} mnt`;
	if (menit < 1440) return `${Math.floor(menit / 60)} jam`;
	if (menit < 10080) return `${Math.floor(menit / 1440)} hari`;
	return new Date(waktu).toLocaleDateString("id-ID", {
		day: "numeric",
		month: "short",
		...(new Date(waktu).getFullYear() !== new Date().getFullYear() && {
			year: "numeric",
		}),
	});
}

// Ikon hati tidak ada di bundel ikon.
export const Hati = ({ isi, size = 26 }: { isi: boolean; size?: number }) => (
	<svg
		width={size}
		height={size}
		viewBox="0 0 24 24"
		fill={isi ? "currentColor" : "none"}
		stroke="currentColor"
		strokeWidth={1.7}
		strokeLinejoin="round"
		aria-hidden="true"
	>
		<path d="M12 20.5C6.2 16.6 3 13.3 3 9.2 3 6.4 5.2 4.3 7.8 4.3c1.7 0 3.3.9 4.2 2.4.9-1.5 2.5-2.4 4.2-2.4C18.8 4.3 21 6.4 21 9.2c0 4.1-3.2 7.4-9 11.3z" />
	</svg>
);

/** Suka langsung berubah di layar; dikembalikan bila gagal tersimpan. */
export function useSuka() {
	const { access } = useAccess();
	const queryClient = useQueryClient();
	const mutasi = useMutation(trpc.dailyLog.like.mutationOptions());
	const kunci = trpc.dailyLog.list.queryKey();
	return async (b: Momen, suka: boolean) => {
		if (b.sukaku === suka) return;
		const namaku = access.session?.name ?? "";
		queryClient.setQueryData(kunci, (semua) =>
			semua?.map((x) =>
				x.id !== b.id
					? x
					: {
							...x,
							sukaku: suka,
							suka: suka ? [namaku, ...x.suka] : x.suka.slice(1),
						},
			),
		);
		try {
			await mutasi.mutateAsync({ id: b.id, suka });
		} catch (err) {
			notify.error(adminErrorMessage(err));
			queryClient.invalidateQueries({ queryKey: kunci });
		}
	};
}

async function bagikan(b: Momen) {
	const url = `${location.origin}${DASAR}/${b.id}`;
	try {
		if (navigator.share)
			return await navigator.share({
				title: `Momen ${b.penulis} di inDorm`,
				url,
			});
		await navigator.clipboard.writeText(url);
		notify.success("Tautan disalin.");
	} catch (err) {
		if ((err as Error)?.name !== "AbortError")
			notify.error("Tautannya ngambek, belum bisa dibagikan. Coba lagi, ya.");
	}
}

/** Foto digeser ke samping. Ketuk dua kali untuk menyukai. */
function FotoGeser({ b, onSuka }: { b: Momen; onSuka: () => void }) {
	const rel = React.useRef<HTMLDivElement>(null);
	const ketukan = React.useRef(0);
	const [ke, setKe] = React.useState(0);
	const [letup, setLetup] = React.useState(0);
	const banyak = b.foto.length > 1;
	const geser = (arah: number) =>
		rel.current?.scrollBy({
			left: arah * rel.current.clientWidth,
			behavior: "smooth",
		});
	function ketuk() {
		const kini = Date.now();
		const ganda = kini - ketukan.current < 320;
		ketukan.current = ganda ? 0 : kini;
		if (!ganda || !b.bolehTanggapi) return;
		setLetup(kini);
		onSuka();
	}
	return (
		<div
			className="k-geser"
			style={{
				aspectRatio: Math.min(1.91, Math.max(0.8, b.foto[0]?.rasio ?? 1)),
			}}
		>
			{/** biome-ignore lint/a11y/noStaticElementInteractions: hanya menangkap peristiwa dari kontrol di dalamnya */}
			{/** biome-ignore lint/a11y/useKeyWithClickEvents: papan ketik ditangani kontrol di dalamnya */}
			<div
				ref={rel}
				className="k-geser-rel"
				onClick={ketuk}
				onScroll={(e) =>
					setKe(
						Math.round(
							e.currentTarget.scrollLeft / e.currentTarget.clientWidth,
						),
					)
				}
				{...(banyak && {
					tabIndex: 0,
					role: "group",
					"aria-label": `${b.foto.length} foto, geser ke samping`,
				})}
			>
				{b.foto.map((f, i) => (
					<img
						key={i}
						src={f.url}
						alt={`Foto ${i + 1} dari ${b.penulis}`}
						loading="lazy"
						draggable={false}
					/>
				))}
			</div>
			{letup > 0 && (
				<span key={letup} className="k-letup" aria-hidden="true">
					<Hati isi size={96} />
				</span>
			)}
			{banyak && (
				<>
					<span
						className="k-geser-angka rs-text-chip rs-tabular"
						aria-hidden="true"
					>
						{`${ke + 1}/${b.foto.length}`}
					</span>
					{ke > 0 && (
						<button
							type="button"
							className="k-geser-tombol"
							aria-label="Foto sebelumnya"
							onClick={() => geser(-1)}
						>
							<CaretLeft size={18} weight="bold" />
						</button>
					)}
					{ke < b.foto.length - 1 && (
						<button
							type="button"
							className="k-geser-tombol right-3"
							aria-label="Foto berikutnya"
							onClick={() => geser(1)}
						>
							<CaretRight size={18} weight="bold" />
						</button>
					)}
					<span className="k-geser-titik" aria-hidden="true">
						{b.foto.map((_, i) => (
							<i key={i} data-aktif={i === ke || undefined} />
						))}
					</span>
				</>
			)}
		</div>
	);
}

const PANJANG = 150;

function Teks({ children, utuh }: { children: string; utuh?: boolean }) {
	const [buka, setBuka] = React.useState(false);
	const potong = !utuh && !buka && children.length > PANJANG;
	return (
		<p className="rs-text-support k-isi-teks">
			{potong ? `${children.slice(0, PANJANG).trimEnd()}… ` : children}
			{potong && (
				<button
					type="button"
					className="k-tautan-teks"
					onClick={() => setBuka(true)}
				>
					selengkapnya
				</button>
			)}
		</p>
	);
}

export function KartuMomen({
	b,
	onSuka,
	onKomentar,
	onPenyuka,
	onUbah,
	onHapus,
	utuh,
}: {
	b: Momen;
	onSuka: (momen: Momen, suka: boolean) => void;
	onKomentar: () => void;
	onPenyuka: () => void;
	onUbah: () => void;
	onHapus: () => void;
	utuh?: boolean;
}) {
	const menu = (
		[
			b.milikku && {
				label: "Ubah",
				icon: <PencilSimple size={18} />,
				onSelect: onUbah,
			},
			b.bolehHapus && {
				label: "Hapus",
				icon: <Trash size={18} />,
				tone: "danger",
				onSelect: onHapus,
			},
		] satisfies (ActionMenuItem | false)[]
	).filter((aksi) => aksi !== false);
	const [pertama] = b.suka;
	const sisa = b.suka.length - 1;
	const terakhir = b.komentar.at(-1);
	return (
		<article
			className="k-momen k-lapis"
			aria-label={`Postingan ${b.penulis}`}
			data-testid="momen"
		>
			<header className="k-momen-kepala">
				<Avatar name={b.penulis} />
				<div className="min-w-0 flex-1">
					<h2 className="rs-text-item truncate">{b.penulis}</h2>
					<p className="rs-text-meta truncate text-[var(--rs-ink-muted)]">
						{[
							(!b.bolehTanggapi || b.penulisJenis === "DT") &&
								NAMA_JENIS[b.penulisJenis],
							namaTopik(b.topik),
							b.gedungNama,
							waktuRingkas(b.dibuatPada),
							b.diubahPada && "diubah",
						]
							.filter(Boolean)
							.join(" · ")}
					</p>
				</div>
				{menu.length > 0 && (
					<ActionMenu
						items={menu}
						label={`Aksi postingan ${b.penulis}`}
						className="k-momen-menu"
					/>
				)}
			</header>
			{b.foto.length > 0 ? (
				<FotoGeser b={b} onSuka={() => onSuka(b, true)} />
			) : (
				<p className="k-momen-kata k-isi-teks">{b.teks}</p>
			)}
			<div className="k-momen-isi">
				{b.bolehTanggapi && (
					<div className="k-momen-aksi">
						<button
							type="button"
							aria-pressed={b.sukaku}
							aria-label="Suka"
							className="k-suka"
							onClick={() => onSuka(b, !b.sukaku)}
						>
							<Hati isi={b.sukaku} />
						</button>
						<button type="button" aria-label="Komentar" onClick={onKomentar}>
							<ChatCircleText size={26} />
						</button>
						<button
							type="button"
							aria-label="Bagikan"
							onClick={() => bagikan(b)}
						>
							<ShareNetwork size={25} />
						</button>
					</div>
				)}
				{pertama ? (
					<button
						type="button"
						className="k-momen-baris rs-text-support"
						onClick={onPenyuka}
					>
						{"Disukai "}
						<b>{b.sukaku ? "kamu" : pertama}</b>
						{sisa > 0 && (
							<>
								{" dan "}
								<b>{`${sisa} lainnya`}</b>
							</>
						)}
					</button>
				) : (
					<p className="rs-text-support text-[var(--rs-ink-muted)]">
						{b.bolehTanggapi
							? "Belum ada yang suka. Kamu duluan?"
							: "Belum ada yang suka"}
					</p>
				)}
				{b.foto.length > 0 && b.teks && <Teks utuh={utuh}>{b.teks}</Teks>}
				{!utuh && terakhir && (
					<button
						type="button"
						className="k-momen-baris k-momen-komentar rs-text-support"
						onClick={onKomentar}
					>
						<span className="text-[var(--rs-ink-muted)]">
							{b.komentar.length > 1
								? `Lihat ${b.komentar.length} komentar`
								: "1 komentar"}
						</span>
						<span className="truncate">
							<b>{terakhir.nama.split(" ")[0]}</b>
							{` ${terakhir.teks}`}
						</span>
					</button>
				)}
			</div>
		</article>
	);
}

// ---------- Komentar ----------
export const DaftarKomentar = ({
	b,
	onHapus,
}: {
	b: Momen;
	onHapus: (komentar: Komentar) => void;
}) =>
	b.komentar.length === 0 ? (
		<p className="rs-text-support py-6 text-center text-[var(--rs-ink-muted)]">
			{b.bolehTanggapi
				? "Masih sepi, nih. Kamu duluan yang ngobrol?"
				: "Belum ada komentar. Masih hening."}
		</p>
	) : (
		<ul className="k-komentar">
			{b.komentar.map((k) => (
				<li key={k.id}>
					<Avatar name={k.nama} size="sm" />
					<div className="min-w-0 flex-1">
						<p className="rs-text-meta">
							<b>{k.nama}</b>
							<span className="text-[var(--rs-ink-muted)]">
								{` · ${waktuRingkas(k.waktu)}`}
							</span>
						</p>
						<p className="rs-text-support k-isi-teks">{k.teks}</p>
					</div>
					{k.bolehHapus && (
						<button
							type="button"
							aria-label={`Hapus komentar ${k.nama}`}
							onClick={() => onHapus(k)}
						>
							<Trash size={17} />
						</button>
					)}
				</li>
			))}
		</ul>
	);

export function TulisKomentar({
	b,
	teks,
	setTeks,
}: {
	b: Momen;
	teks: string;
	setTeks: (teks: string) => void;
}) {
	const { access } = useAccess();
	const kirim = useAksi(trpc.dailyLog.comment, [trpc.dailyLog.list]);
	async function simpan(event: React.FormEvent) {
		event.preventDefault();
		const isi = teks.trim();
		if (isi && !kirim.tunggu && (await kirim.jalan({ id: b.id, teks: isi })))
			setTeks("");
	}
	return (
		<form className="k-tulis-komentar" onSubmit={simpan}>
			<Avatar name={access.session?.name ?? ""} size="sm" />
			<input
				type="text"
				aria-label="Tulis komentar"
				placeholder="Tulis komentar…"
				maxLength={300}
				autoComplete="off"
				enterKeyHint="send"
				value={teks}
				onChange={(e) => setTeks(e.target.value)}
			/>
			<button
				type="submit"
				aria-label="Kirim komentar"
				disabled={!teks.trim() || kirim.tunggu}
			>
				<ArrowUp size={20} weight="bold" />
			</button>
		</form>
	);
}

/** Komentar dibuka di atas linimasa supaya posisi gulirnya tetap. */
export function LembarKomentar({
	b,
	open,
	onOpenChange,
	onHapus,
}: {
	b: Momen | null;
	open: boolean;
	onOpenChange: (buka: boolean) => void;
	onHapus: (komentar: Komentar) => void;
}) {
	const [teks, setTeks] = React.useState("");
	React.useEffect(() => {
		if (open) setTeks("");
	}, [open]);
	return (
		<Sheet
			open={open}
			onOpenChange={onOpenChange}
			side="right"
			tanpaJaga={!teks.trim()}
			title="Komentar"
			description={b ? `Postingan ${b.penulis}` : undefined}
			footer={
				b?.bolehTanggapi && (
					<TulisKomentar b={b} teks={teks} setTeks={setTeks} />
				)
			}
		>
			{b && <DaftarKomentar b={b} onHapus={onHapus} />}
		</Sheet>
	);
}

export const LembarPenyuka = ({
	b,
	open,
	onOpenChange,
}: {
	b: Momen | null;
	open: boolean;
	onOpenChange: (buka: boolean) => void;
}) => (
	<Sheet
		open={open}
		onOpenChange={onOpenChange}
		side="compact"
		title="Disukai oleh"
	>
		{b && (
			<ul className="k-komentar">
				{b.suka.map((nama, i) => (
					<li key={nama}>
						<Avatar name={nama} size="sm" />
						<span className="rs-text-item self-center">
							{nama}
							{i === 0 && b.sukaku && " (kamu)"}
						</span>
					</li>
				))}
			</ul>
		)}
	</Sheet>
);

// ---------- Buat dan ubah ----------
interface Isian {
	teks: string;
	topik: Topik;
	gedung: string;
	foto: Masukan["dailyLog"]["save"]["foto"];
}

export function FormulirMomen({
	open,
	onOpenChange,
	lama,
	onSelesai,
}: {
	open: boolean;
	onOpenChange: (buka: boolean) => void;
	lama: Momen | null;
	onSelesai: (ubahan: boolean) => void;
}) {
	const { access } = useAccess();
	const awal = (): Isian =>
		lama
			? {
					teks: lama.teks,
					topik: lama.topik,
					gedung: lama.gedung ?? "",
					foto: lama.foto,
				}
			: {
					teks: "",
					topik: "BEBAS",
					gedung:
						access.session?.buildingCode ??
						access.session?.dtMembership?.buildingCode ??
						"",
					foto: [],
				};
	const [nilai, setNilai] = React.useState(awal);
	const [galat, setGalat] = React.useState<string | null>(null);
	const kirim = useAksi(trpc.dailyLog.save, [trpc.dailyLog.list], {
		onGalat: setGalat,
	});
	React.useEffect(() => {
		if (!open) return;
		setNilai(awal());
		setGalat(null);
	}, [open]);
	const ubah = <K extends keyof Isian>(kunci: K, isi: Isian[K]) => {
		setNilai((n) => ({ ...n, [kunci]: isi }));
		setGalat(null);
	};
	async function simpan(event: React.FormEvent) {
		event.preventDefault();
		const teks = nilai.teks.trim();
		if (!teks && nilai.foto.length === 0)
			return setGalat(
				"Masih kosong, nih. Tambahkan foto atau tulis sesuatu dulu.",
			);
		const hasil = await kirim.jalan(
			{ ...nilai, id: lama?.id, teks, gedung: nilai.gedung || null },
			lama ? "Perubahan disimpan." : "Mantap, momenmu sudah tayang!",
		);
		if (!hasil) return;
		onOpenChange(false);
		onSelesai(Boolean(lama));
	}
	return (
		<Sheet
			open={open}
			onOpenChange={onOpenChange}
			side="right"
			title={lama ? "Ubah postingan" : "Buat postingan"}
			footer={
				<>
					<Button variant="secondary" onClick={() => onOpenChange(false)}>
						Batal
					</Button>
					<Button
						type="submit"
						form="momen-formulir"
						variant="primary"
						loading={kirim.tunggu}
						loadingLabel="Menyimpan…"
					>
						{lama ? "Simpan" : "Posting"}
					</Button>
				</>
			}
		>
			<form
				id="momen-formulir"
				noValidate
				onSubmit={simpan}
				className="flex flex-col gap-5"
			>
				<FotoIsian
					foto={nilai.foto}
					ubah={(foto) => ubah("foto", foto)}
					maks={4}
				/>
				<TextAreaField
					id="momen-teks"
					label="Cerita"
					placeholder="Lagi ada apa di asrama?"
					rows={4}
					maxLength={1000}
					value={nilai.teks}
					onChange={(e) => ubah("teks", e.target.value)}
					error={galat ?? undefined}
					counter={
						nilai.teks.length > 800 ? `${nilai.teks.length}/1000` : undefined
					}
				/>
				<PilihanPil
					label="Topik"
					nama="momen-topik"
					nilai={nilai.topik}
					ubah={(v) => ubah("topik", v)}
					pilihan={TOPIK}
				/>
				<SelectField
					id="momen-gedung"
					label="Lokasi"
					value={nilai.gedung}
					onChange={(e) => ubah("gedung", e.target.value)}
					options={[{ value: "", label: "Tanpa lokasi" }, ...PILIHAN_GEDUNG]}
					placeholder="Tanpa lokasi"
				/>
			</form>
		</Sheet>
	);
}
