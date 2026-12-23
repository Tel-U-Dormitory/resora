"use client";

import { QrCode } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import * as React from "react";
import { NavIcon } from "@/components/nav-icon";
import { useRouter } from "@/lib/navigasi";
import { tanggalWib } from "@/lib/tanggal";

const JEDA = 5000;

const PAPAN = "/assets/dashboard-resora-asset.webp";

const GALIH = (pose) => `/assets/galih-${pose}.webp`;

const HP = "(max-width: 767px)";

const PER_LAYAR = 12;

const sisaHari = (tanggal, kini) =>
	Math.round(
		(new Date(`${tanggal}T00:00:00+07:00`) -
			new Date(`${tanggalWib(kini)}T00:00:00+07:00`)) /
			86_400_000,
	);

const jamWib = (waktu) =>
	Number(
		waktu.toLocaleString("en-GB", {
			hour: "2-digit",
			hourCycle: "h23",
			timeZone: "Asia/Jakarta",
		}),
	);

/**
 * Menyusun slide dari keadaan saat ini, yang paling mendesak lebih dulu. Paling banyak lima.
 * Pukul 22.00-06.00 hanya ajakan istirahat, ditambah tugas yang tenggatnya hari ini atau besok (H-1).
 */
export function susunBanner({
	kini,
	nama,
	bolehScan,
	belumScan,
	tugas,
	nilai,
	kamar,
	berikut,
	jam,
	hari,
	chips,
	periode,
}) {
	const pukul = jamWib(kini);
	const malam = pukul >= 22 || pukul < 6;
	const sisaKamar = kamar?.sisa > 0 ? sisaHari(kamar.selesai, kini) : null;
	const sisaNilai = nilai?.tenggat ? sisaHari(nilai.tenggat, kini) : null;
	const mepet = (sisa) => sisa === 0 || sisa === 1;
	const tenggat = (sisa) => (sisa === 0 ? "Tenggat hari ini" : "Tenggat besok");
	const lain = tugas.filter(
		(t) =>
			!/^(scan|eval)-/.test(t.id) && !(t.id === "kebersihan" && sisaKamar <= 3),
	);
	const slide = [
		malam && {
			id: "malam",
			suasana: "malam",
			gambar: GALIH("lelah"),
			eyebrow: "Waktunya istirahat",
			judul: `Sudah malam, ${nama}.\nTidur dulu, yuk.`,
			isi: "Galih saja sudah menguap tiga kali. Tugasnya nggak ke mana-mana, kok.",
		},
		belumScan[0] && {
			id: "scan",
			hidup: true,
			gambar: GALIH("ajak"),
			eyebrow: "Berlangsung",
			judul: `Psst, ${nama}.\nJangan lupa scan hadir!`,
			isi: `Sampai ${jam(belumScan[0].endsAt)} WIB · ${belumScan[0].title}`,
			chips,
			aksi: { label: "Scan hadir", href: "/scan", scan: true },
		},
		nilai &&
			(!malam || mepet(sisaNilai)) && {
				id: "nilai",
				gambar: PAPAN,
				latar: true,
				gambarHp: GALIH("kikuk"),
				eyebrow: mepet(sisaNilai) ? tenggat(sisaNilai) : "Belum selesai",
				judul: `${nama}, teman-temanmu\nmenunggu dinilai, nih.`,
				isi:
					nilai.jumlah > 1
						? `${nilai.jumlah} penilaian lagi. Mulai dari ${nilai.judul}, yuk.`
						: nilai.judul,
				aksi: { label: "Nilai sekarang", href: nilai.href },
			},
		sisaKamar !== null &&
			(malam ? mepet(sisaKamar) : sisaKamar <= 3) && {
				id: "kamar",
				gambar: GALIH("stop"),
				eyebrow: mepet(sisaKamar)
					? tenggat(sisaKamar)
					: sisaKamar > 0
						? `Tinggal ${sisaKamar} hari`
						: "Lewat tenggat",
				judul: `${kamar.sisa} kamar masih menunggu ketukan pintumu, ${nama}.`,
				isi: kamar.nama,
				aksi: { label: "Periksa kamar", href: "/kebersihan" },
			},
		!malam &&
			lain[0] && {
				id: "tugas",
				gambar: PAPAN,
				latar: true,
				gambarHp: GALIH("keren"),
				eyebrow: periode,
				judul: `Hai, ${nama}.\n${lain.length} tugas ${nilai || belumScan[0] ? "lain " : ""}menunggu.`,
				isi: `Mulai dari ${lain[0].title}.`,
				chips,
				aksi: { label: lain[0].actionLabel, href: lain[0].href },
			},
		!tugas.length &&
			!malam && {
				id: "beres",
				gambar: GALIH("setuju"),
				eyebrow: periode,
				judul: `Semua beres, ${nama}.\nKeren!`,
				isi: "Nggak ada tugas nyangkut. Silakan rebahan dengan tenang.",
				chips,
				aksi: bolehScan
					? { label: "Scan QR", href: "/scan", scan: true }
					: null,
			},
		!malam &&
			berikut && {
				id: "berikut",
				gambar: GALIH("ajak"),
				eyebrow: "Kegiatan berikutnya",
				judul: berikut.title,
				isi: `${hari(berikut.startsAt)}, ${jam(berikut.startsAt)} sampai ${jam(berikut.endsAt)} WIB`,
				aksi: { label: "Lihat detail", href: `/kegiatan/${berikut.id}` },
			},
	].filter(Boolean);
	return slide.slice(0, 5);
}

/** Banner berganti sendiri tiap 5 detik. Berhenti selama disentuh, disorot, atau difokuskan. */
export function Banner({ slides, aksiLain, adaLayanan }) {
	const router = useRouter();
	const [idKini, setIdKini] = React.useState(null);
	const [tahan, setTahan] = React.useState(false);
	const awal = React.useRef(null);
	const ke = Math.max(
		0,
		slides.findIndex((s) => s.id === idKini),
	);
	const kini = slides[ke];
	const banyak = slides.length > 1;
	const jalan = banyak && !tahan;
	const pindah = (arah) =>
		setIdKini(slides[(ke + arah + slides.length) % slides.length].id);
	React.useEffect(() => {
		if (!jalan) return;
		const pewaktu = setTimeout(() => pindah(1), JEDA);
		return () => clearTimeout(pewaktu);
	});
	// Tab di latar belakang tidak perlu berganti.
	React.useEffect(() => {
		const cek = () => setTahan(document.hidden);
		document.addEventListener("visibilitychange", cek);
		return () => document.removeEventListener("visibilitychange", cek);
	}, []);
	return (
		<section
			aria-label="Sambutan"
			aria-roledescription="carousel"
			data-tanpa-geser=""
			data-suasana={kini.suasana}
			className="k-panel k-panel-beranda order-1 @min-[1100px]:col-span-4 @min-[720px]:col-span-2 flex @min-[720px]:min-h-80 min-w-0 bg-[image:var(--rs-hero)] text-[var(--rs-on-hero)]"
			onPointerEnter={(e) => e.pointerType === "mouse" && setTahan(true)}
			onPointerLeave={(e) => e.pointerType === "mouse" && setTahan(false)}
			onFocus={(e) => e.target.matches(":focus-visible") && setTahan(true)}
			onBlur={() => setTahan(false)}
			onTouchStart={(e) => {
				awal.current = [e.touches[0].clientX, e.touches[0].clientY];
				setTahan(true);
			}}
			onTouchCancel={() => setTahan(false)}
			onTouchEnd={(e) => {
				setTahan(false);
				const [x, y] = awal.current ?? [0, 0];
				const dx = e.changedTouches[0].clientX - x;
				// Di HP, usapan ke kiri membuka kartu Layanan; ke kanan mengganti pesan.
				if (dx < 0 && adaLayanan && matchMedia(HP).matches) return;
				if (
					banyak &&
					Math.abs(dx) > 40 &&
					Math.abs(dx) > Math.abs(e.changedTouches[0].clientY - y)
				)
					pindah(dx < 0 ? 1 : -1);
			}}
		>
			{slides.flatMap((s) =>
				[s.gambar, s.gambarHp]
					.filter(Boolean)
					.map((src, i) => (
						<img
							key={s.id + i}
							src={src}
							alt=""
							aria-hidden="true"
							draggable={false}
							className="k-banner-galih"
							data-untuk={s.gambarHp && (i ? "sempit" : "lebar")}
							data-latar={(s.latar && !i) || undefined}
							data-kini={s === kini || undefined}
						/>
					)),
			)}
			{/* Semua slide menempati sel yang sama, jadi tinggi banner tidak berubah saat berganti. */}
			<div className="k-banner-isi">
				{slides.map((s) => (
					<div
						key={s.id}
						className="k-banner-slide"
						data-kini={s === kini || undefined}
						aria-hidden={s !== kini}
					>
						<div className="k-banner-teks space-y-2">
							<p>
								<span className="rs-text-eyebrow inline-flex items-center gap-1.5 rounded-rs-full bg-[var(--rs-hero-chip-bg)] px-2.5 py-1 backdrop-blur-md">
									{s.hidup && (
										<span
											aria-hidden="true"
											className="size-1.5 rounded-rs-full bg-[var(--rs-on-hero)] motion-safe:animate-pulse"
										/>
									)}
									{s.eyebrow}
								</span>
							</p>
							<h1 className="rs-text-hero whitespace-pre-line">{s.judul}</h1>
							<p className="rs-text-support line-clamp-3 opacity-90">{s.isi}</p>
						</div>
						{s.chips?.length > 0 && (
							<div className="k-banner-chip flex flex-wrap gap-2">
								{s.chips.map((c) => (
									<span
										key={c.key}
										className="rs-text-chip rs-tabular inline-flex items-center gap-1.5 rounded-rs-full bg-[var(--rs-hero-chip-bg)] px-3 py-1 backdrop-blur-md"
									>
										{c.icon}
										{c.label}
									</span>
								))}
							</div>
						)}
						<div className="k-banner-aksi">
							{s.aksi && (
								<Button
									variant="secondary"
									block
									leadingIcon={
										s.aksi.scan ? <QrCode size={16} weight="bold" /> : undefined
									}
									onClick={() => router.push(s.aksi.href)}
								>
									{s.aksi.label}
								</Button>
							)}
							{aksiLain && (
								<Button
									variant="secondary"
									block
									className="k-gelap"
									leadingIcon={aksiLain.icon}
									onClick={() => router.push(aksiLain.href)}
								>
									{aksiLain.label}
								</Button>
							)}
						</div>
					</div>
				))}
			</div>
		</section>
	);
}

/** Di HP: banner, lalu semua layanan sebagai ikon di kartu sebelahnya. Di layar lebar hanya banner yang tampil. */
export function RelBeranda({ layanan, children }) {
	const router = useRouter();
	const semua = layanan.flatMap((grup, g) =>
		grup.items.map((item) => ({ ...item, warna: g % 3 })),
	);
	const halaman = [];
	for (let i = 0; i < semua.length; i += PER_LAYAR)
		halaman.push(semua.slice(i, i + PER_LAYAR));
	if (!halaman.length) return children;
	return (
		<div className="k-rel" data-tanpa-geser="">
			{children}
			{halaman.map((isi, i) => (
				<section
					key={i}
					aria-label={
						halaman.length > 1 ? `Semua layanan ${i + 1}` : "Semua layanan"
					}
					className="k-rel-layanan k-kaca"
				>
					<h2 className="rs-text-title">
						{i ? "Layanan lain" : "Semua layanan"}
					</h2>
					<div className="k-petak">
						{isi.map((item) => (
							<button
								key={item.id}
								type="button"
								onClick={() => router.push(item.href)}
							>
								<span className="k-petak-ikon" data-warna={item.warna}>
									<NavIcon name={item.icon} size={24} active />
								</span>
								<span className="k-petak-nama rs-text-caption">
									{item.label}
								</span>
							</button>
						))}
					</div>
				</section>
			))}
		</div>
	);
}
