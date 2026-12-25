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

/* ---------- Notifikasi perangkat ---------- */

/** Peramban ini boleh tidak menampilkan notifikasi saat RESORA sedang dilihat. Safari mencabut izinnya. */
const BOLEH_DIAM = /Chrome\/|Firefox\//.test(self.navigator.userAgent);
const PONSEL = /Android|Mobile/.test(self.navigator.userAgent);

self.addEventListener("push", (event) => {
	let pesan = null;
	try {
		pesan = event.data?.json();
	} catch {
		// Isinya bukan dari RESORA; tetap ditampilkan seadanya di bawah.
	}
	event.waitUntil(kabari(pesan ?? {}));
});

/** Menanyai satu jendela RESORA. Jendela yang dibekukan sistem tidak menjawab, jadi dibatasi waktunya. */
function tanya(jendela, pesan) {
	return new Promise((selesai) => {
		const saluran = new MessageChannel();
		saluran.port1.onmessage = ({ data }) => selesai(data === true);
		setTimeout(() => selesai(false), 800);
		jendela.postMessage(pesan, [saluran.port2]);
	});
}

async function kabari(pesan) {
	const jendela = await self.clients.matchAll({
		type: "window",
		includeUncontrolled: true,
	});
	const dilihat = jendela.find((j) => j.visibilityState === "visible");
	if (
		dilihat &&
		BOLEH_DIAM &&
		(await tanya(dilihat, { jenis: "notifikasi", pesan }))
	)
		return;
	// Di komputer, RESORA yang terbuka di belakang membunyikan nadanya sendiri.
	const berbunyi =
		!PONSEL && jendela[0] && (await tanya(jendela[0], { jenis: "nada" }));
	const galih = /^[a-z]+$/.test(pesan.galih) ? pesan.galih : "ajak";
	const tautan = pesan.links ?? [];
	await self.registration.showNotification(pesan.title ?? "RESORA", {
		body: pesan.body ?? "Ada kabar baru, nih.",
		icon: `/assets/notif/galih-${galih}.png`,
		badge: "/assets/notif/lencana.png",
		image: pesan.gambar ? `/assets/notif/spanduk-${galih}.webp` : undefined,
		tag: pesan.key,
		lang: "id",
		silent: berbunyi || undefined,
		vibrate: berbunyi ? undefined : [60, 40, 60, 40, 140],
		actions: tautan.map(({ label }, i) => ({
			action: `tautan-${i}`,
			title: label,
		})),
		data: { href: pesan.href, tautan: tautan.map(({ url }) => url) },
	});
	// Aplikasinya tertutup atau di belakang: angka di ikon sebanyak notifikasi yang masih
	// menumpuk. Saat RESORA dibuka, diganti jumlah kabar yang belum dibaca.
	const menumpuk = await self.registration.getNotifications();
	await self.navigator.setAppBadge?.(menumpuk.length).catch(() => undefined);
}

self.addEventListener("notificationclick", (event) => {
	const { data } = event.notification;
	event.notification.close();
	const [, nomor] = event.action.split("-");
	event.waitUntil(buka(data?.tautan?.[nomor] ?? data?.href ?? "/"));
});

async function buka(alamat) {
	const url = new URL(alamat, self.location.origin);
	if (!/^https?:$/.test(url.protocol)) return;
	if (url.origin === self.location.origin) {
		const [jendela] = await self.clients.matchAll({ type: "window" });
		if (jendela) {
			// Dipindahkan oleh aplikasinya, supaya isian yang belum disimpan tetap dijaga.
			jendela.postMessage({
				jenis: "buka",
				href: url.pathname + url.search + url.hash,
			});
			await jendela.focus();
			return;
		}
	}
	await self.clients.openWindow(url.href);
}
