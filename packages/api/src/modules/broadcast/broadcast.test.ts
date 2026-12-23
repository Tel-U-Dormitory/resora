import { expect, test } from "bun:test";
import { createBroadcastSchema } from "./broadcast.contracts";
import { isBroadcastActive } from "./broadcast.service";

const isi = {
	jenis: "INBOX",
	title: "Kabar",
	content: "Isi kabar",
	linkUrl: null,
	hari: 1,
};

test("isi broadcast: panjang, tautan http, dan lama tayang 1–7 hari", () => {
	const sah = (ubah: object) =>
		createBroadcastSchema.safeParse({ ...isi, ...ubah }).success;
	expect(sah({})).toBe(true);
	expect(sah({ linkUrl: "https://contoh.invalid/a" })).toBe(true);
	expect(sah({ title: "  " })).toBe(false);
	expect(sah({ linkUrl: "javascript:alert(1)" })).toBe(false);
	expect(sah({ hari: 8 })).toBe(false);
	expect(sah({ createdByUserId: "orang-lain" })).toBe(false);
});

test("broadcast tayang sejak terbit sampai batasnya, kecuali diarsipkan", () => {
	const kini = new Date("2026-06-02T00:00:00Z");
	const baris = {
		publishedAt: new Date("2026-06-01T00:00:00Z"),
		expiresAt: new Date("2026-06-03T00:00:00Z"),
		archivedAt: null,
	};
	expect(isBroadcastActive(baris, kini)).toBe(true);
	expect(isBroadcastActive({ ...baris, archivedAt: kini }, kini)).toBe(false);
	expect(isBroadcastActive({ ...baris, expiresAt: kini }, kini)).toBe(false);
});
