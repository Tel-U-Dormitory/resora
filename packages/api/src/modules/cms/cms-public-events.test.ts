import { expect, test } from "bun:test";
import { cmsPublicEventListSchema } from "./cms.contracts";
import {
	projectPublicEventDetail,
	projectPublicEventSummary,
} from "./cms-public-events";

test("public event list query enforces bounded pagination and rejects unused filters", () => {
	expect(cmsPublicEventListSchema.parse({ page: "1", pageSize: "3" })).toEqual({
		page: 1,
		pageSize: 3,
	});
	expect(cmsPublicEventListSchema.safeParse({ pageSize: "100" }).success).toBe(
		false,
	);
	expect(cmsPublicEventListSchema.safeParse({ upcoming: "true" }).success).toBe(
		false,
	);
});

test("public event summary and detail projections expose video-ready media array without internal fields", () => {
	const startsAt = new Date("2026-12-15T12:00:00.000Z");
	const cover = {
		url: "https://cdn.example.com/cms/a.jpg",
		alt: "Cover",
		width: 1600,
		height: 900,
	};

	const summary = projectPublicEventSummary(
		{ slug: "makrab-2026", title: "Makrab", summary: null, startsAt },
		[cover],
	);
	expect(summary).toEqual({
		slug: "makrab-2026",
		title: "Makrab",
		summary: null,
		startsAt: "2026-12-15T12:00:00.000Z",
		coverImage: cover,
	});

	const detailWithImages = projectPublicEventDetail(
		{
			slug: "makrab-2026",
			title: "Makrab",
			summary: "Ringkasan",
			startsAt,
			body: "Deskripsi lengkap",
		},
		[cover],
	);
	expect(detailWithImages.media).toEqual([
		{ kind: "IMAGE", sortOrder: 0, image: cover, caption: null },
	]);

	const detailEmpty = projectPublicEventDetail(
		{
			slug: "makrab-2026",
			title: "Makrab",
			summary: null,
			startsAt,
			body: "Deskripsi saja",
		},
		[],
	);
	expect(detailEmpty.coverImage).toBeNull();
	expect(detailEmpty.media).toEqual([]);
});
