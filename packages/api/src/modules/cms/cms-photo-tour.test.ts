import { expect, test } from "bun:test";
import {
	collectDesiredMediaIds,
	planPublicMediaReconciliation,
} from "./cms-media-sync";
import {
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
