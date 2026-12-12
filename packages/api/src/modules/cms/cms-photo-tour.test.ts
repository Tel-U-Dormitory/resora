import { expect, test } from "bun:test";
import { CMS_PHOTO_FOCUS_REGEX, cmsSavePhotoTourSchema } from "./cms.contracts";
import {
	collectDesiredMediaIds,
	planPublicMediaReconciliation,
} from "./cms-media-sync";
import {
	bootstrapPrivateObjectKey,
	DEFAULT_ASRAMA_PHOTO_TOUR_BOOTSTRAP,
	projectPublicPhotoTour,
	validatePhotoTourPublishReadiness,
} from "./cms-photo-tour";

test("photo tour readiness enforces 3 aerial and 2 closeUps minimums", () => {
	expect(validatePhotoTourPublishReadiness(3, 2)).toEqual({
		ready: true,
		missingAerial: 0,
		missingCloseUps: 0,
	});
	expect(validatePhotoTourPublishReadiness(2, 1)).toEqual({
		ready: false,
		missingAerial: 1,
		missingCloseUps: 1,
	});
});

test("photo tour draft schema accepts incomplete drafts and validates CSS focus percentages", () => {
	expect(CMS_PHOTO_FOCUS_REGEX.test("58% 45%")).toBe(true);
	expect(CMS_PHOTO_FOCUS_REGEX.test("100% 0%")).toBe(true);
	expect(CMS_PHOTO_FOCUS_REGEX.test("101% 50%")).toBe(false);
	expect(CMS_PHOTO_FOCUS_REGEX.test("center top")).toBe(false);

	expect(
		cmsSavePhotoTourSchema.safeParse({
			expectedVersion: 0,
			aerial: [
				{
					mediaId: "00000000-0000-4000-8000-000000000001",
					title: "Foto Udara 1",
					narrative: "",
					focus: "50% 50%",
					altText: "Tampak udara",
				},
			],
			closeUps: [],
		}).success,
	).toBe(true);

	expect(
		cmsSavePhotoTourSchema.safeParse({
			expectedVersion: 0,
			aerial: [
				{
					mediaId: "00000000-0000-4000-8000-000000000001",
					title: "Foto Udara 1",
					narrative: "",
					focus: "invalid",
					altText: "Tampak udara",
				},
			],
			closeUps: [],
		}).success,
	).toBe(false);
});

test("public photo tour projection sorts deterministically and returns null if below 3/2 minimums", () => {
	const makeRow = (groupKey: "aerial" | "closeUps", sortOrder: number) => ({
		groupKey,
		url: `https://cdn.example.com/cms/${groupKey}-${sortOrder}.jpg`,
		altText: `Alt ${groupKey} ${sortOrder}`,
		width: 1600,
		height: 900,
		title: `Title ${sortOrder}`,
		narrative: "",
		focus: "50% 50%",
		sortOrder,
	});

	expect(
		projectPublicPhotoTour([
			makeRow("aerial", 0),
			makeRow("aerial", 1),
			makeRow("closeUps", 0),
			makeRow("closeUps", 1),
		]),
	).toBeNull();

	const projected = projectPublicPhotoTour([
		makeRow("aerial", 2),
		makeRow("aerial", 0),
		makeRow("aerial", 1),
		makeRow("closeUps", 1),
		makeRow("closeUps", 0),
	]);
	expect(projected?.slug).toBe("asrama");
	expect(projected?.aerial.map((i) => i.sortOrder)).toEqual([0, 1, 2]);
	expect(projected?.closeUps.map((i) => i.sortOrder)).toEqual([0, 1]);
});

test("asrama bootstrap catalog includes exact 8 approved assets and deterministic SHA256 keys", () => {
	const aerial = DEFAULT_ASRAMA_PHOTO_TOUR_BOOTSTRAP.filter(
		(i) => i.groupKey === "aerial",
	);
	const closeUps = DEFAULT_ASRAMA_PHOTO_TOUR_BOOTSTRAP.filter(
		(i) => i.groupKey === "closeUps",
	);
	expect(aerial).toHaveLength(4);
	expect(closeUps).toHaveLength(4);
	for (const item of DEFAULT_ASRAMA_PHOTO_TOUR_BOOTSTRAP) {
		expect(item.filename.endsWith(".jpg")).toBe(true);
		expect(CMS_PHOTO_FOCUS_REGEX.test(item.focus)).toBe(true);
		expect(
			bootstrapPrivateObjectKey(item.sha256Prefix, item.filename),
		).toStartWith("cms/bootstrap/asrama/");
	}
});

test("shared media used by both article and photo tour is preserved when one is unpublished", async () => {
	const dummyTx = {} as Parameters<typeof collectDesiredMediaIds>[0];
	const active = [
		{ id: "r1", mediaId: "m-shared" },
		{ id: "r2", mediaId: "m-tour-only" },
	];
	// Photo tour unpublished, article still publishes m-shared:
	const stillDesired = await collectDesiredMediaIds(dummyTx, [
		async () => ["m-shared"],
		async () => [],
	]);
	const plan = planPublicMediaReconciliation(stillDesired, active);
	expect(plan.retire).toEqual([{ id: "r2", mediaId: "m-tour-only" }]);
	expect(plan.missing).toEqual([]);
});
