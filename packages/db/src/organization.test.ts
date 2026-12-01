import { expect, test } from "bun:test";
import {
	compareBuildingCodes,
	getDormitoryClassification,
	officialBuildingCodes,
	officialBuildings,
} from "./organization";

test("canonical Identity buildings have the supplied classifications and retain existing codes and names", () => {
	const male = Array.from({ length: 10 }, (_, index) => String(index + 1));
	const female = ["A", "B", "C", "D", "E", "F", "11", "12"];
	const codes: readonly string[] = officialBuildingCodes;
	expect(codes).toHaveLength(18);
	expect(new Set(codes)).toEqual(new Set([...male, ...female]));
	for (const code of male)
		expect(getDormitoryClassification(code)).toBe("male");
	for (const code of female)
		expect(getDormitoryClassification(code)).toBe("female");
	expect(getDormitoryClassification("13")).toBeNull();
	expect(officialBuildings).toContainEqual({ code: "11", name: "Gedung 11" });
	expect([...codes].sort(compareBuildingCodes)).toEqual([
		...male,
		"11",
		"12",
		...female.slice(0, 6),
	]);
});
