import { find } from "linkifyjs";
import { z } from "zod";

export const NOTIFICATION_TOPICS = [
	"KABAR",
	"KEGIATAN",
	"TUGAS",
	"SOROTAN",
] as const;
export type NotificationTopic = (typeof NOTIFICATION_TOPICS)[number];

/** Pose Galih; gambarnya ada di `apps/web/public/assets/notif`. */
export type GalihPose = "ajak" | "keren" | "kikuk" | "setuju" | "stop" | "tawa";

export type NotificationLink = { label: string; url: string };

/** Isi yang dikirim ke service worker (`apps/web/public/pekerja.js`). */
export type NotificationMessage = {
	/** Penanda isi. Kunci yang sama tidak dikirim dua kali ke orang yang sama. */
	key: string;
	topic: NotificationTopic;
	title: string;
	body: string;
	/** Halaman RESORA yang dibuka saat notifikasi diketuk. */
	href: string;
	galih: GalihPose;
	/** Gambar lebar saat ditarik. Di Android menggantikan teks panjang, jadi hanya untuk kabar singkat. */
	gambar?: boolean;
	links?: NotificationLink[];
};

// Server mengirim ke alamat ini, jadi hanya layanan push resmi yang diterima.
const PUSH_HOST =
	/^(fcm\.googleapis\.com|(.+\.)?push\.services\.mozilla\.com|(.+\.)?push\.apple\.com|(.+\.)?notify\.windows\.com)$/;

function isPushEndpoint(value: string) {
	try {
		const url = new URL(value);
		return (
			url.protocol === "https:" &&
			!url.port &&
			!url.username &&
			PUSH_HOST.test(url.hostname)
		);
	} catch {
		return false;
	}
}

const endpoint = z.string().max(2048).refine(isPushEndpoint);
export const subscribeSchema = z.strictObject({
	endpoint,
	p256dh: z.string().regex(/^[\w-]{87}=?$/),
	auth: z.string().regex(/^[\w-]{22}(==)?$/),
	muted: z.array(z.enum(NOTIFICATION_TOPICS)).max(NOTIFICATION_TOPICS.length),
});
export const endpointSchema = z.strictObject({ endpoint });
export const seenSchema = z.strictObject({
	highlights: z.array(z.string().min(1).max(200)).min(1).max(20),
});

const LABELS: [RegExp, string][] = [
	[/^docs\.google\.com\/spreadsheets/, "Buka Spreadsheet"],
	[/^docs\.google\.com\/document/, "Buka Dokumen"],
	[/^docs\.google\.com\/presentation/, "Buka Presentasi"],
	[/^(docs\.google\.com\/forms|forms\.gle)/, "Isi Formulir"],
	[/^drive\.google\.com/, "Buka Drive"],
	[/^(meet\.google\.com|([\w-]+\.)?zoom\.us)/, "Gabung rapat"],
	[/^(chat\.whatsapp\.com|wa\.me)/, "Buka WhatsApp"],
	[/^((www\.)?youtube\.com|youtu\.be)/, "Tonton video"],
];

export function linkLabel(url: string) {
	if (url.startsWith("/")) return "Buka halaman";
	const { host, pathname } = new URL(url);
	return (
		LABELS.find(([pattern]) => pattern.test(host + pathname))?.[1] ??
		"Buka tautan"
	);
}

/** Tautan kabar: kolom tautannya dulu, lalu yang tertulis di isi. Android memuat dua tombol. */
export function findLinks(
	content: string,
	linkUrl?: string | null,
): NotificationLink[] {
	const urls = find(content, { defaultProtocol: "https" })
		.filter((item) => item.type === "url" && /^https?:/i.test(item.href))
		.map((item) => item.href);
	return [...new Set([...(linkUrl ? [linkUrl] : []), ...urls])]
		.filter((url) => url.length <= 1000)
		.slice(0, 2)
		.map((url) => ({ label: linkLabel(url), url }));
}
