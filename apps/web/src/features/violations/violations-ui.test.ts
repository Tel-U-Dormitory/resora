import { expect, test } from "bun:test";
import { VIOLATION_TYPES, violationTypeChartToken } from "./violations-ui";

test("violation chart colour follows the type, with Lainnya as neutral", () => {
	expect(VIOLATION_TYPES.map(violationTypeChartToken)).toEqual([
		"--chart-1",
		"--chart-2",
		"--chart-3",
		"--chart-4",
		"--chart-5",
		"--chart-other",
	]);
	expect(violationTypeChartToken("UNKNOWN")).toBe("--chart-other");
	expect(violationTypeChartToken(null)).toBe("--chart-other");
});
