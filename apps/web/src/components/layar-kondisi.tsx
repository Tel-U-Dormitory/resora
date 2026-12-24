"use client";

import {
	ArrowClockwise,
	ArrowLeft,
	HouseSimple,
	WifiSlash,
} from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import type * as React from "react";
import { perute } from "@/lib/navigasi";

/** Satu halaman penuh untuk satu keadaan: Galih, sebabnya, lalu langkah berikutnya. */
export function LayarKondisi({
	pose,
	angka,
	label,
	judul,
	children,
	catatan,
	aksi,
}: {
	/** Nama berkas di `public/assets`, tanpa `galih-`. */
	pose: "nyasar" | "putus" | "proyek" | "kikuk";
	/** Tulisan besar di belakang Galih. */
	angka?: string;
	label: React.ReactNode;
	judul: string;
	children: React.ReactNode;
	catatan?: React.ReactNode;
	aksi: React.ReactNode;
}) {
	return (
		<main className="k-kondisi rs-ambient-shell">
			<div className="k-kondisi-isi">
				<div className="k-kondisi-panggung" aria-hidden="true">
					{angka && <span className="k-kondisi-angka">{angka}</span>}
					<img src={`/assets/galih-${pose}.webp`} alt="" />
				</div>
				<div className="k-kondisi-teks">
					<p className="rs-text-label k-kondisi-label">{label}</p>
					<h1 className="rs-text-hero">{judul}</h1>
					<p className="rs-text-body text-[var(--rs-ink-muted)]">{children}</p>
					<div className="k-kondisi-aksi">{aksi}</div>
					{catatan && (
						<p className="rs-text-meta text-[var(--rs-ink-muted)]">{catatan}</p>
					)}
				</div>
			</div>
		</main>
	);
}

const TombolCobaLagi = ({ onClick }: { onClick: () => void }) => (
	<Button
		variant="primary"
		leadingIcon={<ArrowClockwise size={18} weight="bold" />}
		onClick={onClick}
	>
		Coba lagi
	</Button>
);

export function LayarTidakDitemukan() {
	return (
		<LayarKondisi
			pose="nyasar"
			angka="404"
			label="Halaman tidak ditemukan"
			judul="Nyasar, ya?"
			aksi={
				<>
					<Button
						variant="primary"
						leadingIcon={<HouseSimple size={18} weight="bold" />}
						onClick={() => perute.push("/")}
					>
						Ke Beranda
					</Button>
					<Button
						variant="secondary"
						leadingIcon={<ArrowLeft size={18} weight="bold" />}
						onClick={() => perute.kembaliKe("/")}
					>
						Kembali
					</Button>
				</>
			}
		>
			Galih sudah cek papan arahnya, tapi halaman ini nggak ada. Mungkin
			alamatnya salah ketik atau halamannya sudah pindah.
		</LayarKondisi>
	);
}

/** Layanannya yang bermasalah, bukan pengguna. `kode` mencocokkan galat dengan catatan server. */
export function LayarGangguan({
	onRetry,
	kode,
}: {
	onRetry: () => void;
	kode?: string;
}) {
	return (
		<LayarKondisi
			pose="putus"
			label="Layanan sedang bermasalah"
			judul="Yah, sambungannya copot"
			catatan={kode && `Kode galat: ${kode}`}
			aksi={
				<>
					<TombolCobaLagi onClick={onRetry} />
					<Button
						variant="secondary"
						leadingIcon={<HouseSimple size={18} weight="bold" />}
						// Dimuat penuh supaya sisa keadaan yang rusak ikut hilang.
						onClick={() => location.assign("/")}
					>
						Ke Beranda
					</Button>
				</>
			}
		>
			Ini dari sisi RESORA, bukan salahmu. Tunggu sebentar, lalu coba lagi.
			Masih bandel? Colek pengelola sistem.
		</LayarKondisi>
	);
}

export function LayarLuring({ onRetry }: { onRetry: () => void }) {
	return (
		<LayarKondisi
			pose="kikuk"
			label={
				<>
					<WifiSlash size={16} weight="bold" aria-hidden="true" />
					Tidak ada internet
				</>
			}
			judul="Kamu lagi offline"
			aksi={<TombolCobaLagi onClick={onRetry} />}
		>
			Halaman ini butuh internet. Begitu tersambung, RESORA mencoba lagi
			sendiri.
		</LayarKondisi>
	);
}
