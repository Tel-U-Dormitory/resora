/*
 * Logika service worker RESORA, dimuat oleh /sw.js (`src/app/sw.js/route.ts`).
 * Aset ber-hash, gambar, dan ikon: simpanan dulu. Halaman: jaringan dulu, simpanan saat luring.
 * Data dari /api dan /trpc tidak pernah disentuh, jadi tidak ada data pengguna di sini;
 * halaman yang disimpan hanya kerangka yang sama untuk semua orang.
 */
const SIMPANAN = `resora-${self.VERSI}`;
const HALAMAN_AWAL = ["/", "/beranda", "/masuk"];
const AWAL = [
	...HALAMAN_AWAL,
	"/assets/galih-kikuk.webp",
	"/manifest.webmanifest",
	"/ikon/ikon-192.png",
];
const ASET = /^\/(_next\/static|assets|ikon)\//;
const DATA = /^\/(api|trpc)\//;
/** Alamatnya sendiri memuat kode rahasia, jadi tidak ditinggalkan di perangkat. */
const BERKODE = /^\/(f|daftar|tiket|verifikasi|reset-password)(\/|$)/;

self.addEventListener("install", (event) => {
	event.waitUntil(siapkan());
});

/** Menyimpan halaman awal beserta skrip dan gaya yang dirujuknya, supaya bisa dibuka luring. */
async function siapkan() {
	const c = await caches.open(SIMPANAN);
	await c.addAll(AWAL.map((url) => new Request(url, { cache: "reload" })));
	const berkas = new Set();
	for (const url of HALAMAN_AWAL) {
		const isi = await (await c.match(url)).text();
		for (const [jalur] of isi.matchAll(/\/_next\/static\/[^"'\\\s)?]+/g))
			berkas.add(jalur);
	}
	await c.addAll([...berkas]);
}

self.addEventListener("activate", (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((semua) =>
				Promise.all(
					semua
						.filter((k) => k.startsWith("resora-") && k !== SIMPANAN)
						.map((k) => caches.delete(k)),
				),
			)
			.then(() => self.clients.claim()),
	);
});

self.addEventListener("message", (event) => {
	if (event.data === "pakai-sekarang") self.skipWaiting();
});

async function simpan(kunci, jawaban) {
	if (jawaban.status === 200 && !jawaban.redirected) {
		const salinan = jawaban.clone();
		await (await caches.open(SIMPANAN)).put(kunci, salinan);
	}
	return jawaban;
}

async function aset(request) {
	return (await caches.match(request)) ?? simpan(request, await fetch(request));
}

/** Kueri tidak ikut jadi kunci: kerangkanya sama dan isinya bisa memuat token. */
async function halaman(request, jalur) {
	try {
		const jawaban = await fetch(request);
		return BERKODE.test(jalur) ? jawaban : await simpan(jalur, jawaban);
	} catch {
		return (
			(await caches.match(jalur)) ??
			(await caches.match("/")) ??
			Response.error()
		);
	}
}

self.addEventListener("fetch", (event) => {
	const { request } = event;
	const url = new URL(request.url);
	if (
		request.method !== "GET" ||
		url.origin !== self.location.origin ||
		DATA.test(url.pathname)
	)
		return;
	if (ASET.test(url.pathname)) event.respondWith(aset(request));
	else if (request.mode === "navigate")
		event.respondWith(halaman(request, url.pathname));
});
