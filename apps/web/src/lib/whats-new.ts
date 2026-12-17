export type ReleaseTag = "Baru" | "Peningkatan" | "Aksesibilitas";

export interface ReleaseHighlight {
	id: string;
	title: string;
	description: string;
	tag: ReleaseTag;
	icon: "sparkles" | "scan" | "menu" | "calendar" | "theme";
}

export interface ReleaseEntry {
	version: string;
	releasedAt: string;
	headline: string;
	summary: string;
	highlights: readonly ReleaseHighlight[];
}

export const CURRENT_APP_VERSION = "v2.0";
export const WHATS_NEW_STORAGE_KEY = "resora-whats-new-seen";

export const RELEASE_NOTES: readonly ReleaseEntry[] = [
	{
		version: CURRENT_APP_VERSION,
		releasedAt: "Desember 2026",
		headline: "Pembaruan antarmuka ruang kerja RESORA",
		summary:
			"Pengalaman baru yang lebih cepat, ringan, dan selaras lintas HP maupun desktop untuk seluruh pengurus asrama.",
		highlights: [
			{
				id: "liquid-glass-nav",
				title: "Lensa kaca interaktif di semua tab",
				description:
					"Tahan dan geser pada tab bawah, segmen halaman, atau rail desktop untuk berpindah menu secara mulus.",
				tag: "Baru",
				icon: "sparkles",
			},
			{
				id: "custom-quick-menu",
				title: "Menu cepat bisa diatur sendiri",
				description:
					"Pilih hingga 4 pintasan halaman favorit sesuai hak akses akun melalui tombol Atur menu.",
				tag: "Baru",
				icon: "menu",
			},
			{
				id: "theme-system-lite",
				title: "Tema Terang, Gelap, Sistem & Mode ringan",
				description:
					"Ganti tema langsung dari pusat tombol yang ditekan, atau aktifkan Mode ringan agar bebas blur dan animasi.",
				tag: "Aksesibilitas",
				icon: "theme",
			},
			{
				id: "scan-gps-recovery",
				title: "Scan QR & pemulihan lokasi satu klik",
				description:
					"Validasi akurasi GPS tepat ≤ 40 meter dengan pemulihan 1 klik dan sheet diagnosis teknis saat kendala terjadi.",
				tag: "Peningkatan",
				icon: "scan",
			},
			{
				id: "schedule-history",
				title: "Agenda kegiatan & riwayat terstruktur",
				description:
					"Cari kegiatan lebih cepat dengan kartu jadwal, penanda status ketepatan hadir, dan detail riwayat interaktif.",
				tag: "Peningkatan",
				icon: "calendar",
			},
		],
	},
];
