import { expect, test } from "bun:test";
import {
	findLinks,
	type NotificationMessage,
	subscribeSchema,
} from "./notification.contracts";
import { encodeMessage } from "./push-sender";

const langganan = {
	endpoint: "https://fcm.googleapis.com/fcm/send/contoh",
	p256dh: "B".repeat(87),
	auth: "a".repeat(22),
	muted: [],
};

test("hanya alamat layanan push resmi yang diterima", () => {
	const sah = (endpoint: string) =>
		subscribeSchema.safeParse({ ...langganan, endpoint }).success;
	expect(sah(langganan.endpoint)).toBe(true);
	expect(sah("https://web.push.apple.com/abc")).toBe(true);
	expect(sah("https://updates.push.services.mozilla.com/wpush/v2/abc")).toBe(
		true,
	);
	expect(sah("https://wns2-sg2p.notify.windows.com/w/?token=abc")).toBe(true);
	for (const palsu of [
		"http://fcm.googleapis.com/a",
		"https://fcm.googleapis.com.contoh.invalid/a",
		"https://fcm.googleapis.com:8443/a",
		"https://a@fcm.googleapis.com/a",
		"https://169.254.169.254/latest",
		"https://localhost/a",
		"bukan alamat",
	])
		expect(sah(palsu)).toBe(false);
});

test("tautan kabar: kolomnya dulu, lalu isi, paling banyak dua dan tidak berulang", () => {
	expect(
		findLinks(
			"Isi di https://docs.google.com/spreadsheets/d/abc/edit. Rapat (https://meet.google.com/xyz), ya.",
		),
	).toEqual([
		{
			label: "Buka Spreadsheet",
			url: "https://docs.google.com/spreadsheets/d/abc/edit",
		},
		{ label: "Gabung rapat", url: "https://meet.google.com/xyz" },
	]);
	expect(findLinks("Cek https://contoh.id/a", "https://contoh.id/a")).toEqual([
		{ label: "Buka tautan", url: "https://contoh.id/a" },
	]);
	expect(findLinks("Tanpa tautan", "/kegiatan")).toEqual([
		{ label: "Buka halaman", url: "/kegiatan" },
	]);
	expect(findLinks("javascript:alert(1) admin@contoh.id")).toEqual([]);
});

test("isi panjang dipotong supaya muat di batas layanan push", () => {
	const pesan: NotificationMessage = {
		key: "kabar:1",
		topic: "KABAR",
		title: "Judul",
		body: "pendek",
		href: "/inbox/1",
		galih: "ajak",
	};
	expect(JSON.parse(encodeMessage(pesan))).toEqual(pesan);
	const panjang = encodeMessage({
		...pesan,
		body: "🎉 ramai ".repeat(600),
		links: [{ label: "Buka tautan", url: `https://a.id/${"x".repeat(900)}` }],
	});
	expect(Buffer.byteLength(panjang)).toBeLessThanOrEqual(3800);
	expect(JSON.parse(panjang).body).toEndWith("…");
});
