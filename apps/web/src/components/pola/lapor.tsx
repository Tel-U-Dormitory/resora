"use client";

import type { Icon } from "@phosphor-icons/react";
import { ImageSquare, X } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import { TextAreaField } from "@resora/ui/components/field";
import { Sheet } from "@resora/ui/components/sheet";
import { Skeleton } from "@resora/ui/components/skeleton";
import type { MutationFunction, QueryKey } from "@tanstack/react-query";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useSearchParams } from "next/navigation";
import * as React from "react";
import type { KeadaanQuery } from "@/components/pola/daftar-modul";
import { useLebar } from "@/components/pola/dua-panel";
import { waktuPenuh } from "@/components/pola/kabar-teks";
import { RouteGuard } from "@/components/route-guard";
import { adminErrorMessage } from "@/lib/admin-errors";
import { GEDUNG } from "@/lib/gedung";
import { useRouter } from "@/lib/navigasi";
import { notify } from "@/lib/notify";
import { geserHari, tanggalWib } from "@/lib/tanggal";

// ---------- Waktu ----------
export const tanggalPenuh = (hari: string) =>
	new Date(`${hari}T00:00:00`).toLocaleDateString("id-ID", {
		weekday: "long",
		day: "numeric",
		month: "long",
		year: "numeric",
	});

/** Judul kelompok pada linimasa. */
export function hariLabel(hari: string) {
	const kini = tanggalWib();
	if (hari === kini) return "Hari ini";
	if (hari === geserHari(kini, -1)) return "Kemarin";
	return new Date(`${hari}T00:00:00`).toLocaleDateString("id-ID", {
		weekday: "long",
		day: "numeric",
		month: "long",
		...(hari.slice(0, 4) !== kini.slice(0, 4) && { year: "numeric" }),
	});
}

// ---------- Kerangka halaman ----------
/** Halaman daftar + isi: navigasi bawah disembunyikan saat isi dibuka di HP. nama: judul isi untuk jejak halaman. */
export function HalamanLapor({
	title,
	nama = "Isi",
	children,
}: {
	title: string;
	nama?: string;
	children: React.ReactNode;
}) {
	const { id } = useParams<{ id?: string }>();
	const lebar = useLebar();
	return (
		<RouteGuard
			title={title}
			trail={id ? [{ label: nama }] : undefined}
			hideBottomNav={Boolean(id) && !lebar}
		>
			{children}
		</RouteGuard>
	);
}

/** Menjalankan `?aksi=…` sekali, lalu membuangnya dari alamat. */
export function useAksiAlamat(dasar: string, jalankan: (aksi: string) => void) {
	const router = useRouter();
	const aksi = useSearchParams().get("aksi");
	React.useEffect(() => {
		if (!aksi) return;
		router.replace(dasar);
		jalankan(aksi);
	}, [aksi]);
}

export const kodeGalat = (galat: unknown) =>
	(galat as { data?: { code?: string } | null } | null)?.data?.code;

/** Isi saat yang dipilih belum ada: memuat, galat, atau tidak ditemukan. */
export function IsiCadangan({
	query,
	art,
	tutup,
	judul,
}: {
	query: KeadaanQuery & { error?: unknown };
	art: string;
	tutup: () => void;
	judul: string;
}) {
	if (query.isLoading) return <Skeleton className="h-28" />;
	if (query.isError && kodeGalat(query.error) !== "NOT_FOUND")
		return (
			<ErrorState onRetry={() => query.refetch()} retrying={query.isFetching} />
		);
	return (
		<EmptyState
			art={art}
			title="Tidak ditemukan"
			description="Mungkin tautannya salah, atau datanya sudah dihapus."
			action={
				<Button variant="secondary" onClick={tutup}>
					{`Buka ${judul}`}
				</Button>
			}
		/>
	);
}

/** Mutasi yang menyegarkan modulnya. `jalan` mengembalikan hasil, atau null bila gagal. */
export function useAksi<TMasukan, THasil>(
	prosedur: {
		mutationOptions: () => {
			mutationFn?: MutationFunction<THasil, TMasukan>;
		};
	},
	modulData: readonly { queryKey: () => QueryKey }[],
	{ onGalat = notify.error }: { onGalat?: (pesan: string) => void } = {},
) {
	const queryClient = useQueryClient();
	const mutasi = useMutation<THasil, unknown, TMasukan>(
		prosedur.mutationOptions(),
	);
	return {
		tunggu: mutasi.isPending,
		async jalan(
			masukan: TMasukan,
			pesan?: string | ((hasil: THasil) => string),
		) {
			try {
				const hasil = await mutasi.mutateAsync(masukan);
				await Promise.all(
					modulData.map((q) =>
						queryClient.invalidateQueries({ queryKey: q.queryKey() }),
					),
				);
				if (pesan)
					notify.success(typeof pesan === "function" ? pesan(hasil) : pesan);
				return hasil;
			} catch (err) {
				onGalat(adminErrorMessage(err));
				return null;
			}
		},
	};
}

// ---------- Isian ----------
/** Pilihan tunggal berupa pil; semua pilihan langsung terlihat. */
export function PilihanPil<V extends string>({
	label,
	nama,
	nilai,
	ubah,
	pilihan,
	error,
}: {
	label: string;
	nama: string;
	nilai: V | null | undefined;
	ubah: (nilai: V) => void;
	pilihan: readonly { value: V; label: string; Ikon?: Icon }[];
	error?: string | false | null;
}) {
	return (
		<fieldset className="k-pil-pilih">
			<legend className="rs-text-label">{label}</legend>
			<div>
				{pilihan.map((p) => (
					<label key={p.value}>
						<input
							type="radio"
							name={nama}
							value={p.value}
							checked={nilai === p.value}
							onChange={() => ubah(p.value)}
						/>
						<span className="rs-text-chip">
							{p.Ikon && <p.Ikon size={16} weight="bold" aria-hidden="true" />}
							{p.label}
						</span>
					</label>
				))}
			</div>
			{error && (
				<p role="alert" className="rs-text-meta text-[var(--rs-danger-ink)]">
					{error}
				</p>
			)}
		</fieldset>
	);
}

export function Sakelar({
	id,
	label,
	keterangan,
	nilai,
	ubah,
	error,
}: {
	id: string;
	label: string;
	keterangan?: React.ReactNode;
	nilai: boolean;
	ubah: (nilai: boolean) => void;
	error?: string | false | null;
}) {
	return (
		<label className="k-sakelar" htmlFor={id}>
			<span className="min-w-0 flex-1">
				<span className="rs-text-item block">{label}</span>
				{keterangan && (
					<span className="rs-text-meta block text-[var(--rs-ink-muted)]">
						{keterangan}
					</span>
				)}
				{error && (
					<span
						role="alert"
						className="rs-text-meta block text-[var(--rs-danger-ink)]"
					>
						{error}
					</span>
				)}
			</span>
			<input
				id={id}
				type="checkbox"
				// biome-ignore lint/a11y/useAriaPropsForRole: checkbox asli sudah menyampaikan keadaannya
				role="switch"
				checked={nilai}
				onChange={(e) => ubah(e.target.checked)}
			/>
			<span className="k-sakelar-rel" aria-hidden="true" />
		</label>
	);
}

/** Foto kecil siap kirim. Foto yang sudah tersimpan membawa `id`. */
export interface Foto {
	url: string;
	rasio?: number;
	id?: string;
}

/** Foto dikecilkan di perangkat; hasilnya { url, rasio } supaya tempatnya bisa disiapkan sebelum termuat. */
export async function kecilkan(berkas: Blob): Promise<Foto> {
	const gambar = await createImageBitmap(berkas);
	const skala = Math.min(1, 800 / Math.max(gambar.width, gambar.height));
	const kanvas = document.createElement("canvas");
	kanvas.width = Math.round(gambar.width * skala);
	kanvas.height = Math.round(gambar.height * skala);
	kanvas.getContext("2d")?.drawImage(gambar, 0, 0, kanvas.width, kanvas.height);
	return {
		url: kanvas.toDataURL("image/jpeg", 0.65),
		rasio: kanvas.width / kanvas.height,
	};
}

export function FotoIsian({
	foto,
	ubah,
	maks,
	label = "Foto",
	error,
}: {
	foto: Foto[];
	ubah: (foto: Foto[]) => void;
	maks: number;
	label?: string;
	error?: string | false | null;
}) {
	const masukan = React.useRef<HTMLInputElement>(null);
	const [galat, setGalat] = React.useState<string | null>(null);
	async function tambah(berkas: File[]) {
		setGalat(null);
		try {
			ubah([
				...foto,
				...(await Promise.all(
					berkas.slice(0, maks - foto.length).map(kecilkan),
				)),
			]);
		} catch {
			setGalat("Fotonya nggak kebaca. Pakai JPG, PNG, atau WebP, ya.");
		}
	}
	return (
		<div className="grid gap-2">
			<div className="flex items-center justify-between gap-3">
				<span className="rs-text-label">{label}</span>
				<span className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
					{`${foto.length}/${maks}`}
				</span>
			</div>
			<input
				ref={masukan}
				type="file"
				accept="image/*"
				multiple
				hidden
				aria-label={`Pilih ${label.toLowerCase()}`}
				onChange={(e) => {
					const berkas = [...(e.target.files ?? [])];
					e.target.value = "";
					if (berkas.length) tambah(berkas);
				}}
			/>
			<div className="k-foto">
				{foto.map((f, i) => (
					<div key={i}>
						<img src={f.url} alt={`${label} ${i + 1}`} />
						<button
							type="button"
							aria-label={`Hapus ${label.toLowerCase()} ${i + 1}`}
							onClick={() => ubah(foto.filter((_, n) => n !== i))}
						>
							<span>
								<X size={14} weight="bold" />
							</span>
						</button>
					</div>
				))}
				{foto.length < maks && (
					<button
						type="button"
						className="k-foto-tambah rs-text-meta"
						onClick={() => masukan.current?.click()}
					>
						<ImageSquare size={22} />
						Tambah foto
					</button>
				)}
			</div>
			{(galat || error) && (
				<p role="alert" className="rs-text-meta text-[var(--rs-danger-ink)]">
					{galat || error}
				</p>
			)}
		</div>
	);
}

/** Lembar kecil berisi satu catatan atau alasan. `anak` tampil di atas isiannya. */
export function LembarCatatan({
	open,
	onOpenChange,
	judul,
	keterangan,
	label,
	awal = "",
	wajib = true,
	maks = 500,
	aksi,
	bahaya,
	tunggu,
	onKirim,
	children,
	minimal = 1,
	baris = 4,
}: {
	open: boolean;
	onOpenChange: (buka: boolean) => void;
	judul: string;
	keterangan?: string;
	label: string;
	awal?: string;
	wajib?: boolean;
	maks?: number;
	aksi: string;
	bahaya?: boolean;
	tunggu?: boolean;
	onKirim: (teks: string) => unknown;
	children?: React.ReactNode;
	minimal?: number;
	baris?: number;
}) {
	const [teks, setTeks] = React.useState(awal);
	const [salah, setSalah] = React.useState<string | null>(null);
	React.useEffect(() => {
		if (!open) return;
		setTeks(awal);
		setSalah(null);
	}, [open]);
	function kirim(event: React.FormEvent) {
		event.preventDefault();
		if (wajib && teks.trim().length < minimal)
			return setSalah(
				minimal > 1
					? `Tulis minimal ${minimal} karakter.`
					: `${label.replace(/ \(.*/, "")} belum diisi.`,
			);
		onKirim(teks.trim());
	}
	return (
		<Sheet
			open={open}
			onOpenChange={onOpenChange}
			side="compact"
			title={judul}
			description={keterangan}
			footer={
				<>
					<Button variant="secondary" onClick={() => onOpenChange(false)}>
						Batal
					</Button>
					<Button
						type="submit"
						form="lembar-catatan"
						variant={bahaya ? "danger" : "primary"}
						loading={tunggu}
						loadingLabel="Menyimpan…"
					>
						{aksi}
					</Button>
				</>
			}
		>
			<form
				id="lembar-catatan"
				noValidate
				onSubmit={kirim}
				className="flex flex-col gap-4"
			>
				{children}
				<TextAreaField
					id="catatan-teks"
					label={wajib ? label : `${label} (opsional)`}
					rows={baris}
					maxLength={maks}
					value={teks}
					onChange={(e) => {
						setTeks(e.target.value);
						setSalah(null);
					}}
					error={salah ?? undefined}
					counter={
						teks.length > maks * 0.8 ? `${teks.length}/${maks}` : undefined
					}
				/>
			</form>
		</Sheet>
	);
}

// ---------- Isi ----------
export const Bagian = ({
	judul,
	children,
}: {
	judul: React.ReactNode;
	children?: React.ReactNode;
}) => (
	<section className="grid gap-2">
		<h2 className="rs-text-label text-[var(--rs-ink-muted)]">{judul}</h2>
		{children}
	</section>
);

/** Catatan yang perlu dibaca lebih dulu. */
export const Sorotan = ({
	Ikon,
	judul,
	children,
}: {
	Ikon: Icon;
	judul: React.ReactNode;
	children?: React.ReactNode;
}) => (
	<div className="k-sorotan">
		<Ikon size={20} weight="bold" aria-hidden="true" />
		<div className="min-w-0">
			<p className="rs-text-item">{judul}</p>
			{children && <p className="rs-text-support k-isi-teks">{children}</p>}
		</div>
	</div>
);

/** Terbaru di atas. */
export const Riwayat = ({
	items,
}: {
	items: readonly {
		apa: string;
		oleh?: string | null;
		waktu: string;
		catatan?: string | null;
	}[];
}) => (
	<ol className="k-riwayat">
		{items.map((r, i) => (
			<li key={i}>
				<p className="rs-text-item">{r.apa}</p>
				<p className="rs-text-meta text-[var(--rs-ink-muted)]">
					{[r.oleh, waktuPenuh(r.waktu)].filter(Boolean).join(" · ")}
				</p>
				{r.catatan && <p className="rs-text-support k-isi-teks">{r.catatan}</p>}
			</li>
		))}
	</ol>
);

export const PILIHAN_GEDUNG = Object.values(GEDUNG).map((g) => ({
	value: g.code,
	label: g.name,
}));
