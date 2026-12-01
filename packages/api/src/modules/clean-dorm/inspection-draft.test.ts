import { expect, test } from "bun:test";
import {
	finalizeInspectionInput,
	inspectionCriteria,
	saveInspectionDraftInput,
} from "./clean-dorm.contracts";
import { inspectionScore } from "./inspection-scoring";

const draft = {
	periodId: "d0000000-0000-4000-8000-000000000001",
	roomId: "d0000000-0000-4000-8000-000000000002",
	version: null,
	ratings: { bathroom: 1, room: 4, mattress: 3, odor: 5 },
};

test("validates each fixed criterion and optional description without providing defaults", () => {
	expect(saveInspectionDraftInput.parse(draft)).toEqual(draft);
	expect(
		saveInspectionDraftInput.parse({ ...draft, description: "  Catatan  " })
			.description,
	).toBe("Catatan");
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
});

test("scores four equally weighted ratings and leaves incomplete drafts unscored", () => {
	expect(inspectionScore(draft.ratings)).toBe(3.25);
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
