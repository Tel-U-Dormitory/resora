import { expect, test } from "bun:test";
import {
	cmsSaveStructuredPageSchema,
	cmsStructuredPageSlugSchema,
} from "./cms.contracts";
import {
	DEFAULT_STRUCTURED_PAGES_BOOTSTRAP,
	projectPublicStructuredPage,
} from "./cms-structured-pages";

test("structured page contracts accept only the three fixed section keys and two page slugs", () => {
	expect(cmsStructuredPageSlugSchema.safeParse("asrama").success).toBe(true);
	expect(cmsStructuredPageSlugSchema.safeParse("senior-resident").success).toBe(
		true,
	);
	expect(cmsStructuredPageSlugSchema.safeParse("custom-page").success).toBe(
		false,
	);

	expect(
		cmsSaveStructuredPageSchema.safeParse({
			sectionKey: "dorm-life",
			expectedVersion: 0,
			intro: "Intro plain text",
			items: [{ title: "Hunian", text: "<script>literal</script>" }],
		}).success,
	).toBe(true);

	expect(
		cmsSaveStructuredPageSchema.safeParse({
			sectionKey: "extra-page-builder",
			expectedVersion: 0,
			intro: "Not allowed",
			items: [],
		}).success,
	).toBe(false);

	expect(
		cmsSaveStructuredPageSchema.safeParse({
			sectionKey: "sr-roles",
			expectedVersion: 0,
			intro: "Bad\u0000control",
			items: [],
		}).success,
	).toBe(false);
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

test("initial structured pages bootstrap preserves exact 3 approved sections and 9 cards", () => {
	expect(DEFAULT_STRUCTURED_PAGES_BOOTSTRAP.map((s) => s.sectionKey)).toEqual([
		"dorm-life",
		"sr-organization",
		"sr-roles",
	]);
	for (const section of DEFAULT_STRUCTURED_PAGES_BOOTSTRAP) {
		expect(section.intro.length).toBeGreaterThan(0);
		expect(section.items).toHaveLength(3);
	}
});
