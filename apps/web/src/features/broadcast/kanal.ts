"use client";

import type { Icon } from "@phosphor-icons/react";
import { EnvelopeSimple, Megaphone } from "@phosphor-icons/react";
import type { BroadcastChannel } from "@resora/api/modules/broadcast/broadcast.contracts";
import type { PermissionKey } from "@/lib/rbac";
import type { Keluaran } from "@/lib/tipe-api";

export type KabarTerbit = Keluaran["broadcast"]["list"]["items"][number];

export interface Kanal {
	jenis: BroadcastChannel;
	dasar: string;
	judul: string;
	sebut: string;
	Ikon: Icon;
	gambar: string;
	baca: PermissionKey;
	kelola: PermissionKey;
	penerima: string;
	asal: string;
	buat: string;
	kirim: string;
	terkirim: string;
	kosong: string;
	ajakan: string;
}

/** Beda kedua kanal. `sebut` dipakai di tengah kalimat. */
export const KANAL: Record<BroadcastChannel, Kanal> = {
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
