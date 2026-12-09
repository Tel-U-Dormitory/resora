import { expect, test } from "bun:test";
import {
	cleanDormCompleteUploadInput,
	cleanDormUploadIntentInput,
	finalizeInspectionInput,
	inspectionCriteria,
	saveInspectionDraftInput,
} from "./clean-dorm.contracts";
import { inspectionScore } from "./inspection-scoring";

const draft = {
	periodId: "d0000000-0000-4000-8000-000000000001",
	roomId: "d0000000-0000-4000-8000-000000000002",
	version: null,
	ratings: { bathroom: 2, room: 4, odor: 5 },
	descriptions: {
		bathroom: "Bersih",
		room: null,
		odor: "Segar",
	},
	hasResidentConflict: false,
	conflictDescription: null,
	media: {
		bathroom: ["d0000000-0000-4000-8000-000000000011"],
		bedroom: ["d0000000-0000-4000-8000-000000000012"],
		odor: [],
	},
};

test("validates three fixed criteria, per-section descriptions, conflict flags, and max 2 media per section", () => {
	expect(saveInspectionDraftInput.parse(draft)).toEqual(draft);
	expect(
		saveInspectionDraftInput.parse({
			...draft,
			descriptions: {
				bathroom: "  Catatan toilet  ",
				room: "  Catatan kamar  ",
				odor: "  Catatan aroma  ",
			},
			conflictDescription: "  Kendala penghuni  ",
		}),
	).toMatchObject({
		descriptions: {
			bathroom: "Catatan toilet",
			room: "Catatan kamar",
			odor: "Catatan aroma",
		},
		conflictDescription: "Kendala penghuni",
	});
	expect(
		saveInspectionDraftInput.safeParse({ ...draft, inspectorUserId: "another" })
			.success,
	).toBe(false);
	expect(
		saveInspectionDraftInput.safeParse({ ...draft, version: 0 }).success,
	).toBe(false);

	for (const key of Object.keys(inspectionCriteria)) {
		for (const invalid of [0, 6, 2.5, "3", undefined]) {
			expect(
				saveInspectionDraftInput.safeParse({
					...draft,
					ratings: { ...draft.ratings, [key]: invalid },
				}).success,
			).toBe(false);
		}
		expect(
			saveInspectionDraftInput.safeParse({
				...draft,
				ratings: { ...draft.ratings, [key]: null },
			}).success,
		).toBe(true);
	}

	const idA = "d0000000-0000-4000-8000-000000000021";
	const idB = "d0000000-0000-4000-8000-000000000022";
	const idC = "d0000000-0000-4000-8000-000000000023";
	expect(
		saveInspectionDraftInput.safeParse({
			...draft,
			media: { ...draft.media, bathroom: [idA, idB, idC] },
		}).success,
	).toBe(false);
	expect(
		saveInspectionDraftInput.safeParse({
			...draft,
			media: { ...draft.media, bathroom: [idA, idA] },
		}).success,
	).toBe(false);
	expect(
		saveInspectionDraftInput.safeParse({
			...draft,
			media: { ...draft.media, bathroom: [idA], bedroom: [idA] },
		}).success,
	).toBe(false);
});

test("validates upload intent content types and complete upload input", () => {
	for (const contentType of [
		"image/jpeg",
		"image/png",
		"image/webp",
		"video/mp4",
		"video/webm",
		"video/quicktime",
	]) {
		expect(cleanDormUploadIntentInput.safeParse({ contentType }).success).toBe(
			true,
		);
	}
	for (const bad of ["application/pdf", "image/gif", "video/avi", ""]) {
		expect(
			cleanDormUploadIntentInput.safeParse({ contentType: bad }).success,
		).toBe(false);
	}
	expect(
		cleanDormCompleteUploadInput.safeParse({
			uploadIntentId: "d0000000-0000-4000-8000-000000000099",
		}).success,
	).toBe(true);
});

test("scores three equally weighted ratings and leaves incomplete drafts unscored", () => {
	expect(inspectionScore({ bathroom: 3, room: 4, odor: 5 })).toBe(4);
	for (const key of Object.keys(inspectionCriteria)) {
		expect(inspectionScore({ ...draft.ratings, [key]: null })).toBeNull();
	}
});

test("finalizeInspectionInput requires positive version and rejects extra keys", () => {
	expect(
		finalizeInspectionInput.parse({
			periodId: draft.periodId,
			roomId: draft.roomId,
			version: 1,
		}),
	).toEqual({
		periodId: draft.periodId,
		roomId: draft.roomId,
		version: 1,
	});
	expect(
		finalizeInspectionInput.safeParse({
			periodId: draft.periodId,
			roomId: draft.roomId,
			version: 0,
		}).success,
	).toBe(false);
	expect(
		finalizeInspectionInput.safeParse({
			periodId: draft.periodId,
			roomId: draft.roomId,
			version: 1,
			extra: true,
		}).success,
	).toBe(false);
});
