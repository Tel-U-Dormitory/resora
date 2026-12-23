"use client";

import { EnvelopeSimple, Megaphone } from "@phosphor-icons/react";

/** Beda kedua kanal. `sebut` dipakai di tengah kalimat. */
export const KANAL = {
	INBOX: {
		jenis: "INBOX",
		dasar: "/inbox",
		judul: "Inbox",
		sebut: "broadcast",
		Ikon: EnvelopeSimple,
		gambar: "/assets/tile-dokumen.svg",
		baca: "broadcast.read",
		kelola: "broadcast.manage",
		penerima: "seluruh SR",
		asal: "Broadcast pengurus",
		buat: "Kirim broadcast",
		kirim: "Kirim",
		terkirim: "Meluncur! Broadcast terkirim ke seluruh SR.",
		kosong: "Kabar dari INTI, KADEP, dan superadmin bakal mendarat di sini.",
		ajakan: "Ada info penting? Kabari seluruh SR dari sini.",
	},
	SISTEM: {
		jenis: "SISTEM",
		dasar: "/pengumuman",
		judul: "Pengumuman",
		sebut: "pengumuman",
		Ikon: Megaphone,
		gambar: "/assets/tile-spotlight.svg",
		baca: "announcement.read",
		kelola: "announcement.manage",
		penerima: "semua akun",
		asal: "Kabar dari RESORA",
		buat: "Buat pengumuman",
		kirim: "Terbitkan",
		terkirim: "Pengumuman tayang untuk semua akun!",
		kosong: "Fitur baru, gangguan, dan pemeliharaan RESORA dikabari di sini.",
		ajakan: "Terbitkan info aplikasi untuk semua akun: SR, DT, dan Ditmawa.",
	},
};
