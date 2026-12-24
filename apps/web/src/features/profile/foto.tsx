"use client";

import { Camera, ImageSquare, Trash } from "@phosphor-icons/react";
import { Avatar } from "@resora/ui/components/avatar";
import { Button } from "@resora/ui/components/button";
import { Sheet } from "@resora/ui/components/sheet";
import * as React from "react";
import { notify } from "@/lib/notify";

const SISI = 320;

const jepit = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

interface Titik {
	x: number;
	y: number;
}

/** Tombol panah menggeser foto 12 piksel. */
const PANAH: Record<string, [number, number] | undefined> = {
	ArrowLeft: [12, 0],
	ArrowRight: [-12, 0],
	ArrowUp: [0, 12],
	ArrowDown: [0, -12],
};

function AturFoto({
	gambar,
	nama,
	onTutup,
	onPakai,
	tunggu,
}: {
	gambar: HTMLImageElement | null;
	nama: string;
	onTutup: () => void;
	onPakai: (url: string) => void;
	tunggu?: boolean;
}) {
	const bingkai = React.useRef<HTMLDivElement>(null);
	const seret = React.useRef<[number, number] | null>(null);
	const [sisi, setSisi] = React.useState(288);
	const [zoom, setZoom] = React.useState(1);
	const [pusat, setPusat] = React.useState({ x: 0.5, y: 0.5 });
	React.useEffect(() => {
		setZoom(1);
		setPusat({ x: 0.5, y: 0.5 });
	}, [gambar]);
	React.useLayoutEffect(() => {
		if (bingkai.current) setSisi(bingkai.current.clientWidth);
	});
	const skala = gambar
		? (sisi / Math.min(gambar.width, gambar.height)) * zoom
		: 1;
	const [w, t] = gambar
		? [gambar.width * skala, gambar.height * skala]
		: [0, 0];
	// Pusat dijaga supaya bingkai selalu terisi.
	const batasi = (p: Titik, sk = skala) => {
		if (!gambar) return p;
		const [sx, sy] = [
			sisi / 2 / (gambar.width * sk),
			sisi / 2 / (gambar.height * sk),
		];
		return { x: jepit(p.x, sx, 1 - sx), y: jepit(p.y, sy, 1 - sy) };
	};
	const kini = gambar ? batasi(pusat) : pusat;
	const kiri = sisi / 2 - kini.x * w;
	const atas = sisi / 2 - kini.y * t;
	const geser = (dx: number, dy: number) =>
		setPusat(batasi({ x: kini.x - dx / w, y: kini.y - dy / t }));
	const pakai = () => {
		const kanvas = document.createElement("canvas");
		kanvas.width = kanvas.height = SISI;
		const c = kanvas.getContext("2d");
		if (!c || !gambar) return;
		c.fillStyle = "#fff";
		c.fillRect(0, 0, SISI, SISI);
		c.imageSmoothingQuality = "high";
		const k = SISI / sisi;
		c.drawImage(gambar, kiri * k, atas * k, w * k, t * k);
		onPakai(kanvas.toDataURL("image/jpeg", 0.82));
	};
	return (
		<Sheet
			open={Boolean(gambar)}
			onOpenChange={(buka) => {
				if (!buka) onTutup();
			}}
			side="compact"
			tanpaJaga
			title="Atur foto"
			footer={
				<>
					<Button variant="secondary" onClick={onTutup}>
						Batal
					</Button>
					<Button variant="primary" loading={tunggu} onClick={pakai}>
						Pakai foto
					</Button>
				</>
			}
		>
			{gambar && (
				<div className="flex flex-col gap-4">
					{/** biome-ignore lint/a11y/useSemanticElements: elemen bawaan membawa gaya dan perilaku lain; tampilan harus sama dengan desain */}
					<div
						ref={bingkai}
						className="k-pp-bingkai"
						role="group"
						// biome-ignore lint/a11y/noNoninteractiveTabindex: digeser atau digulir dengan tombol panah
						tabIndex={0}
						aria-label={`Letak foto ${nama}. Geser dengan tombol panah.`}
						onPointerDown={(e) => {
							seret.current = [e.clientX, e.clientY];
							e.currentTarget.setPointerCapture(e.pointerId);
						}}
						onPointerMove={(e) => {
							if (!seret.current) return;
							geser(e.clientX - seret.current[0], e.clientY - seret.current[1]);
							seret.current = [e.clientX, e.clientY];
						}}
						onPointerUp={() => {
							seret.current = null;
						}}
						onPointerCancel={() => {
							seret.current = null;
						}}
						onKeyDown={(e) => {
							const arah = PANAH[e.key];
							if (!arah) return;
							e.preventDefault();
							geser(...arah);
						}}
					>
						<img
							src={gambar.src}
							alt=""
							draggable={false}
							style={{
								width: w,
								height: t,
								transform: `translate(${kiri}px, ${atas}px)`,
							}}
						/>
					</div>
					<label className="grid gap-1.5">
						<span className="rs-text-label text-[var(--rs-ink-muted)]">
							Perbesar
						</span>
						<input
							type="range"
							className="k-pp-zoom"
							min={1}
							max={3}
							step={0.01}
							value={zoom}
							onChange={(e) => setZoom(Number(e.target.value))}
						/>
					</label>
				</div>
			)}
		</Sheet>
	);
}

/** onSimpan(foto): data URL, atau null untuk menghapus. Mengembalikan false bila gagal supaya lembarnya tetap terbuka. */
export function FotoProfil({
	nama,
	foto,
	tunggu,
	tegak,
	onSimpan,
}: {
	nama: string;
	foto: string | null;
	tunggu?: boolean;
	/** Foto besar di atas, tombol berjajar di bawah. */
	tegak?: boolean;
	onSimpan: (foto: string | null) => unknown;
}) {
	const masukan = React.useRef<HTMLInputElement>(null);
	const [gambar, setGambar] = React.useState<HTMLImageElement | null>(null);
	const pilih = async (e: React.ChangeEvent<HTMLInputElement>) => {
		const berkas = e.target.files?.[0];
		e.target.value = "";
		if (!berkas) return;
		const img = new Image();
		img.src = URL.createObjectURL(berkas);
		try {
			await img.decode();
			setGambar(img);
		} catch {
			URL.revokeObjectURL(img.src);
			notify.error("Ini kayaknya bukan gambar. Coba berkas lain, ya.");
		}
	};
	const tutup = () => {
		if (gambar) URL.revokeObjectURL(gambar.src);
		setGambar(null);
	};
	return (
		<div className={tegak ? "k-pp-tegak" : "k-pp p-3"}>
			<Avatar name={nama} foto={foto} />
			<div className="min-w-0 flex-1">
				<p className="rs-text-meta text-[var(--rs-ink-muted)]">
					{foto
						? "Tampil di kartu identitas, inDorm, dan daftar anggota."
						: "Belum ada foto, jadi inisialmu dulu yang mejeng."}
				</p>
				<div className="k-pp-tombol">
					<Button
						type="button"
						variant={tegak ? "primary" : "secondary"}
						size={tegak ? "md" : "sm"}
						leadingIcon={<ImageSquare size={16} weight="bold" />}
						data-testid="foto-pilih"
						onClick={() => masukan.current?.click()}
					>
						{foto ? "Ganti foto" : "Unggah foto"}
					</Button>
					{foto && (
						<Button
							type="button"
							variant="ghost"
							size={tegak ? "md" : "sm"}
							leadingIcon={<Trash size={16} weight="bold" />}
							loading={tunggu && !gambar}
							onClick={() => onSimpan(null)}
						>
							Hapus
						</Button>
					)}
				</div>
				<input
					ref={masukan}
					type="file"
					accept="image/*"
					hidden
					data-testid="foto-berkas"
					onChange={pilih}
				/>
			</div>
			<AturFoto
				gambar={gambar}
				nama={nama}
				tunggu={tunggu}
				onTutup={tutup}
				onPakai={async (url) => {
					if ((await onSimpan(url)) !== false) tutup();
				}}
			/>
		</div>
	);
}

/** Foto yang bisa ditekan untuk membuka lembar ganti dan hapus foto. */
export function TombolFoto({
	nama,
	foto,
	tunggu,
	onSimpan,
}: {
	nama: string;
	foto: string | null;
	tunggu?: boolean;
	onSimpan: (foto: string | null) => Promise<boolean>;
}) {
	const [buka, setBuka] = React.useState(false);
	return (
		<>
			<button
				type="button"
				className="k-foto-tombol"
				aria-label={foto ? "Ubah foto profil" : "Pasang foto profil"}
				data-testid="foto-ubah"
				onClick={() => setBuka(true)}
			>
				<Avatar name={nama} foto={foto} />
				<span aria-hidden="true">
					<Camera size={16} weight="fill" />
				</span>
			</button>
			<Sheet
				open={buka}
				onOpenChange={setBuka}
				side="compact"
				title="Foto profil"
			>
				<FotoProfil
					tegak
					nama={nama}
					foto={foto}
					tunggu={tunggu}
					onSimpan={async (baru) => {
						const beres = await onSimpan(baru);
						if (beres) setBuka(false);
						return beres;
					}}
				/>
			</Sheet>
		</>
	);
}
