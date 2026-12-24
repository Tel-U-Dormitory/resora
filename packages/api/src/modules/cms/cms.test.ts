import { expect, test } from "bun:test";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import { canManageCms } from "../identity/identity.public";
import {
	cmsPublicListSchema,
	cmsPublicSlugSchema,
	saveContentSchema,
} from "./cms.contracts";
import { slugFromTitle } from "./cms-content";
import {
	collectDesiredMediaIds,
	planPublicMediaReconciliation,
} from "./cms-media-sync";
import { publicCmsSummary } from "./cms-public-summary";

function sr(
	departmentCode: string,
	positionCode: string,
	extra: Partial<ActiveIdentity> = {},
): ActiveIdentity {
	return {
		userId: `synthetic-${departmentCode}-${positionCode}`,
		actor: "SR",
		nim: "0000000001",
		isActive: true,
		mustChangePassword: false,
		isSuperadmin: false,
		departmentCode,
		positionCode,
		buildingId: "synthetic-building",
		...extra,
	} as ActiveIdentity;
}

test("CMS editor policy: every MEDIA position and SUPERADMIN; others denied", () => {
	for (const position of ["KADEP", "SEKDEP", "ANGGOTA"])
		expect(canManageCms(sr("MEDIA", position))).toBe(true);
	expect(canManageCms(sr("HCO", "KADEP"))).toBe(false);
	expect(canManageCms(sr("INTI", "KETUM"))).toBe(false);
	expect(canManageCms(sr("MEDIA", "ANGGOTA", { isActive: false }))).toBe(false);
	expect(canManageCms(sr("INTI", "KETUM", { isSuperadmin: true }))).toBe(true);
	expect(canManageCms(null)).toBe(false);
	expect(
		canManageCms({
			userId: "synthetic-dt",
			actor: "DT",
			nim: "0000000009",
			isActive: true,
			mustChangePassword: false,
			isSuperadmin: false,
		} as ActiveIdentity),
	).toBe(false);
});

test("public list query coerces strings and rejects unknown params", () => {
	expect(cmsPublicListSchema.parse({ page: "2", pageSize: "5" })).toEqual({
		page: 2,
		pageSize: 5,
	});
	expect(cmsPublicListSchema.safeParse({ status: "DRAFT" }).success).toBe(
		false,
	);
	expect(cmsPublicListSchema.safeParse({ pageSize: "500" }).success).toBe(
		false,
	);
});

test("public category union is compatible with single category and rejects ambiguous inputs", () => {
	expect(
		cmsPublicListSchema.parse({ categories: "BERITA,DOKUMENTASI,BERITA" })
			.categories,
	).toEqual(["BERITA", "DOKUMENTASI"]);
	expect(cmsPublicListSchema.parse({ category: "BERITA" }).category).toBe(
		"BERITA",
	);
	for (const input of [
		{ category: "BERITA", categories: "DOKUMENTASI" },
		{ categories: "" },
		{ categories: "BERITA," },
		{ categories: "BERITA,RAHASIA" },
		{ categories: ["BERITA", "DOKUMENTASI"] },
	])
		expect(cmsPublicListSchema.safeParse(input).success).toBe(false);
});

test("announcement fallback preserves editorial summary and truncates Unicode without splitting characters", () => {
	const notice = {
		section: "ARTIKEL",
		category: "PENGUMUMAN",
		summary: null,
		announcementBody: "  Pengumuman\n\n resmi\t asrama  ",
	};
	expect(publicCmsSummary(notice)).toBe("Pengumuman resmi asrama");
	expect(publicCmsSummary({ ...notice, summary: "Ringkasan editor" })).toBe(
		"Ringkasan editor",
	);
	expect(publicCmsSummary({ ...notice, category: "BERITA" })).toBeNull();
	expect(
		publicCmsSummary({ ...notice, section: "PRESTASI", category: null }),
	).toBeNull();
	const result = publicCmsSummary({
		...notice,
		announcementBody: "😀".repeat(401),
	});
	expect(Array.from(result ?? "")).toHaveLength(400);
	expect(result).toBe(`${"😀".repeat(399)}…`);
	expect(
		publicCmsSummary({ ...notice, announcementBody: "x".repeat(400) }),
	).toBe("x".repeat(400));
});

test("media reconciliation preserves shared references and retires only after last reference disappears", () => {
	const active = [
		{ id: "r1", mediaId: "m-shared" },
		{ id: "r2", mediaId: "m-only-a" },
	];
	// Content A unpublished, Content B still publishes m-shared; m-new added.
	const plan = planPublicMediaReconciliation(["m-shared", "m-new"], active);
	expect(plan.retire).toEqual([{ id: "r2", mediaId: "m-only-a" }]);
	expect(plan.missing).toEqual(["m-new"]);

	// Last reference to m-shared disappears.
	const lastRemoved = planPublicMediaReconciliation([], active);
	expect(lastRemoved.retire.map((item) => item.mediaId)).toEqual([
		"m-shared",
		"m-only-a",
	]);
	expect(lastRemoved.missing).toEqual([]);
});

test("collectDesiredMediaIds deduplicates media across multiple public consumers", async () => {
	const dummyTx = {} as Parameters<typeof collectDesiredMediaIds>[0];
	const ids = await collectDesiredMediaIds(dummyTx, [
		async () => ["m-1", "m-shared"],
		async () => ["m-shared", "m-tour-1"],
	]);
	expect(ids.sort()).toEqual(["m-1", "m-shared", "m-tour-1"]);
});

test("alamat konten dibuat dari judul dan selalu sah", () => {
	expect(slugFromTitle("Prestasi Mahasiswa: Juara 1 Lomba!")).toBe(
		"prestasi-mahasiswa-juara-1-lomba",
	);
	expect(slugFromTitle("Kegiatan Café Ñoño")).toBe("kegiatan-cafe-nono");
	expect(slugFromTitle("!!!")).toBe("konten");
	expect(
		cmsPublicSlugSchema.safeParse(slugFromTitle("a ".repeat(150))).success,
	).toBe(true);
});

test("isi konten: jenis dikenal, foto tidak ganda, kegiatan wajib bertanggal", () => {
	const media = "00000000-0000-4000-8000-000000000001";
	const sah = (ubah: object) =>
		saveContentSchema.safeParse({
			terbit: false,
			jenis: "BERITA",
			judul: "Judul",
			ringkasan: "",
			isi: "Isi",
			foto: [],
			video: [],
			mulai: null,
			...ubah,
		}).success;
	expect(sah({})).toBe(true);
	expect(sah({ jenis: "TIDAK_ADA" })).toBe(false);
	expect(sah({ jenis: "KEGIATAN" })).toBe(false);
	expect(sah({ jenis: "KEGIATAN", mulai: "2026-12-15T12:00:00Z" })).toBe(true);
	expect(
		sah({
			foto: [
				{ media, alt: "" },
				{ media, alt: "" },
			],
		}),
	).toBe(false);
	const video = { kode: "dQw4w9WgXcQ", media: null, judul: "", ket: "" };
	expect(sah({ video: [video, video, video] })).toBe(true);
	expect(sah({ video: [video, video, video, video] })).toBe(false);
	expect(sah({ video: [{ ...video, media }] })).toBe(false);
	expect(sah({ video: [{ ...video, kode: "<script>" }] })).toBe(false);
});
