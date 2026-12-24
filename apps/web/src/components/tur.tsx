"use client";

import { CheckCircle, X } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { useKembali } from "@resora/ui/hooks/use-kembali";
import { isLiteModeActive, prefersReducedMotion } from "@resora/ui/motion";
import * as React from "react";
import { createPortal } from "react-dom";
import { perute } from "@/lib/navigasi";
import type { ResolvedAccess } from "@/lib/rbac";
import type { LangkahTur } from "@/lib/whats-new";
import { RILIS, TUR, VERSI_APP } from "@/lib/whats-new";

/** Letak sasaran di layar beserta lengkung sudutnya. */
interface Kotak {
	left: number;
	top: number;
	right: number;
	bottom: number;
	width: number;
	height: number;
	sudut: number;
}

type LangkahTampil = LangkahTur & { tur: string; pembaruan: boolean };

// ---------- Ingatan per akun di perangkat ini ----------
const lebihBaru = (a: string, b: string | null | undefined) => {
	const angka = (versi: string) => versi.split(".").map(Number);
	const x = angka(a);
	const y = angka(b ?? "0");
	for (let i = 0; i < 3; i++)
		if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
	return false;
};

/** Rilis pertama antarmuka ini: langkah tur tanpa `sejak` dianggap ada sejak sini. */
const VERSI_AWAL = "3.1.0";

const kunciRilis = (userId: string) => `resora-rilis:${userId}`;

const kunciTur = (userId: string) => `resora-tur:${userId}`;

const rilisTerlihat = (userId: string) =>
	localStorage.getItem(kunciRilis(userId));

const turTerlihat = (userId: string): Record<string, string> => {
	try {
		return JSON.parse(localStorage.getItem(kunciTur(userId)) ?? "{}");
	} catch {
		return {};
	}
};

const tandaiTur = (userId: string, id: readonly string[]) =>
	localStorage.setItem(
		kunciTur(userId),
		JSON.stringify({
			...turTerlihat(userId),
			...Object.fromEntries(id.map((x) => [x, VERSI_APP])),
		}),
	);

let diminta = false;

/** Mengulang dari Profil: semua tur dianggap belum pernah dilihat, dimulai dari layar utama. */
export function mintaTur(beranda: string, userId: string) {
	localStorage.removeItem(kunciTur(userId));
	diminta = true;
	perute.push(beranda);
}

const cariSasaran = (pilih: string) =>
	[...document.querySelectorAll<HTMLElement>(pilih)].find((e) => {
		const r = e.getBoundingClientRect();
		return r.width > 0 && r.height > 0;
	});

/** Langkah yang belum dilihat akun ini di halaman yang sedang terbuka dan sasarannya memang tampil. */
function langkahBaru(access: ResolvedAccess, jalur: string): LangkahTampil[] {
	const lihat = turTerlihat(access.session?.userId ?? "");
	return TUR.filter((t) => t.halaman.test(jalur)).flatMap((t) => {
		const terakhir = [lihat[t.id], lihat.semua]
			.filter((versi) => versi !== undefined)
			.reduce<string | null>((a, b) => (a && !lebihBaru(b, a) ? a : b), null);
		return t
			.langkah(access)
			.filter(
				(l): l is LangkahTur =>
					Boolean(l) &&
					lebihBaru((l as LangkahTur).sejak ?? VERSI_AWAL, terakhir) &&
					Boolean(cariSasaran((l as LangkahTur).sasaran)),
			)
			.map((l) => ({ ...l, tur: t.id, pembaruan: Boolean(terakhir) }));
	});
}

/** Lapisan yang menahan halaman di belakangnya dan mengembalikan fokus setelah ditutup. */
function useTahan(aktif = true) {
	React.useEffect(() => {
		if (!aktif) return;
		const aplikasi = document.getElementById("aplikasi");
		const semula = document.activeElement as HTMLElement | null;
		if (!aplikasi) return;
		aplikasi.inert = true;
		return () => {
			aplikasi.inert = false;
			semula?.focus?.({ preventScroll: true });
		};
	}, [aktif]);
}

/** Tab berputar di dalam lapisan. */
function jagaFokus(e: React.KeyboardEvent, wadah: HTMLElement) {
	const isi = [
		...wadah.querySelectorAll<HTMLElement>("button:not([disabled])"),
	].filter((b) => b.offsetParent);
	const ujung = e.shiftKey ? isi[0] : isi.at(-1);
	if (document.activeElement !== ujung && document.activeElement !== wadah)
		return;
	e.preventDefault();
	(e.shiftKey ? isi.at(-1) : isi[0])?.focus();
}

/** Letak kartu: di samping sasaran yang tinggi, di bawah atau di atasnya, atau di puncak layar (tombol sasaran ada di bagian bawahnya). */
function letakKartu(r: Kotak | null, lebar: number, tinggi: number) {
	const JARAK = 18;
	const TEPI = 16;
	const jepit = (n: number, maks: number) =>
		Math.max(TEPI, Math.min(n, maks - TEPI));
	if (!r)
		return { left: (innerWidth - lebar) / 2, top: (innerHeight - tinggi) / 2 };
	if (
		r.height > innerHeight * 0.6 &&
		r.right + JARAK + lebar + TEPI <= innerWidth
	)
		return {
			left: r.right + JARAK,
			top: jepit(r.top + r.height / 2 - tinggi / 2, innerHeight - tinggi),
		};
	const left = jepit(r.left + r.width / 2 - lebar / 2, innerWidth - lebar);
	if (r.bottom + JARAK + tinggi + TEPI <= innerHeight)
		return { left, top: r.bottom + JARAK };
	if (r.top - JARAK - tinggi >= TEPI)
		return { left, top: r.top - JARAK - tinggi };
	return { left, top: TEPI };
}

const POSE = [
	"/assets/galih-ajak.webp",
	"/assets/galih-setuju.webp",
	"/assets/galih-tawa.webp",
	"/assets/galih-keren.webp",
];

function PanduanTur({
	access,
	langkah,
	sapa,
	onSelesai,
}: {
	access: ResolvedAccess;
	langkah: readonly LangkahTampil[];
	sapa: boolean;
	onSelesai: (id: string[]) => void;
}) {
	const [ke, setKe] = React.useState(sapa ? -1 : 0);
	const [kotak, setKotak] = React.useState<Kotak | null>(null);
	const [ukuran, setUkuran] = React.useState({ lebar: 0, tinggi: 0 });
	const [berhasil, setBerhasil] = React.useState(false);
	const kartuRef = React.useRef<HTMLDivElement>(null);
	const usap = React.useRef<number | null>(null);
	const usai = ke === langkah.length;
	const kini = langkah[ke];
	const panjang = sapa;
	const tutup = () => onSelesai(langkah.map((l) => l.tur));
	useKembali(true, tutup);
	// Tur panjang ditutup dengan ucapan selesai; tur satu halaman langsung selesai.
	const maju = () =>
		(ke === langkah.length - 1 && !panjang) || usai ? tutup() : setKe(ke + 1);
	const mundur = () => ke > 0 && setKe(ke - 1);
	useTahan(!kini?.coba);
	React.useLayoutEffect(() => {
		const sasaran = kini && cariSasaran(kini.sasaran);
		const r = sasaran?.getBoundingClientRect();
		if (
			sasaran &&
			r &&
			(r.top < 70 || r.bottom > innerHeight - 90) &&
			getComputedStyle(sasaran).position !== "fixed" &&
			!sasaran.closest(".k-nav-bawah, header, aside, .k-tombol-menu")
		)
			sasaran.scrollIntoView({
				block: "center",
				behavior:
					isLiteModeActive() || prefersReducedMotion() ? "auto" : "smooth",
			});
		const ukur = () => {
			const e = kini && cariSasaran(kini.sasaran);
			const r = e?.getBoundingClientRect();
			const baru =
				e && r
					? {
							left: r.left,
							top: r.top,
							right: r.right,
							bottom: r.bottom,
							width: r.width,
							height: r.height,
							sudut: Math.min(
								Number.parseFloat(getComputedStyle(e).borderTopLeftRadius) ||
									16,
								r.height / 2,
							),
						}
					: null;
			setKotak((lama) =>
				JSON.stringify(lama) === JSON.stringify(baru) ? lama : baru,
			);
			if (!kartuRef.current) return;
			const { offsetWidth: lebar, offsetHeight: tinggi } = kartuRef.current;
			setUkuran((lama) =>
				lama.lebar === lebar && lama.tinggi === tinggi
					? lama
					: { lebar, tinggi },
			);
		};
		ukur();
		// Tata letak bisa bergeser karena data baru masuk, halaman digulir, atau layar diputar.
		const pewaktu = setInterval(ukur, 120);
		addEventListener("resize", ukur);
		return () => {
			clearInterval(pewaktu);
			removeEventListener("resize", ukur);
		};
	}, [kini]);
	React.useEffect(() => {
		setBerhasil(false);
		kartuRef.current?.focus({ preventScroll: true });
		const kejadian = kini?.coba;
		if (!kejadian) return;
		const kena = () => setBerhasil(true);
		addEventListener(kejadian, kena);
		return () => removeEventListener(kejadian, kena);
	}, [ke]);
	const tombol = (e: React.KeyboardEvent) => {
		if (e.key === "Tab" && kartuRef.current)
			return jagaFokus(e, kartuRef.current);
		if (e.key === "Escape") tutup();
		else if (ke >= 0 && e.key === "ArrowRight") maju();
		else if (e.key === "ArrowLeft") mundur();
		else return;
		e.preventDefault();
	};
	const PAD = 6;
	const lubang = kotak && {
		left: kotak.left - PAD,
		top: kotak.top - PAD,
		width: kotak.width + PAD * 2,
		height: kotak.height + PAD * 2,
	};
	// Pada langkah yang dipraktikkan, sasaran dilubangi supaya bisa disentuh.
	const potong =
		kini?.coba &&
		lubang &&
		`polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${lubang.left}px ${lubang.top}px, ${lubang.left + lubang.width}px ${lubang.top}px, ${lubang.left + lubang.width}px ${lubang.top + lubang.height}px, ${lubang.left}px ${lubang.top + lubang.height}px, ${lubang.left}px ${lubang.top}px)`;
	const nama = access.displayName.split(" ")[0];
	const sapaan = ke < 0 || usai;
	return createPortal(
		// biome-ignore lint/a11y/noStaticElementInteractions: hanya menangkap peristiwa dari kontrol di dalamnya
		<div className="k-tur" onKeyDown={tombol}>
			<div className="k-tur-tirai" style={{ clipPath: potong || undefined }}>
				<div
					aria-hidden="true"
					className="k-tur-sorot"
					data-sapa={!kotak}
					style={
						kotak
							? { ...lubang, borderRadius: kotak.sudut + PAD }
							: {
									left: innerWidth / 2,
									top: innerHeight / 2,
									width: 0,
									height: 0,
								}
					}
				/>
			</div>
			{kini?.gerak && kotak && !berhasil && (
				<i
					key={`gerak-${ke}`}
					aria-hidden="true"
					className="k-tur-jari"
					data-gerak={kini.gerak}
					style={{
						left:
							kotak.left + kotak.width * (kini.gerak === "kiri" ? 0.72 : 0.5),
						top: kotak.top + kotak.height / 2,
					}}
				/>
			)}
			<div
				ref={kartuRef}
				tabIndex={-1}
				role="dialog"
				aria-modal="true"
				aria-labelledby="tur-judul"
				aria-describedby="tur-isi"
				className="k-tur-kartu rs-glass-thick"
				data-sapa={sapaan}
				style={letakKartu(kotak, ukuran.lebar, ukuran.tinggi)}
				onTouchStart={(e) => (usap.current = e.touches[0].clientX)}
				onTouchEnd={(e) => {
					const dx = e.changedTouches[0].clientX - (usap.current ?? 0);
					if (Math.abs(dx) > 48 && ke >= 0) dx < 0 ? maju() : mundur();
				}}
			>
				{sapaan ? (
					<div key={ke} className="k-tur-isi k-tur-isi-sapa">
						<img
							src={
								usai ? "/assets/galih-keren.webp" : "/assets/galih-ajak.webp"
							}
							alt=""
							className="k-tur-maskot"
						/>
						<h2 id="tur-judul" className="rs-text-section text-[var(--rs-ink)]">
							{usai ? `Siap, ${nama}!` : `Hai, ${nama}!`}
						</h2>
						<p
							id="tur-isi"
							className="rs-text-support text-[var(--rs-ink-muted)]"
						>
							{usai
								? "Tiap halaman punya tur singkat waktu pertama kamu buka. Janji, singkat."
								: `Aku Galih! Kuajak keliling sebentar, cuma ${langkah.length} langkah.`}
						</p>
						<div className="mt-2 grid w-full gap-2">
							<span className="contents">
								<Button variant="primary" block onClick={maju}>
									{usai ? "Mulai pakai" : "Mulai tur"}
								</Button>
							</span>
							{!usai && (
								<Button
									variant="ghost"
									block
									onClick={() => onSelesai(["semua"])}
								>
									Lewati semua tur
								</Button>
							)}
						</div>
					</div>
				) : (
					<div key={ke} className="k-tur-isi">
						<div className="k-tur-kepala">
							<img
								src={POSE[ke % POSE.length]}
								alt=""
								className="k-tur-galih"
							/>
							<div className="min-w-0 flex-1">
								{kini.pembaruan && (
									<span className="k-tur-baru rs-text-caption">Baru</span>
								)}
								<h2
									id="tur-judul"
									className="rs-text-card-title text-[var(--rs-ink)]"
								>
									{berhasil ? "Nah, jago!" : kini.judul}
								</h2>
								<p
									id="tur-isi"
									className="rs-text-support mt-1 text-[var(--rs-ink-muted)]"
									aria-live="polite"
								>
									{berhasil ? "Ketuk barisnya untuk menutup lagi." : kini.isi}
								</p>
							</div>
							<button
								type="button"
								aria-label="Tutup tur"
								onClick={tutup}
								className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-rs-full text-[var(--rs-ink-muted)]"
							>
								<X size={18} weight="bold" />
							</button>
						</div>
						<div className="flex items-center justify-between gap-2">
							{langkah.length > 1 ? (
								<span
									className="k-tur-titik"
									role="img"
									aria-label={`Langkah ${ke + 1} dari ${langkah.length}`}
								>
									{langkah.map((_l, i) => (
										<i key={i} data-kini={i === ke} />
									))}
								</span>
							) : (
								<span />
							)}
							<span className="flex gap-2">
								{ke > 0 && (
									<Button variant="ghost" size="sm" onClick={mundur}>
										Kembali
									</Button>
								)}
								<Button
									variant={kini.coba && !berhasil ? "secondary" : "primary"}
									size="sm"
									leadingIcon={
										berhasil ? (
											<CheckCircle size={16} weight="bold" />
										) : undefined
									}
									onClick={maju}
								>
									{kini.coba && !berhasil
										? "Nanti saja"
										: ke === langkah.length - 1 && !panjang
											? "Mengerti"
											: "Lanjut"}
								</Button>
							</span>
						</div>
					</div>
				)}
			</div>
		</div>,
		document.body,
	);
}

// ---------- Pesan pembaruan ----------
/** Kartu geser layar penuh di HP, kartu tengah di layar lebar. */
export function PesanRilis({
	access,
	onTutup,
}: {
	access: ResolvedAccess;
	onTutup: () => void;
}) {
	const rilis = RILIS;
	const [kartu] = React.useState(() =>
		rilis.kartu.filter(
			(k) =>
				(!k.boleh || k.boleh(access)) &&
				(!k.hanyaHp || matchMedia("(max-width: 1023px)").matches),
		),
	);
	const [ke, setKe] = React.useState(0);
	const wadah = React.useRef<HTMLDivElement>(null);
	const rel = React.useRef<HTMLDivElement>(null);
	const terakhir = ke === kartu.length - 1;
	useKembali(true, onTutup);
	useTahan();
	React.useEffect(() => wadah.current?.focus({ preventScroll: true }), []);
	const pindah = (i: number) =>
		rel.current?.scrollTo({
			left: i * rel.current.clientWidth,
			behavior:
				isLiteModeActive() || prefersReducedMotion() ? "auto" : "smooth",
		});
	return createPortal(
		<div
			ref={wadah}
			className="k-rilis"
			tabIndex={-1}
			role="dialog"
			aria-modal="true"
			aria-label={`Pembaruan RESORA ${rilis.versi}`}
			onKeyDown={(e) => {
				if (e.key === "Tab") {
					if (wadah.current) jagaFokus(e, wadah.current);
				} else if (e.key === "Escape") onTutup();
				else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
					e.preventDefault();
					pindah(
						Math.max(
							0,
							Math.min(
								kartu.length - 1,
								ke + (e.key === "ArrowRight" ? 1 : -1),
							),
						),
					);
				}
			}}
		>
			<div className="k-rilis-kotak" data-warna={kartu[ke].warna}>
				<div className="k-rilis-atas">
					<span className="rs-text-label rs-tabular k-rilis-versi">
						{`Versi ${rilis.versi}`}
					</span>
					<button type="button" className="rs-text-action" onClick={onTutup}>
						{terakhir ? "Tutup" : "Lewati"}
					</button>
				</div>
				<div
					ref={rel}
					className="k-rilis-rel"
					onScroll={(e) =>
						setKe(
							Math.max(
								0,
								Math.min(
									kartu.length - 1,
									Math.round(
										e.currentTarget.scrollLeft / e.currentTarget.clientWidth,
									),
								),
							),
						)
					}
				>
					{kartu.map((k, i) => (
						<section
							key={k.id}
							aria-hidden={i !== ke}
							data-kini={i === ke || undefined}
						>
							<div className="k-rilis-gambar">
								{k.pose ? (
									<img src={k.pose} alt="" />
								) : (
									<div dangerouslySetInnerHTML={{ __html: k.gambar ?? "" }} />
								)}
							</div>
							<div className="k-rilis-teks">
								<h2 className="rs-text-hero">{k.judul}</h2>
								<p className="rs-text-body">{k.isi}</p>
							</div>
						</section>
					))}
				</div>
				<div className="k-rilis-bawah">
					<span
						className="k-tur-titik"
						role="img"
						aria-label={`${ke + 1} dari ${kartu.length}`}
					>
						{kartu.map((k, i) => (
							<i key={k.id} data-kini={i === ke} />
						))}
					</span>
					<span className="contents">
						<Button
							variant="primary"
							onClick={() => (terakhir ? onTutup() : pindah(ke + 1))}
						>
							{terakhir ? "Mulai jelajahi" : "Lanjut"}
						</Button>
					</span>
				</div>
			</div>
		</div>,
		document.body,
	);
}

/**
 * Dipasang di kerangka aplikasi. Urutannya: pesan pembaruan sekali per versi, lalu langkah tur yang belum dilihat di halaman yang sedang dibuka.
 * Menunggu layar tenang: tidak ada lembar terbuka dan sasarannya sudah tampil.
 */
export function Tur({
	access,
	jalur,
}: {
	access: ResolvedAccess;
	jalur: string;
}) {
	const userId = access.session?.userId ?? "";
	const siap = Boolean(userId) && !access.session?.mustChangePassword;
	const [tampil, setTampil] = React.useState<
		| { jenis: "rilis" }
		| { jenis: "tur"; langkah: LangkahTampil[]; sapa: boolean }
		| null
	>(null);
	React.useEffect(() => {
		setTampil(null);
		if (!siap) return;
		let jumlah = -1;
		const periksa = () => {
			if (
				document.hidden ||
				document.querySelector(
					'[role="dialog"], [role="alertdialog"], dialog[open], .k-tur, .k-rilis',
				) ||
				document.activeElement?.matches("input, textarea")
			) {
				jumlah = -1;
				return;
			}
			if (lebihBaru(VERSI_APP, rilisTerlihat(userId)) && !diminta)
				return setTampil({ jenis: "rilis" });
			const langkah = langkahBaru(access, jalur);
			// Dua kali berturut-turut sama berarti isi halaman sudah selesai termuat.
			const [awal] = langkah;
			if (awal && langkah.length === jumlah) {
				diminta = false;
				setTampil({
					jenis: "tur",
					langkah,
					sapa: awal.tur === "utama" && !awal.pembaruan,
				});
			}
			jumlah = langkah.length;
		};
		const pewaktu = setInterval(periksa, 700);
		return () => clearInterval(pewaktu);
	}, [jalur, userId, siap]);
	if (!tampil) return null;
	if (tampil.jenis === "rilis")
		return (
			<PesanRilis
				access={access}
				onTutup={() => {
					localStorage.setItem(kunciRilis(userId), VERSI_APP);
					setTampil(null);
				}}
			/>
		);
	return (
		<PanduanTur
			key={userId + jalur}
			access={access}
			langkah={tampil.langkah}
			sapa={tampil.sapa}
			onSelesai={(id) => {
				tandaiTur(userId, id);
				setTampil(null);
			}}
		/>
	);
}
