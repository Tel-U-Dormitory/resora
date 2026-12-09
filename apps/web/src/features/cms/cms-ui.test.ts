import { expect, test } from "bun:test";
import { TRPCClientError } from "@trpc/client";
import {
	cmsErrorMessage,
	contentTypeLabel,
	formatWib,
	toParagraphs,
} from "./cms-ui";

test("paragraphs split on blank lines only", () => {
	expect(toParagraphs("Satu\nbaris dua\n\n  Tiga  \n\n\n")).toEqual([
		"Satu\nbaris dua",
		"Tiga",
	]);
	expect(toParagraphs("   ")).toEqual([]);
});

test("type label: category for articles, section for Prestasi", () => {
	expect(contentTypeLabel("ARTIKEL", "BERITA")).toBe("Berita");
	expect(contentTypeLabel("PRESTASI", null)).toBe("Prestasi");
});

test("dates render in WIB", () => {
	expect(formatWib("2026-11-30T03:00:00Z")).toContain("10.00");
	expect(formatWib(null)).toBe("—");
});

test("server error codes map to Indonesian guidance, unknown codes stay generic", () => {
	expect(
		cmsErrorMessage(new TRPCClientError("CMS_VERSION_CONFLICT")),
	).toContain("Muat ulang");
	expect(cmsErrorMessage(new TRPCClientError("CMS_SOMETHING_NEW"))).toBe(
		"Permintaan tidak dapat diproses. Coba lagi.",
	);
	expect(cmsErrorMessage(new Error("Gambar gagal diunggah."))).toBe(
		"Gambar gagal diunggah.",
	);
});
