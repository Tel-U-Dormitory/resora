"use client";

import type {
	NotificationMessage,
	NotificationTopic,
} from "@resora/api/modules/notification/notification.contracts";
import * as React from "react";
import { bunyikanNada } from "@/lib/nada";
import { trpcClient } from "@/utils/trpc";

/** Pilihan di perangkat ini, dipisah per akun. */
interface Pilihan {
	nyala: boolean;
	mati: NotificationTopic[];
}
const AWAL: Pilihan = { nyala: false, mati: [] };
const PERISTIWA = "resora:notifikasi";
const kunci = (userId: string) => `resora-notifikasi:${userId}`;

export function bacaPilihan(userId: string): Pilihan {
	try {
		return {
			...AWAL,
			...JSON.parse(localStorage.getItem(kunci(userId)) ?? "{}"),
		};
	} catch {
		return AWAL;
	}
}

function simpanPilihan(userId: string, pilihan: Pilihan) {
	localStorage.setItem(kunci(userId), JSON.stringify(pilihan));
	window.dispatchEvent(new Event(PERISTIWA));
}

const pantau = (panggil: () => void) => {
	window.addEventListener(PERISTIWA, panggil);
	return () => window.removeEventListener(PERISTIWA, panggil);
};

export function usePilihanNotifikasi(userId: string | undefined) {
	const teks = React.useSyncExternalStore(
		pantau,
		() => (userId ? JSON.stringify(bacaPilihan(userId)) : null),
		() => null,
	);
	return React.useMemo<Pilihan>(() => (teks ? JSON.parse(teks) : AWAL), [teks]);
}

export type Kesiapan = "siap" | "ditolak" | "pasang-dulu" | "tidak-bisa";

/** Di iPhone, notifikasi web hanya ada setelah RESORA dipasang ke Layar Utama. */
export function kesiapan({
	ios,
	terpasang,
}: {
	ios: boolean;
	terpasang: boolean;
}): Kesiapan {
	if (ios && !terpasang) return "pasang-dulu";
	if (
		!("serviceWorker" in navigator) ||
		!("PushManager" in window) ||
		!("Notification" in window)
	)
		return "tidak-bisa";
	return Notification.permission === "denied" ? "ditolak" : "siap";
}

const keBita = (kunciPublik: string) =>
	Uint8Array.from(
		atob(kunciPublik.replace(/-/g, "+").replace(/_/g, "/")),
		(huruf) => huruf.charCodeAt(0),
	);

const samaBita = (a: ArrayBuffer | null | undefined, b: Uint8Array) =>
	!!a && new Uint8Array(a).every((nilai, i) => nilai === b[i]);

async function langganan() {
	const daftar = await navigator.serviceWorker?.getRegistration();
	return {
		daftar,
		kini: (await daftar?.pushManager?.getSubscription()) ?? null,
	};
}

/** Mendaftarkan perangkat ini, atau menyegarkan pendaftarannya. */
async function daftarkan(userId: string) {
	const kunciPublik = await trpcClient.notification.publicKey.query();
	const { daftar, kini } = await langganan();
	if (!kunciPublik || !daftar) throw new Error("NOTIFIKASI_BELUM_SIAP");
	const bita = keBita(kunciPublik);
	let langgan = kini;
	// Kunci server yang diganti membuat langganan lama tidak bisa dipakai lagi.
	if (langgan && !samaBita(langgan.options.applicationServerKey, bita)) {
		await langgan.unsubscribe();
		langgan = null;
	}
	langgan ??= await daftar.pushManager.subscribe({
		userVisibleOnly: true,
		applicationServerKey: bita,
	});
	const { endpoint } = langgan;
	const { keys } = langgan.toJSON();
	await trpcClient.notification.subscribe.mutate({
		endpoint,
		p256dh: keys?.p256dh ?? "",
		auth: keys?.auth ?? "",
		muted: bacaPilihan(userId).mati,
	});
	return endpoint;
}

/** Dipanggil dari ketukan pengguna: peramban hanya mau bertanya saat itu. */
export async function nyalakanNotifikasi(userId: string) {
	if ((await Notification.requestPermission()) !== "granted") return false;
	await daftarkan(userId);
	simpanPilihan(userId, { ...bacaPilihan(userId), nyala: true });
	return true;
}

/** Perangkat berhenti menerima, siapa pun pemilik langganannya. */
async function lepaskan() {
	const { kini } = await langganan();
	await kini?.unsubscribe();
	return kini?.endpoint;
}

export async function matikanNotifikasi(userId: string) {
	simpanPilihan(userId, { ...bacaPilihan(userId), nyala: false });
	const endpoint = await lepaskan();
	if (endpoint) await trpcClient.notification.unsubscribe.mutate({ endpoint });
}

export async function aturTopik(
	userId: string,
	topik: NotificationTopic,
	nyala: boolean,
) {
	const lama = bacaPilihan(userId);
	simpanPilihan(userId, {
		...lama,
		mati: nyala
			? lama.mati.filter((t) => t !== topik)
			: [...new Set([...lama.mati, topik])],
	});
	try {
		await daftarkan(userId);
	} catch (galat) {
		simpanPilihan(userId, lama);
		throw galat;
	}
}

/**
 * Sekali tiap aplikasi dibuka. Langganan milik akun sebelumnya dilepas, supaya
 * kabarnya tidak muncul di HP yang sudah dipakai orang lain.
 */
export async function segarkanNotifikasi(userId: string) {
	if (!("Notification" in window)) return;
	if (bacaPilihan(userId).nyala && Notification.permission === "granted")
		await daftarkan(userId);
	else await lepaskan();
}

/** Sebelum keluar akun. Pilihannya diingat, jadi menyala lagi saat masuk kembali. */
export const lepaskanSebelumKeluar = () => lepaskan().catch(() => undefined);

/** Pendaftarannya dipastikan dulu: bisa saja masih berjalan sejak aplikasi dibuka. */
export async function cobaNotifikasi(userId: string) {
	const endpoint = await daftarkan(userId);
	const { sent } = await trpcClient.notification.test.mutate({ endpoint });
	return sent;
}

export function tandaiSorotanTampil(userId: string, highlights: string[]) {
	if (!highlights.length || !bacaPilihan(userId).nyala) return;
	trpcClient.notification.seen.mutate({ highlights }).catch(() => undefined);
}

type PesanPekerja =
	| { jenis: "notifikasi"; pesan: NotificationMessage }
	| { jenis: "nada" }
	| { jenis: "buka"; href: string };

/** Menjawab service worker: tampilkan di dalam aplikasi, bunyikan nada, atau pindah halaman. */
export function dengarkanPekerja({
	tampilkan,
	buka,
}: {
	tampilkan: (pesan: NotificationMessage) => void;
	buka: (href: string) => void;
}) {
	const kendali = new AbortController();
	navigator.serviceWorker?.addEventListener(
		"message",
		async ({ data, ports }: MessageEvent<PesanPekerja>) => {
			if (data?.jenis === "buka") buka(data.href);
			if (data?.jenis === "nada") ports[0]?.postMessage(await bunyikanNada());
			if (data?.jenis === "notifikasi") {
				ports[0]?.postMessage(true);
				tampilkan(data.pesan);
				void bunyikanNada();
			}
		},
		{ signal: kendali.signal },
	);
	return () => kendali.abort();
}
