"use client";

import { ArrowsClockwise, DownloadSimple, X } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Sheet } from "@resora/ui/components/sheet";
import { usePathname } from "next/navigation";
import * as React from "react";
import {
	useNotifikasiAplikasi,
	useTawaranNotifikasi,
} from "@/components/notifikasi";
import { getar } from "@/lib/getar";
import { pasangPendengarAplikasi, ubahPwa, usePwa } from "@/lib/pwa";
import { queryClient } from "@/utils/trpc";

const KUNCI_TAWARAN_PASANG = "resora-tawaran-pasang";

/** Ikon garis seukuran Phosphor untuk bentuk yang tidak ada di paketnya. */
const ikonGaris = (jalur: string) =>
	function Ikon({ size = 20 }) {
		return (
			<svg
				viewBox="0 0 24 24"
				width={size}
				height={size}
				fill="none"
				stroke="currentColor"
				strokeWidth={1.9}
				strokeLinecap="round"
				strokeLinejoin="round"
				aria-hidden="true"
			>
				<path d={jalur} />
			</svg>
		);
	};

const IkonPonsel = ikonGaris(
	"M8 2.8h8a2 2 0 0 1 2 2v14.4a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4.8a2 2 0 0 1 2-2ZM10.5 18h3",
);

const IkonLuring = ikonGaris(
	"M3 3l18 18M5 12.6a10 10 0 0 1 4-2.4M8.4 16a5 5 0 0 1 6-.8M2 8.8a15 15 0 0 1 4-2.6M10.7 5.1A15 15 0 0 1 22 8.8M16.4 10.9a10 10 0 0 1 2.6 1.7M12 19.6h.01",
);

/** Pasang aplikasi. Tanpa dukungan otomatis, tampilkan langkah sesuai perangkat. */
function usePasang() {
	const pwa = usePwa();
	const [petunjuk, setPetunjuk] = React.useState(false);
	const pasang = async () => {
		if (!pwa.ajakan) return setPetunjuk(true);
		const ajakan = pwa.ajakan;
		await ajakan.prompt();
		await ajakan.userChoice;
		ubahPwa({ ajakan: null });
	};
	const langkah = pwa.ios
		? [
				"Buka halaman ini di Safari.",
				"Ketuk tombol Bagikan di bilah bawah.",
				"Pilih Tambah ke Layar Utama, lalu Tambah.",
			]
		: [
				"Buka menu browser di pojok kanan atas.",
				"Pilih Instal aplikasi atau Tambahkan ke layar utama.",
				"Ikuti konfirmasi dari browser.",
			];
	const lembar = (
		<Sheet
			open={petunjuk}
			onOpenChange={setPetunjuk}
			side="compact"
			title="Pasang RESORA"
			description={"Tiga langkah di perangkat ini."}
			footer={
				<Button variant="primary" onClick={() => setPetunjuk(false)}>
					Mengerti
				</Button>
			}
		>
			<ol className="flex flex-col gap-3">
				{langkah.map((teks, i) => (
					<li key={teks} className="flex items-start gap-3">
						<span
							aria-hidden="true"
							className="rs-text-action rs-tabular grid size-8 shrink-0 place-items-center rounded-rs-full bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]"
						>
							{i + 1}
						</span>
						<span className="rs-text-support pt-1 text-[var(--rs-ink)]">
							{teks}
						</span>
					</li>
				))}
			</ol>
		</Sheet>
	);
	return { ...pwa, pasang, lembar };
}

/** Tarik ke bawah di puncak halaman untuk memuat ulang data. */
function TarikMuat() {
	const ref = React.useRef<HTMLDivElement>(null);
	React.useEffect(() => {
		const elemen = ref.current;
		if (!elemen) return;
		const AMBANG = 84;
		let awal: { x: number; y: number } | null = null;
		let jarak = 0;
		const atur = (y: number, muat?: boolean) => {
			elemen.style.transform = `translateY(${y - 56}px) rotate(${y * 2.4}deg)`;
			elemen.style.opacity = String(Math.min(1, y / 56));
			elemen.style.transition =
				muat === undefined ? "none" : "transform 260ms, opacity 260ms";
			elemen.dataset.muat = String(Boolean(muat));
		};
		const mulaiTarik = (event: TouchEvent) => {
			const sasaran = event.target as Element;
			const [jari] = event.touches;
			const boleh =
				event.touches.length === 1 &&
				scrollY <= 0 &&
				document.querySelector(".k-bilah-atas") &&
				!document.querySelector('[role="dialog"], [role="alertdialog"]') &&
				!sasaran.closest?.(
					'nav, [role="tablist"], .k-pita, .leaflet-container, input, textarea, dialog',
				);
			awal = boleh && jari ? { x: jari.clientX, y: jari.clientY } : null;
			jarak = 0;
		};
		const tarik = (event: TouchEvent) => {
			const [jari] = event.touches;
			if (!awal || !jari) return;
			const dy = jari.clientY - awal.y;
			if (scrollY > 0 || Math.abs(jari.clientX - awal.x) > Math.max(24, dy)) {
				awal = null;
				return atur(0, false);
			}
			const sebelum = jarak;
			jarak = Math.min(120, Math.max(0, dy * 0.5));
			if (jarak >= AMBANG && sebelum < AMBANG) getar(12);
			if (jarak > 4) atur(jarak);
		};
		const lepas = async () => {
			if (!awal) return;
			awal = null;
			if (jarak < AMBANG) return atur(0, false);
			atur(72, true);
			await Promise.all([
				queryClient.invalidateQueries(),
				new Promise((r) => setTimeout(r, 650)),
			]);
			atur(0, false);
		};
		addEventListener("touchstart", mulaiTarik, { passive: true });
		addEventListener("touchmove", tarik, { passive: true });
		addEventListener("touchend", lepas);
		addEventListener("touchcancel", lepas);
		return () => {
			removeEventListener("touchstart", mulaiTarik);
			removeEventListener("touchmove", tarik);
			removeEventListener("touchend", lepas);
			removeEventListener("touchcancel", lepas);
		};
	}, []);
	return (
		<div ref={ref} className="k-tarik k-lapis" aria-hidden="true">
			<ArrowsClockwise size={20} weight="bold" />
		</div>
	);
}

/** Lapisan tingkat aplikasi: status luring, versi baru, notifikasi, dan tawaran pasang. */
export function PwaLapisan() {
	React.useEffect(pasangPendengarAplikasi, []);
	useNotifikasiAplikasi();
	const tawaranNotifikasi = useTawaranNotifikasi();
	const { luring, versiBaru, ajakan, terpasang, pasang, lembar } = usePasang();
	const pathname = usePathname();
	const [ditolak, setDitolak] = React.useState(true);
	React.useEffect(() => {
		document.documentElement.dataset.gulir = "diam";
	}, [pathname]);
	React.useEffect(() => {
		setDitolak(localStorage.getItem(KUNCI_TAWARAN_PASANG) === "tutup");
	}, []);
	const tutup = () => {
		localStorage.setItem(KUNCI_TAWARAN_PASANG, "tutup");
		setDitolak(true);
	};
	const kabar = versiBaru
		? {
				judul: "Versi baru siap",
				isi: "Lebih segar dari kopi pagimu. Muat ulang, yuk.",
				aksi: "Muat ulang",
				lakukan: () => {
					navigator.serviceWorker.addEventListener(
						"controllerchange",
						() => location.reload(),
						{ once: true },
					);
					versiBaru.postMessage("pakai-sekarang");
				},
				batal: () => ubahPwa({ versiBaru: null }),
			}
		: ajakan && !terpasang && !ditolak && pathname === "/beranda"
			? {
					judul: "Pasang RESORA",
					isi: "Buka langsung dari layar utama, bahkan tanpa internet.",
					aksi: "Pasang",
					lakukan: pasang,
					batal: tutup,
				}
			: tawaranNotifikasi;
	return (
		<>
			<TarikMuat />
			{luring && (
				<div role="status" className="k-luring k-lapis">
					<IkonLuring size={18} />
					Sedang luring
				</div>
			)}
			{kabar && (
				<section role="status" className="k-kabar k-lapis">
					<p>
						<strong className="rs-text-item block">{kabar.judul}</strong>
						<span className="rs-text-meta block text-[var(--rs-ink-muted)]">
							{kabar.isi}
						</span>
					</p>
					<Button variant="primary" size="sm" onClick={kabar.lakukan}>
						{kabar.aksi}
					</Button>
					<button
						type="button"
						aria-label="Tutup"
						onClick={kabar.batal}
						className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-rs-full text-[var(--rs-ink-muted)]"
					>
						<X size={18} weight="bold" />
					</button>
				</section>
			)}
			{lembar}
		</>
	);
}

/** Baris "Aplikasi di perangkat ini" di Profil. */
export function KartuPasang() {
	const { terpasang, didukung, pasang, lembar } = usePasang();
	return (
		<>
			<div className="flex items-center gap-3">
				<span
					aria-hidden="true"
					className="k-baris-ikon inline-flex size-10 shrink-0 items-center justify-center rounded-rs-md bg-[var(--rs-row-tile-bg)] text-[var(--rs-row-tile-fg)]"
				>
					<IkonPonsel size={20} />
				</span>
				<div className="min-w-0 flex-1">
					<p className="rs-text-item text-[var(--rs-ink)]">Aplikasi RESORA</p>
					<p className="rs-text-meta mt-0.5 text-[var(--rs-ink-muted)]">
						{terpasang
							? "Sudah terpasang dan bisa dibuka saat luring."
							: didukung
								? null
								: "Pemasangan butuh server lokal."}
					</p>
				</div>
				{!terpasang && (
					<Button
						variant="secondary"
						size="sm"
						leadingIcon={<DownloadSimple size={16} weight="bold" />}
						onClick={pasang}
					>
						Pasang
					</Button>
				)}
			</div>
			{lembar}
		</>
	);
}
