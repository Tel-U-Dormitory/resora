"use client";

import {
	hasPermission,
	type PermissionKey,
	type ResolvedAccess,
} from "@/lib/rbac";

interface KartuRilis {
	id: string;
	warna: string;
	judul: string;
	isi: string;
	pose?: string;
	gambar?: string;
	hanyaHp?: boolean;
	boleh?: (access: ResolvedAccess) => boolean;
}

export interface LangkahTur {
	sasaran: string;
	judul: string;
	isi: string;
	/** Versi yang memperkenalkannya; tanpa ini berarti sudah ada sejak awal. */
	sejak?: string;
	gerak?: string;
	/** Nama kejadian yang ditunggu saat pengguna mempraktikkannya. */
	coba?: string;
}

interface TurHalaman {
	id: string;
	halaman: RegExp;
	langkah: (
		access: ResolvedAccess,
	) => readonly (LangkahTur | false | null | undefined)[];
}

export const VERSI_APP = "3.0.0";

// ---------- Gambar kartu: SVG tulisan tangan, warnanya mengikuti tema ----------
const adegan = (isi: string) =>
	`<svg viewBox="0 0 320 260" fill="none" aria-hidden="true">${isi}</svg>`;

const ponsel = (x: number, y: number, isi: string) =>
	`<g transform="translate(${x} ${y})"><rect width="128" height="224" rx="24" fill="#2b1519"/><rect x="5" y="5" width="118" height="214" rx="19" fill="#fff7f4"/><clipPath id="layar"><rect x="5" y="5" width="118" height="214" rx="19"/></clipPath><g clip-path="url(#layar)">${isi}</g><rect x="48" y="11" width="32" height="7" rx="3.5" fill="#2b1519"/></g>`;

const jari = (x: number, y: number, kelas: string) =>
	`<g class="${kelas}"><circle cx="${x}" cy="${y}" r="17" fill="#d23c42" opacity=".18"/><circle cx="${x}" cy="${y}" r="9" fill="#d23c42" stroke="#fff" stroke-width="3"/></g>`;

const baris = (y: number, warna = "#ffd9c7") =>
	`<g transform="translate(14 ${y})"><rect width="100" height="30" rx="10" fill="#fff"/><circle cx="16" cy="15" r="8" fill="${warna}"/><rect x="30" y="9" width="44" height="5" rx="2.5" fill="#3a1f24"/><rect x="30" y="18" width="30" height="4" rx="2" fill="#d9c8c6"/></g>`;

const GAMBAR = {
	geserMenu: adegan(`${ponsel(
		96,
		18,
		`
        <g class="g-halaman"><rect x="14" y="30" width="100" height="62" rx="14" fill="#d23c42"/><rect x="24" y="42" width="46" height="7" rx="3.5" fill="#fff"/><rect x="24" y="55" width="34" height="5" rx="2.5" fill="#ffc9c4"/><rect x="24" y="72" width="38" height="12" rx="6" fill="#fff"/>${baris(102)}${baris(138, "#cfe8e4")}
        <g transform="translate(118 0)"><rect x="14" y="30" width="100" height="62" rx="14" fill="#1f6b75"/><rect x="24" y="42" width="52" height="7" rx="3.5" fill="#fff"/><rect x="24" y="55" width="30" height="5" rx="2.5" fill="#a9d6d2"/><g fill="#fff"><rect x="24" y="70" width="14" height="14" rx="5"/><rect x="42" y="70" width="14" height="14" rx="5" fill="#f6b73c"/><rect x="60" y="70" width="14" height="14" rx="5"/></g>${baris(102, "#cfe8e4")}${baris(138, "#f9dfa6")}</g></g>
        <rect x="14" y="182" width="100" height="28" rx="14" fill="#fff"/><rect class="g-lensa" x="18" y="186" width="34" height="20" rx="10" fill="#ffd2cf"/><g fill="#a82830"><circle cx="35" cy="196" r="4"/><circle cx="66" cy="196" r="4"/><circle cx="94" cy="196" r="4"/></g>`,
	)}
        ${jari(214, 130, "g-usap")}<g stroke="#d23c42" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M60 118 46 132l14 14"/><path d="m260 118 14 14-14 14"/></g>`),
	geserBaris: adegan(`<g transform="translate(34 40)">
        <rect width="252" height="52" rx="18" fill="#fff"/><circle cx="30" cy="26" r="14" fill="#cfe8e4"/><rect x="56" y="16" width="96" height="8" rx="4" fill="#3a1f24"/><rect x="56" y="30" width="64" height="6" rx="3" fill="#d9c8c6"/>
        <g transform="translate(0 64)"><rect x="140" width="54" height="52" rx="16" fill="#d23c42"/><g fill="#fff"><rect x="156" y="15" width="9" height="9" rx="2.5"/><rect x="169" y="15" width="9" height="9" rx="2.5"/><rect x="156" y="28" width="9" height="9" rx="2.5"/><rect x="169" y="28" width="4" height="4" rx="1"/><rect x="174" y="33" width="4" height="4" rx="1"/></g><rect x="198" width="54" height="52" rx="16" fill="#f6b73c"/><path d="m216 27 6 6 12-13" stroke="#3a1f24" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        <g class="g-baris"><rect width="252" height="52" rx="18" fill="#fff"/><circle cx="30" cy="26" r="14" fill="#ffd9c7"/><rect x="56" y="16" width="108" height="8" rx="4" fill="#3a1f24"/><rect x="56" y="30" width="72" height="6" rx="3" fill="#d9c8c6"/>${jari(214, 26, "")}</g></g>
        <g transform="translate(0 128)"><rect width="252" height="52" rx="18" fill="#fff"/><circle cx="30" cy="26" r="14" fill="#f9dfa6"/><rect x="56" y="16" width="80" height="8" rx="4" fill="#3a1f24"/><rect x="56" y="30" width="92" height="6" rx="3" fill="#d9c8c6"/></g></g>`),
	sorotan:
		adegan(`<g class="g-kiri"><rect x="38" y="66" width="120" height="142" rx="24" fill="#fff" transform="rotate(-8 98 137)"/><g transform="rotate(-8 98 137)"><circle cx="98" cy="112" r="26" fill="#cfe8e4"/><path d="M86 108h24M86 116h15" stroke="#1f6b75" stroke-width="5" stroke-linecap="round"/><rect x="62" y="154" width="72" height="8" rx="4" fill="#3a1f24"/><rect x="62" y="170" width="50" height="6" rx="3" fill="#d9c8c6"/></g></g>
        <g class="g-kanan"><rect x="140" y="44" width="136" height="164" rx="26" fill="#3a1f24"/><path d="m208 70 9.4 19 21 3-15.200 14.800 3.600 20.900-18.800-9.900-18.800 9.900 3.600-20.900-15.200-14.800 21-3z" fill="#f6b73c"/><rect x="164" y="146" width="88" height="9" rx="4.500" fill="#fff"/><rect x="164" y="163" width="60" height="6" rx="3" fill="#c9a9a6"/><rect x="164" y="180" width="88" height="16" rx="8" fill="#d23c42"/></g>
        <g fill="#f6b73c"><path d="m60 34 3.500 8.500L72 46l-8.500 3.500L60 58l-3.500-8.500L48 46l8.500-3.500z"/><path d="m288 214 2.500 6 6 2.500-6 2.500-2.500 6-2.500-6-6-2.500 6-2.500z"/></g>`),
	pengingat:
		adegan(`<rect x="30" y="52" width="260" height="150" rx="30" fill="#2a2350"/><clipPath id="malam"><rect x="30" y="52" width="260" height="150" rx="30"/></clipPath><g clip-path="url(#malam)"><path d="M30 178c50-30 96-22 132-6s86 14 128-12v50H30z" fill="#3b3270"/><g fill="#fff"><circle cx="70" cy="86" r="2.500"/><circle cx="118" cy="72" r="2"/><circle cx="170" cy="92" r="2.500"/><circle cx="150" cy="128" r="1.800"/></g></g>
        <path class="g-bulan" d="M252 92a30 30 0 1 1-36-29 24 24 0 0 0 36 29z" fill="#f6b73c"/><rect x="54" y="112" width="104" height="10" rx="5" fill="#fff"/><rect x="54" y="130" width="74" height="7" rx="3.500" fill="#a79fd6"/><rect x="54" y="152" width="66" height="22" rx="11" fill="#fff"/>
        <g transform="translate(232 62)"><rect width="16" height="5" rx="2.500" fill="#fff"/><rect x="20" width="7" height="5" rx="2.500" fill="#fff" opacity=".5"/><rect x="31" width="7" height="5" rx="2.500" fill="#fff" opacity=".5"/></g>
        <g class="g-jam"><circle cx="236" cy="190" r="34" fill="#fff"/><circle cx="236" cy="190" r="34" stroke="#d23c42" stroke-width="6"/><path d="M236 170v20l13 9" stroke="#3a1f24" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></g>`),
	momen:
		adegan(`<g transform="rotate(-5 120 130)"><rect x="48" y="34" width="150" height="186" rx="22" fill="#fff"/><circle cx="72" cy="58" r="10" fill="#f6b73c"/><rect x="90" y="54" width="58" height="8" rx="4" fill="#3a1f24"/><rect x="62" y="78" width="122" height="92" rx="14" fill="#cfe8e4"/><path d="M62 156l34-34 26 24 20-16 42 36a14 14 0 0 1-10 4H76a14 14 0 0 1-14-14z" fill="#1f6b75"/><circle cx="156" cy="100" r="10" fill="#f6b73c"/><rect x="66" y="184" width="80" height="7" rx="3.500" fill="#3a1f24"/><rect x="66" y="198" width="52" height="6" rx="3" fill="#d9c8c6"/></g>
        <g class="g-suka"><circle cx="222" cy="100" r="36" fill="#d23c42"/><path d="M222 120c-14-9-21-16-21-25a10.500 10.500 0 0 1 21-4 10.500 10.500 0 0 1 21 4c0 9-7 16-21 25z" fill="#fff"/></g>
        <g><path d="M196 164h70a18 18 0 0 1 18 18v10a18 18 0 0 1-18 18h-40l-16 14v-14h-14a18 18 0 0 1-18-18v-10a18 18 0 0 1 18-18z" fill="#3a1f24"/><g fill="#fff"><circle cx="214" cy="187" r="5"/><circle cx="231" cy="187" r="5"/><circle cx="248" cy="187" r="5"/></g></g>`),
	foto: adegan(`<rect x="86" y="24" width="148" height="212" rx="28" fill="#fff"/><path d="M86 52a28 28 0 0 1 28-28h92a28 28 0 0 1 28 28v44H86z" fill="#d23c42"/><rect x="142" y="36" width="36" height="7" rx="3.500" fill="#fff" opacity=".6"/>
        <circle cx="160" cy="96" r="42" fill="#fff"/><clipPath id="wajah"><circle cx="160" cy="96" r="36"/></clipPath><g clip-path="url(#wajah)"><rect x="120" y="56" width="80" height="80" fill="#ffd9c7"/><circle cx="160" cy="90" r="15" fill="#a9604a"/><path d="M144 88c0-14 8-20 17-20s16 7 15 19c-6-1-9-5-10-9-5 6-13 9-22 10z" fill="#3a1f24"/><path d="M130 140c0-18 13-28 30-28s30 10 30 28z" fill="#1f6b75"/></g>
        <rect x="118" y="152" width="84" height="9" rx="4.500" fill="#3a1f24"/><rect x="134" y="169" width="52" height="7" rx="3.500" fill="#d9c8c6"/><g fill="#3a1f24"><rect x="138" y="188" width="12" height="12" rx="3"/><rect x="154" y="188" width="6" height="6" rx="1.500"/><rect x="170" y="188" width="12" height="12" rx="3"/><rect x="138" y="208" width="12" height="12" rx="3"/><rect x="156" y="202" width="8" height="8" rx="2"/><rect x="170" y="210" width="6" height="6" rx="1.500"/></g>
        <g class="g-suka"><circle cx="206" cy="122" r="17" fill="#f6b73c"/><path d="M206 114v16M198 122h16" stroke="#3a1f24" stroke-width="4.500" stroke-linecap="round"/></g>`),
};

// ---------- Pesan pembaruan ----------
/** warna: nada latar kartu. boleh(access): hanya untuk yang haknya sesuai. pose: maskot Galih menggantikan SVG. */
/** Rilis yang sedang dikabarkan. */
export const RILIS: { versi: string; tanggal: string; kartu: KartuRilis[] } = {
	versi: VERSI_APP,
	tanggal: "Desember 2026",
	kartu: [
		{
			id: "sampul",
			warna: "merah",
			pose: "/assets/galih-keren.webp",
			judul: "RESORA glow up!",
			isi: "Lebih rapi, lebih cepat, dan lebih asyik diajak ngobrol.",
		},
		{
			id: "geser-menu",
			warna: "persik",
			gambar: GAMBAR.geserMenu,
			judul: "Geser, langsung pindah",
			isi: "Usap layar ke kiri atau kanan. Menu di bawah ngikut.",
			hanyaHp: true,
		},
		{
			id: "geser-baris",
			warna: "mint",
			gambar: GAMBAR.geserBaris,
			judul: "Ada yang ngumpet di balik baris",
			isi: "Geser barisnya ke kiri, tombolnya langsung nongol.",
			hanyaHp: true,
		},
		{
			id: "pengingat",
			warna: "ungu",
			gambar: GAMBAR.pengingat,
			judul: "Beranda yang perhatian",
			isi: "Tugas mendesak tampil duluan. Lewat jam 10 malam, Galih menyuruhmu tidur. Serius.",
			boleh: (a) => !hasPermission(a, "home.ditmawa"),
		},
		{
			id: "sorotan",
			warna: "emas",
			gambar: GAMBAR.sorotan,
			judul: "Sorotan khusus buat kamu",
			isi: "Nilai keluar, feedback baru, izin diputuskan. Semua kabarnya di satu tempat.",
			boleh: (a) => !hasPermission(a, "home.ditmawa"),
		},
		{
			id: "notifikasi",
			warna: "mint",
			pose: "/assets/galih-ajak.webp",
			judul: "Biar Galih yang ngingetin",
			isi: "Kabar penting mampir ke HP atau laptopmu, walau RESORA lagi ditutup. Nyalakan di Profil, ya.",
		},
		{
			id: "momen",
			warna: "persik",
			gambar: GAMBAR.momen,
			judul: "Kenalan sama inDorm",
			isi: "Berita acara ganti nama jadi inDorm. Ada foto, suka, dan komentar. Asrama rasa timeline!",
			boleh: (a) => hasPermission(a, "daily_log.access"),
		},
		{
			id: "dt-gedung",
			warna: "emas",
			pose: "/assets/galih-setuju.webp",
			judul: "Dorm Team gedungmu",
			isi: "Daftarkan, aktifkan, dan urus anggota Dorm Team di gedungmu lewat menu Dorm Team.",
			boleh: (a) => a.session?.actor === "SR",
		},
		{
			id: "izin-dt",
			warna: "persik",
			pose: "/assets/galih-ajak.webp",
			judul: "Berhalangan? Ajukan izin",
			isi: "Buka kegiatannya, pilih Ajukan izin, lalu sertakan alasan dan bukti. Keputusannya muncul di Riwayat saya.",
			boleh: (a) => hasPermission(a, "dt.portal"),
		},
		{
			id: "izin-dt-kelola",
			warna: "persik",
			pose: "/assets/galih-ajak.webp",
			judul: "Izin Dorm Team, kamu yang putuskan",
			isi: "Pengajuan izin anggota Dorm Team sekarang masuk ke tab Izin di tiap kegiatan.",
			boleh: (a) =>
				hasPermission(a, "dt.manage") && !hasPermission(a, "admin.manage"),
		},
		{
			id: "skor-dt-kelola",
			warna: "emas",
			pose: "/assets/galih-keren.webp",
			judul: "Skor Dorm Team sudah ada",
			isi: "Isi asas dan poin di tiap kegiatan. Skor dan peringkatnya langsung muncul di tab Skor.",
			boleh: (a) =>
				hasPermission(a, "dt.manage") && !hasPermission(a, "admin.manage"),
		},
		{
			id: "skor-dt-gedung",
			warna: "emas",
			pose: "/assets/galih-keren.webp",
			judul: "Skor Dorm Team gedungmu",
			isi: "Lihat skor anggota Dorm Team gedungmu per triwulan di tab Skor, menu Dorm Team.",
			boleh: (a) =>
				hasPermission(a, "dt.members") && !hasPermission(a, "dt.manage"),
		},
		{
			id: "skor-dt",
			warna: "emas",
			pose: "/assets/galih-keren.webp",
			judul: "Hadir, dapat poin",
			isi: "Skormu dari kegiatan Adaptif, Sosial, Akademik, dan Spiritual tampil di menu Dorm Team.",
			boleh: (a) => hasPermission(a, "dt.portal"),
		},
		{
			id: "leaderboard-dt",
			warna: "emas",
			pose: "/assets/galih-tawa.webp",
			judul: "Leaderboard Dorm Team",
			isi: "Lihat peringkat semua Dorm Team, lengkap dengan poin tiap asasnya, di menu Leaderboard DT.",
			// Superadmin sistem juga bisa membukanya, tetapi kabarnya untuk SR dan DT.
			boleh: (a) =>
				hasPermission(a, "dt.leaderboard") &&
				hasPermission(a, "attendance.scan"),
		},
		{
			id: "foto",
			warna: "mint",
			gambar: GAMBAR.foto,
			judul: "Pasang foto terbaikmu",
			isi: "Unggah dari Profil. Bakal tampil di kartu identitas dan daftar anggota, jadi pilih yang kece.",
		},
	],
};

// ---------- Tur ----------
/*
 * Satu entri = satu halaman. Langkah: { sasaran, judul, isi, sejak?, gerak?, coba? }.
 * sasaran tidak tampil → langkahnya dilewati, jadi tur mengikuti hak akses dan ukuran layar dengan sendirinya.
 * gerak: "samping" | "kiri" menampilkan jari yang bergeser. coba: nama kejadian yang ditunggu; pengguna mempraktikkan langsung.
 */
const BARIS =
	'[role="listitem"] button.group, [role="listitem"] [data-press], [role="listitem"] button';

export const TUR: readonly TurHalaman[] = [
	{
		id: "utama",
		halaman: /^\/(beranda|ditmawa)$/,
		langkah: (a) => {
			const boleh = (izin: PermissionKey) => hasPermission(a, izin);
			return [
				boleh("home.ditmawa")
					? {
							sasaran: '[data-testid="ditmawa-overview"] .k-panel',
							judul: "Ringkasan asrama",
							isi: "Kehadiran, penilaian, dan kondisi asrama terkumpul di sini. Semuanya hanya untuk dibaca.",
						}
					: {
							sasaran: ".k-panel-beranda",
							judul: "Yang penting duluan",
							isi: "Banner ini ganti sendiri sesuai tugas dan jam. Belum selesai baca? Tahan saja.",
						},
				boleh("home.ditmawa") && {
					sasaran: ".k-tabikon-rel",
					judul: "Rincian per bidang",
					isi: "Organisasi, kehadiran, kebersihan, dan lainnya ada di tab ini.",
				},
				{
					sasaran: ".k-rel",
					gerak: "kiri",
					judul: "Semua layanan ada di sebelah",
					isi: "Usap banner ke kiri, lalu ketuk yang kamu butuhkan.",
				},
				{
					sasaran: 'section[aria-label="Sorotan"]',
					judul: "Sorotan untukmu",
					isi: "Kabar yang sayang kalau terlewat. Sudah dibuka? Kartunya pamit sendiri.",
				},
				{
					sasaran: ".k-nav-bawah .rs-glass-nav",
					gerak: "samping",
					judul: "Geser untuk pindah",
					isi: "Ketuk ikonnya, atau usap halaman ke kiri dan kanan.",
				},
				{
					sasaran: 'aside[aria-label="Navigasi utama"]',
					judul: "Pindah halaman",
					isi: "Semua halaman yang bisa kamu buka ada di sini, sesuai peranmu.",
				},
				boleh("broadcast.read") && {
					sasaran: '[data-tab="/inbox"], [data-testid="topbar-inbox-btn"]',
					judul: "Inbox",
					isi: boleh("broadcast.manage")
						? "Kabar dari pengurus masuk ke sini. Kamu juga bisa mengirim broadcast ke seluruh SR."
						: "Kabar dari pengurus masuk ke sini. Angkanya menunjukkan yang belum dibaca.",
				},
				{
					sasaran: '[data-testid="topbar-announcement-btn"]',
					judul: "Pengumuman",
					isi: "Info tentang aplikasi: fitur baru, gangguan, dan pemeliharaan.",
				},
				{
					sasaran: ".k-tombol-menu",
					judul: boleh("quick_menu.enabled") ? "Menu cepat" : "Semua layanan",
					isi: !boleh("quick_menu.enabled")
						? "Halaman lain yang bisa kamu buka ada di sini."
						: boleh("hub.layanan")
							? "Pintasan dan semua layanan lain ada di sini. Isinya bisa kamu atur sendiri."
							: "Pintasan pilihanmu ada di sini. Isinya bisa kamu atur sendiri.",
				},
				{
					sasaran: '[data-testid="topbar-account-pill"]',
					judul: "Profil pindah ke sini",
					isi: boleh("identity_card.view")
						? "Foto, kartu identitas, tema, dan password ada di sini."
						: "Foto, tema, dan password ada di sini.",
				},
			];
		},
	},
	{
		id: "kegiatan",
		halaman: /^\/kegiatan(\/[^/]+)?$/,
		langkah: () => [
			{
				sasaran: ".k-pekan, .k-pita",
				judul: "Lompat ke tanggal",
				isi: "Titik menandai hari yang punya kegiatan. Ketuk lagi untuk menampilkan semuanya.",
			},
			{
				sasaran: '[data-testid^="agenda-item-"]',
				judul: "Buka kegiatan",
				isi: "Detail, peserta, dan kode hadir ada di dalamnya.",
			},
			{
				sasaran: ".k-kode-sesi",
				judul: "Kode hadir",
				isi: "Tampilkan QR atau bacakan kodenya. Keduanya berganti sendiri.",
			},
			{
				sasaran: ".k-tabikon-rel",
				judul: "Riwayatmu di sebelah",
				isi: "Kehadiran dan izinmu tersimpan di tab Riwayat saya.",
			},
		],
	},
	// Dipisah dari tur "kegiatan": yang sudah melihat salah satu halaman tetap mendapatkannya.
	{
		id: "kegiatan-buat",
		halaman: /^\/kegiatan$/,
		langkah: () => [
			{
				sasaran: '[data-testid="kegiatan-buat"]',
				judul: "Bikin kegiatan",
				isi: "Atur jadwal, lokasi, dan undangannya di sini.",
			},
		],
	},
	{
		id: "kegiatan-izin",
		halaman: /^\/kegiatan\/[^/]+$/,
		langkah: () => [
			{
				sasaran: '[data-testid="kegiatan-izin"]',
				judul: "Berhalangan hadir?",
				isi: "Ajukan izin dari sini, sertakan alasannya.",
			},
		],
	},
	{
		id: "kegiatan-rekap-dt",
		halaman: /^\/kegiatan\/[^/]+$/,
		langkah: (a) => [
			hasPermission(a, "dt.manage") &&
				!hasPermission(a, "events.manage_internal") && {
					sasaran: '[data-testid="kegiatan-rekap"]',
					judul: "Kehadiran Dorm Team",
					isi: "Catat atau betulkan kehadiran anggota Dorm Team dari menu di tiap nama.",
				},
		],
	},
	{
		id: "kegiatan-izin-dt",
		halaman: /^\/kegiatan\/[^/]+$/,
		langkah: (a) => [
			hasPermission(a, "dt.manage") &&
				!hasPermission(a, "events.manage_internal") && {
					sasaran:
						'[role="tablist"][aria-label="Tab detail kegiatan"] [role="tab"]:last-of-type',
					judul: "Izin Dorm Team",
					isi: "Angkanya menunjukkan izin yang menunggu. Ketuk namanya untuk melihat bukti dan memutuskan.",
				},
		],
	},
	{
		id: "kegiatan-poin-dt",
		halaman: /^\/kegiatan\/[^/]+$/,
		langkah: (a) => [
			hasPermission(a, "dt.manage") &&
				!hasPermission(a, "events.manage_internal") && {
					sasaran: '[data-testid="dt-poin"]',
					judul: "Beri poin kegiatan",
					isi: "Pilih asasnya dan isi poinnya. Setiap Dorm Team yang hadir mendapat poin penuh.",
				},
		],
	},
	{
		id: "penilaian",
		halaman: /^\/penilaian$/,
		langkah: () => [
			{
				sasaran: ".k-tabikon-rel",
				judul: "Tugas dan nilaimu",
				isi: "Angka pada tab menunjukkan penilaian yang belum kamu isi.",
			},
			{
				sasaran: '[data-testid="penilaian-schedule-open"]',
				judul: "Cara nilai dihitung",
				isi: "Bobot dan jadwalnya bisa dilihat kapan saja di sini.",
			},
			{
				sasaran: '[data-testid="task-start-next"]',
				judul: "Mulai menilai",
				isi: "Isi satu-satu. Capek di tengah jalan? Drafnya tersimpan.",
			},
		],
	},
	{
		id: "penilaian-kelola",
		halaman: /^\/penilaian\/(kelola|formulir|poin)$/,
		langkah: () => [
			{
				sasaran: ".k-tabikon-rel",
				judul: "Semua alat penilaian",
				isi: "Rekap, pengaturan, komentar, dan penguncian periode dipisah per tab.",
			},
			{
				sasaran: '[data-testid="kelola-attention"]',
				judul: "Yang perlu dibereskan",
				isi: "Kekurangan nilai muncul di sini sebelum periode dikunci.",
			},
		],
	},
	{
		id: "kabar",
		halaman: /^\/(inbox|pengumuman)$/,
		langkah: () => [
			{
				sasaran: '[data-testid="kabar-buat"]',
				judul: "Kirim kabar",
				isi: "Tulis sekali, langsung sampai ke semua penerima.",
			},
			{
				sasaran: BARIS,
				judul: "Ketuk untuk membaca",
				isi: "Titik merah artinya belum dibaca. Yang sudah berakhir pindah ke Riwayat.",
			},
		],
	},
	{
		id: "layanan",
		halaman: /^\/layanan$/,
		langkah: () => [
			{
				sasaran: ".k-petak",
				judul: "Semua layanan",
				isi: "Halaman yang tidak ada di menu bawah dikelompokkan di sini.",
			},
		],
	},
	{
		id: "momen",
		halaman: /^\/berita-acara$/,
		langkah: (a) => [
			{
				sasaran: '[data-testid="ba-buat"]',
				judul: "Posting apa aja",
				isi: "Jaga malam, nobar, kerja bakti. Kalau ada fotonya, makin seru!",
			},
			hasPermission(a, "home.ditmawa")
				? {
						sasaran: '[role="group"][aria-label="Penulis"]',
						judul: "Intip cerita SR dan Dorm Team",
						isi: "Pilih penulisnya, lalu ketuk komentar buat baca tanggapannya.",
					}
				: {
						sasaran: '[data-testid="momen"]',
						judul: "Kasih suka, kasih komentar",
						isi: "Ketuk fotonya dua kali. Refleks yang sama kok.",
					},
		],
	},
	{
		id: "pelanggaran",
		halaman: /^\/pelanggaran$/,
		langkah: () => [
			{
				sasaran: '[data-testid="plg-lapor"]',
				judul: "Lapor dari tempat",
				isi: "Isi data penghuni, ambil foto, lalu kirim.",
			},
			{
				sasaran: '.k-daftar [role="search"], .k-daftar input[type="search"]',
				judul: "Cari riwayatnya",
				isi: "Nama yang tercatat lebih dari sekali diberi tanda.",
			},
		],
	},
	{
		id: "aspirasi",
		halaman: /^\/aspirasi$/,
		langkah: () => [
			{
				sasaran: '[data-testid="asp-kirim"]',
				judul: "Kirim tanpa nama",
				isi: "Identitasmu tidak disimpan, bahkan oleh pengelola.",
			},
			{
				sasaran: BARIS,
				judul: "Tanggapan dan antrean",
				isi: "Buka satu untuk membaca isi dan langkah berikutnya.",
			},
		],
	},
	{
		id: "dt",
		halaman: /^\/dt$/,
		langkah: () => [
			{
				sasaran: '[data-testid="dt-tambah"]',
				judul: "Tambah calon",
				isi: "Calon menunggu di tab Calon sampai diaktifkan.",
			},
			{
				sasaran: '[data-testid="screen-DT-02"]',
				judul: "Keanggotaanmu",
				isi: "Penugasan, masa, dan partisipasimu terkumpul di sini.",
			},
		],
	},
	{
		id: "dt-gedung",
		halaman: /^\/dt$/,
		langkah: (a) => [
			hasPermission(a, "dt.members") &&
				!hasPermission(a, "dt.manage") && {
					sasaran: '[role="list"][aria-label="Anggota Dorm Team"]',
					judul: "Khusus gedungmu",
					isi: "Yang tampil di sini anggota Dorm Team gedungmu. Untuk perpanjang masa, hubungi Departemen Adaptif.",
				},
		],
	},
	{
		id: "dt-skor",
		halaman: /^\/dt$/,
		langkah: (a) => [
			hasPermission(a, "dt.members") &&
				!hasPermission(a, "admin.manage") && {
					sasaran: '[data-testid="dt-tab-skor"]',
					judul: "Skor per triwulan",
					isi: "Urut dari yang tertinggi. Ketuk namanya untuk melihat rincian per asas.",
				},
			{
				sasaran: '[data-testid="dt-skor-saya"]',
				judul: "Skor kamu",
				isi: "Total dan rincian per asas, dihitung dari kegiatan yang kamu hadiri.",
			},
		],
	},
	{
		id: "leaderboard",
		halaman: /^\/leaderboard$/,
		langkah: () => [
			{
				sasaran: '[data-testid="leaderboard-filter"]',
				judul: "Pilih triwulan dan gedung",
				isi: "Pilih Semua di triwulan untuk melihat poin gabungan. Kalau gedungnya dipilih, peringkatnya dihitung di gedung itu saja.",
			},
		],
	},
	{
		id: "kebersihan",
		halaman: /^\/kebersihan$/,
		langkah: () => [
			{
				sasaran: '[data-testid="kmr-mulai"], [data-testid="kmr-periode-baru"]',
				judul: "Mulai dari sini",
				isi: "Kamar berikutnya dibuka otomatis setelah satu laporan dikirim.",
			},
			{
				sasaran: '[data-testid="kmr-periode"]',
				judul: "Kemajuan tiap gedung",
				isi: "Lihat gedung mana yang belum selesai diperiksa.",
			},
		],
	},
	{
		id: "peserta-luar",
		halaman: /^\/peserta-luar$/,
		langkah: () => [
			{
				sasaran: '[data-testid="tmu-buat"]',
				judul: "Buka pendaftaran",
				isi: "Peserta mendaftar lewat tautan, tanpa akun RESORA.",
			},
			{
				sasaran: BARIS,
				judul: "Pantau peserta",
				isi: "Bagikan tautan dan scan tiketnya dari dalam kegiatan.",
			},
		],
	},
	{
		id: "kepanitiaan",
		halaman: /^\/kelola\/kepanitiaan$/,
		langkah: () => [
			{
				sasaran: '[data-testid="committee-create-open"]',
				judul: "Bentuk panitia",
				isi: "Pilih kegiatan, PIC, lalu susun divisinya.",
			},
			{
				sasaran: ".k-tabikon-rel",
				judul: "Jabatan panitia",
				isi: "Urutan dan lingkup penilaian tiap jabatan diatur di tab sebelah.",
			},
		],
	},
	{
		id: "akun",
		halaman: /^\/admin\/akun$/,
		langkah: () => [
			{
				sasaran:
					".k-daftar .rs-glass-nav, .k-daftar [role=tablist], .k-daftar [role=radiogroup]",
				judul: "Semua jenis akun",
				isi: "SR, Dorm Team, dan Ditmawa kini dikelola dari satu halaman.",
			},
			{
				sasaran: BARIS,
				judul: "Ubah data dan foto",
				isi: "Buka akunnya, lalu pilih Ubah. NIM dan foto profil juga bisa diganti.",
			},
		],
	},
	{
		id: "cms",
		halaman: /^\/cms(\/[a-z]+)?$/,
		langkah: () => [
			{
				sasaran: ".k-tabikon-rel",
				judul: "Isi website asrama",
				isi: "Tiap tab adalah satu bagian di website.",
			},
			{
				sasaran: "[data-pegangan]",
				judul: "Seret untuk mengurutkan",
				isi: "Tahan pegangannya, lalu pindahkan ke urutan baru.",
			},
		],
	},
	{
		id: "scan",
		halaman: /^\/scan$/,
		langkah: () => [
			{
				sasaran: '[data-testid="btn-submit-manual-qr"]',
				judul: "Kamera bermasalah?",
				isi: "Ketik kode 6 digit dari panitia sebagai gantinya.",
			},
		],
	},
	{
		id: "profil",
		halaman: /^\/saya$/,
		langkah: (a) => [
			{
				sasaran: '[data-testid="foto-ubah"]',
				judul: "Pasang foto profil",
				isi: "Pencet fotomu, pilih dari galeri, lalu atur letaknya.",
			},
			a.session?.actor === "SR" && {
				sasaran: '[data-testid="kartu-identitas"]',
				judul: "Kartu identitasmu",
				isi: "Tunjukkan QR-nya kalau perlu diverifikasi.",
			},
			{
				sasaran: '[data-testid="mode-ringan"]',
				judul: "Menyesuaikan perangkat",
				isi: "Mode ringan menyala sendiri bila perangkatmu terbatas. Bisa kamu atur manual.",
			},
			{
				sasaran: '[data-testid="kartu-notifikasi"]',
				judul: "Nyalakan notifikasi",
				isi: "Kabar penting tetap sampai walau RESORA ditutup. Atur per perangkat di sini.",
			},
		],
	},
	// Muncul di halaman pertama yang barisnya bisa digeser, di halaman mana pun.
	{
		id: "geser-baris",
		halaman: /./,
		langkah: () => [
			{
				sasaran: ".k-sapu[data-aktif]",
				gerak: "kiri",
				coba: "resora:geser",
				judul: "Coba geser baris ini",
				isi: "Usap ke kiri untuk membuka aksinya.",
			},
		],
	},
];
