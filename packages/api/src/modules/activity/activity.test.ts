import { expect, test } from "bun:test";
import type { ActiveSrIdentity } from "@resora/auth/sr-access";
import { registrationDepartment } from "../../application/activity-registration";
import { registrationConfigSchema } from "./activity.contracts";

test("registration configuration validates capacity, time order, and input shape", () => {
	const base = { enabled: true, window: null, capacity: 20 };
	expect(registrationConfigSchema.parse(base)).toEqual(base);
	expect(
		registrationConfigSchema.parse({ ...base, capacity: null }).capacity,
	).toBeNull();
	const opensAt = "2026-12-01T09:00:00+07:00";
	const closesAt = "2026-12-01T03:00:00Z";
	expect(
		registrationConfigSchema.safeParse({
			...base,
			window: { opensAt, closesAt },
		}).success,
	).toBe(true);
	for (const invalid of [
		{ ...base, capacity: 0 },
		{ ...base, capacity: -1 },
		{ ...base, capacity: 1.5 },
		{ ...base, capacity: 2_147_483_648 },
		{ ...base, departmentCode: "HCO" },
		{ ...base, window: { opensAt, closesAt: "2026-12-01T02:00:00Z" } },
		{ ...base, window: { opensAt: "2026-12-01T09:00:00", closesAt } },
		{ ...base, window: { opensAt } },
	])
		expect(registrationConfigSchema.safeParse(invalid).success).toBe(false);
});

test("the registration operator must be an active KADEP and uses their own department", () => {
	const kadep: ActiveSrIdentity = {
		actor: "SR",
		userId: "operator",
		nim: "0123",
		departmentCode: "RND",
		positionCode: "KADEP",
		buildingId: "building",
		isActive: true,
		isSuperadmin: false,
		mustChangePassword: false,
	};
	expect(registrationDepartment(kadep)).toBe("RND");
	for (const identity of [
		null,
		{ ...kadep, isActive: false },
		{ ...kadep, positionCode: "ANGGOTA", isSuperadmin: true },
		{ ...kadep, mustChangePassword: true, isSuperadmin: true },
	])
		expect(() => registrationDepartment(identity)).toThrow();
});
