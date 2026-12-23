"use client";

import { Play } from "@phosphor-icons/react";
import { ActionMenu } from "@resora/ui/components/action-menu";
import { Button } from "@resora/ui/components/button";
import { Dialog } from "@resora/ui/components/dialog";
import { StatusDot } from "@resora/ui/components/status-dot";
import { useKembali } from "@resora/ui/hooks/use-kembali";
import * as React from "react";
import { waktuPenuh } from "@/components/pola/kabar-teks";
import { useAksi } from "@/components/pola/lapor";
import { perute } from "@/lib/navigasi";
import { trpc } from "@/utils/trpc";

export const JENIS = {
	BERITA: { label: "Berita", alamat: "/berita" },
	PENGUMUMAN: { label: "Pengumuman", alamat: "/pengumuman" },
	DOKUMENTASI: { label: "Dokumentasi", alamat: "/berita" },
	KEHIDUPAN_ASRAMA: { label: "Kehidupan asrama", alamat: "/berita" },
	ORGANISASI_SR: { label: "Organisasi SR", alamat: "/berita" },
	PRESTASI: { label: "Prestasi", alamat: "/prestasi" },
	KEGIATAN: { label: "Kegiatan", alamat: "/events" },
};

export const tanggalSitus = (waktu) =>
	new Date(waktu).toLocaleDateString("id-ID", {
		day: "numeric",
		month: "long",
		year: "numeric",
		timeZone: "Asia/Jakarta",
	});

/** Artikel dan prestasi satu daftar; kegiatan punya daftar sendiri. */
export const alamatKonten = (k) =>
	k.jenis === "KEGIATAN" ? "/cms/kegiatan" : "/cms";

export const STATUS = {
	DRAF: { tone: "warning", label: "Draf" },
	TERBIT: { tone: "success", label: "Terbit" },
	DITARIK: { tone: "neutral", label: "Ditarik" },
};

export const HAPUS = "hapus konten";

/** Yang masih harus dilengkapi sebelum bisa disimpan. */
export function kurang(k) {
	return [
		k.judul.trim().length < 3 && "Judul",
		k.jenis === "KEGIATAN" && !k.mulai && "Tanggal",
		!k.isi.trim() && "Isi",
		k.jenis === "KEGIATAN" && k.foto[0] && !k.foto[0].alt && "Deskripsi sampul",
	].filter(Boolean);
}

/** Konten seperti terbaca pengunjung website. tanpaJudul: judulnya sudah tampil di atasnya. */
export function Pratinjau({ k, tanpaJudul }) {
	const [sampul, ...lain] = k.foto;
	const tanggal = k.jenis === "KEGIATAN" ? k.mulai : k.terbitPada;
	return (
		<div className="k-situs-pratinjau">
			{sampul && (
				<img
					src={sampul.media.url}
					alt={sampul.alt}
					className="k-situs-sampul"
				/>
			)}
			<p className="rs-text-meta">
				{[
					JENIS[k.jenis].label,
					tanggal
						? tanggalSitus(tanggal)
						: k.jenis === "KEGIATAN"
							? "Tanggal belum diisi"
							: "Belum terbit",
				].join(" · ")}
			</p>
			{!tanpaJudul && (
				<p className="k-situs-judul">{k.judul.trim() || "Judul konten"}</p>
			)}
			{k.ringkasan.trim() && <p className="rs-text-item">{k.ringkasan}</p>}
			{k.isi.trim() && <p className="rs-text-body k-isi-teks">{k.isi}</p>}
			{k.jenis === "KEGIATAN" &&
				k.video.map((v, i) => (
					<figure key={i} className="k-situs-video">
						{v.kode ? (
							<a
								href={`https://www.youtube.com/watch?v=${v.kode}`}
								target="_blank"
								rel="noopener noreferrer"
							>
								<Play size={26} weight="fill" aria-hidden="true" />
								<span className="rs-text-meta">Buka di YouTube</span>
							</a>
						) : (
							<div>
								{v.media.url && <img src={v.media.url} alt="" />}
								<Play size={26} weight="fill" aria-hidden="true" />
							</div>
						)}
						{(v.judul || v.ket) && (
							<figcaption className="rs-text-meta">
								{[v.judul, v.ket].filter(Boolean).join(". ")}
							</figcaption>
						)}
					</figure>
				))}
			{lain.length > 0 && (
				<div className="k-situs-foto">
					{lain.map((f) => (
						<img key={f.media.id} src={f.media.url} alt={f.alt} />
					))}
				</div>
			)}
		</div>
	);
}

export const Diubah = ({ diubah }) =>
	diubah && (
		<p className="rs-text-meta text-[var(--rs-ink-muted)]">
			{`Terakhir diubah ${diubah.oleh}, ${waktuPenuh(diubah.waktu)}`}
		</p>
	);

/** Menahan perpindahan halaman selama ada perubahan. Mengembalikan dialog dan fungsi pelepasnya. */
export function useJagaKeluar(kotor, kembali) {
	const [lanjut, setLanjut] = React.useState(null);
	const ref = React.useRef(kotor);
	ref.current = kotor;
	React.useEffect(() => {
		perute.penjaga = (teruskan) => {
			if (ref.current && teruskan) setLanjut(() => teruskan);
			return ref.current;
		};
		return () => {
			perute.penjaga = null;
		};
	}, []);
	useKembali(kotor, () => setLanjut(() => kembali));
	const lepas = () => {
		perute.penjaga = null;
	};
	return {
		lepas,
		dialog: (
			<Dialog
				open={lanjut !== null}
				onOpenChange={(b) => !b && setLanjut(null)}
				title="Buang perubahan?"
				description="Perubahan yang belum disimpan akan hilang."
				cancelLabel="Lanjut mengedit"
				confirmLabel="Buang"
				confirmTone="danger"
				onConfirm={() => {
					lepas();
					setLanjut(null);
					lanjut();
				}}
			/>
		),
	};
}

/** Suntingan satu bagian website: diubah dulu di layar, lalu ditampilkan sekaligus setelah konfirmasi. */
export function useSuntingan(asal, kembali) {
	const [nilai, setNilai] = React.useState(null);
	const kotor =
		nilai !== null && JSON.stringify(nilai) !== JSON.stringify(asal);
	return {
		nilai: nilai ?? asal,
		ubah: setNilai,
		kotor,
		batal: () => setNilai(null),
		jaga: useJagaKeluar(kotor, kembali),
	};
}

/** Status satu lembar (tur foto atau bagian informasi) beserta aksi simpan, terbit, dan tariknya. */
export function KendaliTerbit({
	s,
	nama,
	segar,
	status,
	diubah,
	halangan,
	susun,
}) {
	const [tanya, setTanya] = React.useState(null);
	const simpan = useAksi(trpc.situs.simpanLembar, segar);
	const terbit = status === "TERBIT";
	async function kirim(statusBaru, pesan) {
		if (
			await simpan.jalan(
				{ nama, isi: susun(s.nilai), status: statusBaru },
				pesan,
			)
		)
			s.batal();
		setTanya(null);
	}
	const TANYA = {
		terbit: {
			title: terbit ? "Perbarui di website?" : "Terbitkan ke website?",
			description: "Perubahannya langsung terlihat oleh pengunjung.",
			confirmLabel: terbit ? "Perbarui" : "Terbitkan",
			onConfirm: () =>
				kirim(
					"TERBIT",
					terbit
						? "Perubahannya sudah tayang di website!"
						: "Tayang di website!",
				),
		},
		tarik: {
			title: "Tarik dari website?",
			description:
				"Bagian ini berhenti tampil. Isinya tetap tersimpan dan bisa diterbitkan lagi.",
			confirmLabel: "Tarik",
			onConfirm: () => kirim("DITARIK", "Sudah ditarik dari website."),
		},
	};
	return (
		<>
			<div className="k-situs-baris">
				<div className="min-w-0 flex-1">
					<p className="rs-text-item">
						<StatusDot {...STATUS[status]} />
					</p>
					<Diubah diubah={diubah} />
				</div>
				{!terbit && !s.kotor && (
					<Button
						size="sm"
						variant="primary"
						disabled={Boolean(halangan)}
						onClick={() => setTanya("terbit")}
					>
						Terbitkan
					</Button>
				)}
				{terbit && !s.kotor && (
					<ActionMenu
						label="Aksi lain"
						items={[
							{
								label: "Tarik dari website",
								tone: "danger",
								onSelect: () => setTanya("tarik"),
							},
						]}
					/>
				)}
			</div>
			{halangan && (
				<p className="rs-text-meta text-[var(--rs-danger-ink)]" role="status">
					{halangan}
				</p>
			)}
			{s.kotor && (
				<div
					className="k-lapis k-situs-simpan"
					role="group"
					aria-label="Perubahan belum disimpan"
				>
					<Button size="sm" variant="ghost" onClick={s.batal}>
						Batalkan
					</Button>
					{!terbit && (
						<Button
							size="sm"
							variant="secondary"
							loading={simpan.tunggu && !tanya}
							onClick={() => kirim(undefined, "Draf disimpan.")}
						>
							Simpan draf
						</Button>
					)}
					<Button
						size="sm"
						variant="primary"
						disabled={Boolean(halangan)}
						onClick={() => setTanya("terbit")}
					>
						{terbit ? "Perbarui" : "Terbitkan"}
					</Button>
				</div>
			)}
			{["terbit", "tarik"].map((jenis) => (
				<Dialog
					key={jenis}
					open={tanya === jenis}
					onOpenChange={(b) => !b && setTanya(null)}
					confirmLoading={simpan.tunggu}
					{...TANYA[jenis]}
				/>
			))}
			{s.jaga.dialog}
		</>
	);
}
