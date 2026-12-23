import { expect, test } from "bun:test";
import { cmsStructuredPageSlugSchema, savePageSchema } from "./cms.contracts";
import { projectPublicStructuredPage } from "./cms-structured-pages";

test("structured page contracts accept only the three fixed section keys and two page slugs", () => {
	expect(cmsStructuredPageSlugSchema.safeParse("asrama").success).toBe(true);
	expect(cmsStructuredPageSlugSchema.safeParse("senior-resident").success).toBe(
		true,
	);
	expect(cmsStructuredPageSlugSchema.safeParse("custom-page").success).toBe(
		false,
	);

	const sah = (nama: string, intro: string) =>
		savePageSchema.safeParse({
			nama,
			isi: { intro, kartu: [{ judul: "Hunian", teks: "<b>apa adanya</b>" }] },
		}).success;
	expect(sah("kehidupan", "Pengantar")).toBe(true);
	expect(sah("halaman-bebas", "Pengantar")).toBe(false);
	expect(sah("peran", "Bad\u0000control")).toBe(false);
});

test("public structured page projection preserves canonical order and returns null when empty", () => {
	expect(projectPublicStructuredPage("asrama", [])).toBeNull();
	expect(
		projectPublicStructuredPage("asrama", [
			{
				sectionKey: "sr-organization",
				intro: "Org intro",
				items: [{ title: "Departemen", text: null }],
			},
			{
				sectionKey: "dorm-life",
				intro: "Dorm intro",
				items: [{ title: "Hunian", text: "Isi" }],
			},
		]),
	).toEqual({
		slug: "asrama",
		sections: [
			{
				key: "dorm-life",
				intro: "Dorm intro",
				items: [{ title: "Hunian", text: "Isi" }],
			},
			{
				key: "sr-organization",
				intro: "Org intro",
				items: [{ title: "Departemen", text: null }],
			},
		],
	});

	expect(
		projectPublicStructuredPage("senior-resident", [
			{
				sectionKey: "sr-roles",
				intro: "Roles intro",
				items: [{ title: "Peran", text: "Mendampingi" }],
			},
		]),
	).toEqual({
		slug: "senior-resident",
		sections: [
			{
				key: "sr-roles",
				intro: "Roles intro",
				items: [{ title: "Peran", text: "Mendampingi" }],
			},
		],
	});
});
