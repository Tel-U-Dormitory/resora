import { expect, test } from "bun:test";
import {
	draftToScores,
	EMPTY_INDICATOR_DRAFT,
	indicatorAverage,
	parseIndicatorValue,
} from "./penilaian-target-list";

test("indicator values must be whole numbers 0–100; empty is not 0", () => {
	expect(parseIndicatorValue("")).toBeNull();
	expect(parseIndicatorValue("0")).toBe(0);
	expect(parseIndicatorValue("100")).toBe(100);
	expect(parseIndicatorValue("101")).toBeNull();
	expect(parseIndicatorValue("8.5")).toBeNull();
	expect(parseIndicatorValue("-1")).toBeNull();
});

test("a draft becomes scores only when all four indicators are filled", () => {
	expect(draftToScores(EMPTY_INDICATOR_DRAFT)).toBeNull();
	expect(
		draftToScores({ ...EMPTY_INDICATOR_DRAFT, commitment: "80" }),
	).toBeNull();
	const scores = draftToScores({
		commitment: "80",
		teamwork: "90",
		attitude: "70",
		contribution: "100",
		comment: "  ",
	});
	expect(scores).toEqual({
		commitment: 80,
		teamwork: 90,
		attitude: 70,
		contribution: 100,
	});
	expect(scores && indicatorAverage(scores)).toBe(85);
});
