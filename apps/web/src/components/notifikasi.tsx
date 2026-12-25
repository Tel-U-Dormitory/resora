"use client";

import {
	BellRinging,
	DownloadSimple,
	PaperPlaneTilt,
	SpeakerHigh,
} from "@phosphor-icons/react";
import type {
	NotificationMessage,
	NotificationTopic,
} from "@resora/api/modules/notification/notification.contracts";
import { Button } from "@resora/ui/components/button";
import { Sheet } from "@resora/ui/components/sheet";
import { useQuery } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import * as React from "react";
import { Sakelar } from "@/components/pola/lapor";
import { useAccess } from "@/components/providers";
import {
	aturNada,
	bunyikanNada,
	NADA,
	nadaNyala,
	siapkanNada,
} from "@/lib/nada";
import { perute } from "@/lib/navigasi";
import {
	aturTopik,
	cobaNotifikasi,
	dengarkanPekerja,
	type Kesiapan,
	kesiapan,
	matikanNotifikasi,
	nyalakanNotifikasi,
	segarkanNotifikasi,
	usePilihanNotifikasi,
} from "@/lib/notifikasi";
import { notify } from "@/lib/notify";
import { usePwa } from "@/lib/pwa";
import { queryClient, trpc } from "@/utils/trpc";

const TOPIK: { id: NotificationTopic; label: string; keterangan: string }[] = [
	{
		id: "KABAR",
		label: "Kabar",
		keterangan: "Broadcast pengurus dan pengumuman RESORA",
	},
	{
		id: "KEGIATAN",
		label: "Kegiatan",
		keterangan: "Undangan, sebentar lagi mulai, dan belum scan",
	},
	{
		id: "TUGAS",
		label: "Pengingat tugas",
		keterangan: "Penilaian, kamar, dan yang menunggu ditinjau",
	},
	{
		id: "SOROTAN",
		label: "Sorotan",
		keterangan: "Nilai keluar, izin diputuskan, dan kabar seru lainnya",
	},
];

const gagal = () =>
	notify.error(
		"Notifikasinya belum bisa diatur. Cek koneksimu, lalu coba lagi.",
	);

async function nyalakan(userId: string) {
	// Pendaftaran pertama ke layanan notifikasi peramban bisa makan belasan detik.
	const tunggu = notify.info("Lagi nyambungin perangkatmu. Tunggu, ya.", {
		duration: Number.POSITIVE_INFINITY,
	});
	try {
		if (await nyalakanNotifikasi(userId))
			notify.success("Siap! Kabar penting langsung mampir ke perangkat ini.");
		else
			notify.info("Izinnya belum diberikan. Bisa dinyalakan lagi di Profil.");
	} catch {
		gagal();
	} finally {
		notify.dismiss(tunggu);
	}
}

/** Notifikasi di dalam aplikasi, dipakai saat RESORA sedang dilihat. */
function tampilkan(pesan: NotificationMessage) {
	const buka = (alamat: string) => {
		notify.dismiss(pesan.key);
		if (alamat.startsWith("/")) perute.push(alamat);
		else window.open(alamat, "_blank", "noopener,noreferrer");
	};
	void queryClient.invalidateQueries({
		queryKey: trpc.broadcast.list.queryKey(),
	});
	void queryClient.invalidateQueries({
		queryKey: trpc.dashboard.highlights.queryKey(),
	});
	notify.message(pesan.title, {
		id: pesan.key,
		duration: 20_000,
		className: "k-notif",
		icon: (
			<img
				src={`/assets/notif/galih-${pesan.galih}.png`}
				alt=""
				className="size-11 max-w-none rounded-rs-full"
			/>
		),
		description: (
			<>
				<span className="line-clamp-3 whitespace-pre-line">{pesan.body}</span>
				<span className="mt-2 flex flex-wrap gap-2">
					<Button variant="primary" size="sm" onClick={() => buka(pesan.href)}>
						Buka
					</Button>
					{pesan.links?.map((tautan) => (
						<Button
							key={tautan.url}
							variant="secondary"
							size="sm"
							onClick={() => buka(tautan.url)}
						>
							{tautan.label}
						</Button>
					))}
				</span>
			</>
		),
	});
}

/** Pendengar tingkat aplikasi: menyegarkan pendaftaran perangkat dan menerima kabar. */
export function useNotifikasiAplikasi() {
	const userId = useAccess().access.session?.userId;
	React.useEffect(() => {
		const kendali = new AbortController();
		siapkanNada(kendali.signal);
		const lepas = dengarkanPekerja({
			tampilkan: (pesan) => {
				tampilkan(pesan);
				// Daftar kabar diambil ulang, supaya titik dan angka di ikon ikut bertambah.
				queryClient.invalidateQueries({
					queryKey: trpc.broadcast.list.queryKey(),
				});
			},
			buka: (href) => perute.push(href),
		});
		return () => {
			kendali.abort();
			lepas();
		};
	}, []);
	React.useEffect(() => {
		if (userId)
			segarkanNotifikasi(userId).catch((galat) =>
				console.warn("Notifikasi belum tersambung:", galat),
			);
	}, [userId]);
}

function useKesiapan() {
	const { ios, terpasang } = usePwa();
	const [keadaan, setKeadaan] = React.useState<Kesiapan | null>(null);
	React.useEffect(() => {
		const cek = () => setKeadaan(kesiapan({ ios, terpasang }));
		cek();
		// Izin bisa diubah di pengaturan, lalu pengguna kembali ke sini.
		document.addEventListener("visibilitychange", cek);
		return () => document.removeEventListener("visibilitychange", cek);
	}, [ios, terpasang]);
	return keadaan;
}

const kunciTawaran = (userId: string) => `resora-tawaran-notifikasi:${userId}`;

/** Tawaran di beranda. Izin peramban baru ditanyakan setelah tombolnya diketuk. */
export function useTawaranNotifikasi() {
	const userId = useAccess().access.session?.userId;
	const beranda = usePathname() === "/beranda";
	const { nyala } = usePilihanNotifikasi(userId);
	const siap = useKesiapan() === "siap";
	const [ditolak, setDitolak] = React.useState(true);
	React.useEffect(() => {
		if (userId)
			setDitolak(localStorage.getItem(kunciTawaran(userId)) === "tutup");
	}, [userId]);
	const boleh = Boolean(userId) && beranda && siap && !nyala && !ditolak;
	const { data: kunciPublik } = useQuery({
		...trpc.notification.publicKey.queryOptions(),
		enabled: boleh && process.env.NODE_ENV === "production",
		retry: false,
	});
	if (!boleh || !kunciPublik || !userId) return null;
	const tutup = () => {
		localStorage.setItem(kunciTawaran(userId), "tutup");
		setDitolak(true);
	};
	return {
		judul: "Biar Galih yang ngingetin",
		isi: "Nyalakan notifikasi untuk broadcast, tugas, dan kegiatanmu.",
		aksi: "Nyalakan",
		lakukan: async () => {
			tutup();
			await nyalakan(userId);
		},
		batal: tutup,
	};
}

const HALANGAN: Record<Exclude<Kesiapan, "siap">, string> = {
	"pasang-dulu":
		"Di iPhone dan iPad, pasang RESORA ke Layar Utama dulu, lalu nyalakan dari sana.",
	ditolak:
		"Izinnya sedang diblokir. Buka pengaturan situs atau aplikasi RESORA, izinkan notifikasi, lalu kembali ke sini.",
	"tidak-bisa": "Browser ini belum mendukung notifikasi.",
};

const LANGKAH_NADA = [
	"Unduh nadanya lewat tombol di bawah.",
	"Tekan lama ikon RESORA, buka Info aplikasi, lalu Notifikasi.",
	"Pilih kategori notifikasinya, ketuk Suara, lalu pilih nada-resora.",
];

/** Bagian "Notifikasi" di Profil. */
export function KartuNotifikasi() {
	const userId = useAccess().access.session?.userId ?? "";
	const { nyala, mati } = usePilihanNotifikasi(userId);
	const keadaan = useKesiapan();
	const [sibuk, setSibuk] = React.useState(false);
	const [nada, setNada] = React.useState(true);
	const [petunjuk, setPetunjuk] = React.useState(false);
	React.useEffect(() => setNada(nadaNyala()), []);
	const { data: kunciPublik, isSuccess } = useQuery({
		...trpc.notification.publicKey.queryOptions(),
		retry: false,
	});
	const jalankan = async (kerja: () => Promise<unknown>) => {
		if (sibuk) return;
		setSibuk(true);
		try {
			await kerja();
		} catch {
			gagal();
		} finally {
			setSibuk(false);
		}
	};
	const halangan =
		keadaan && keadaan !== "siap"
			? HALANGAN[keadaan]
			: isSuccess && !kunciPublik
				? "Server RESORA belum disiapkan untuk mengirim notifikasi."
				: null;
	const aktif = nyala && !halangan;
	return (
		<div className="px-3 py-1" data-testid="kartu-notifikasi" aria-busy={sibuk}>
			{halangan ? (
				<div className="flex items-start gap-3 py-2">
					<BellRinging
						size={20}
						aria-hidden="true"
						className="mt-0.5 shrink-0 text-[var(--rs-brand-ink)]"
					/>
					<p className="rs-text-support text-[var(--rs-ink-muted)]">
						{halangan}
					</p>
				</div>
			) : (
				<Sakelar
					id="notifikasi-perangkat"
					label="Notifikasi di perangkat ini"
					keterangan="Tetap masuk walau RESORA sedang ditutup"
					nilai={aktif}
					ubah={(ya) =>
						jalankan(() => (ya ? nyalakan(userId) : matikanNotifikasi(userId)))
					}
				/>
			)}
			{aktif &&
				TOPIK.map((topik) => (
					<Sakelar
						key={topik.id}
						id={`notifikasi-${topik.id}`}
						label={topik.label}
						keterangan={topik.keterangan}
						nilai={!mati.includes(topik.id)}
						ubah={(ya) => jalankan(() => aturTopik(userId, topik.id, ya))}
					/>
				))}
			<Sakelar
				id="nada-resora"
				label="Nada RESORA"
				keterangan="Berbunyi saat RESORA sedang terbuka"
				nilai={nada}
				ubah={(ya) => {
					aturNada(ya);
					setNada(ya);
					if (ya) void bunyikanNada({ paksa: true });
				}}
			/>
			<div className="flex flex-wrap gap-2 py-2">
				{aktif && (
					<Button
						variant="secondary"
						size="sm"
						leadingIcon={<PaperPlaneTilt size={16} weight="bold" />}
						loading={sibuk}
						onClick={() =>
							jalankan(async () => {
								if (!(await cobaNotifikasi(userId))) gagal();
							})
						}
					>
						Coba kirim
					</Button>
				)}
				<Button
					variant="secondary"
					size="sm"
					leadingIcon={<SpeakerHigh size={16} weight="bold" />}
					onClick={() => setPetunjuk(true)}
				>
					Nada di HP
				</Button>
			</div>
			<Sheet
				open={petunjuk}
				onOpenChange={setPetunjuk}
				side="compact"
				title="Pakai nada RESORA di HP"
				description="Saat RESORA ditutup, bunyinya diatur HP-mu."
				footer={
					<Button
						variant="primary"
						leadingIcon={<DownloadSimple size={18} weight="bold" />}
						onClick={() => {
							const unduh = document.createElement("a");
							unduh.href = NADA;
							unduh.download = "nada-resora.wav";
							unduh.click();
						}}
					>
						Unduh nada
					</Button>
				}
			>
				<ol className="rs-text-support flex list-decimal flex-col gap-3 pl-5 text-[var(--rs-ink)]">
					{LANGKAH_NADA.map((langkah) => (
						<li key={langkah}>{langkah}</li>
					))}
				</ol>
				<p className="rs-text-meta mt-4 text-[var(--rs-ink-muted)]">
					Untuk Android; nama menunya bisa sedikit berbeda. iPhone selalu
					memakai nada bawaannya.
				</p>
			</Sheet>
		</div>
	);
}
