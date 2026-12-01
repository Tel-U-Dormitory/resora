import { expect, test } from "bun:test";
import type { ActiveSrIdentity } from "@resora/auth/sr-access";
import { registrationDepartment } from "../../application/activity-registration";
import { activityRouter } from "../../transport/activity.router";
import {
	managedRegistrationEventsSchema,
	registrationConfigSchema,
} from "./activity.contracts";
import { evaluateRegistrationFacts } from "./registration-facts";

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

test("managed listing accepts only bounded pagination inputs", () => {
	expect(managedRegistrationEventsSchema.parse({})).toEqual({
		offset: 0,
		limit: 20,
	});
	for (const input of [
		{ departmentCode: "RND" },
		{ offset: -1 },
		{ offset: 0.5 },
		{ limit: 0 },
		{ limit: 51 },
	])
		expect(managedRegistrationEventsSchema.safeParse(input).success).toBe(
			false,
		);
});

test("participant status is routed while policy-dependent catalog and writes remain unavailable", () => {
	expect(Object.keys(activityRouter._def.procedures).sort()).toEqual([
		"configure",
		"create",
		"exportRegistrationReport",
		"getConfiguration",
		"getMyRegistration",
		"getMyRegistrationDetail",
		"getRegistrationReport",
		"listManagedEvents",
		"listRegistrationSessions",
		"myRegistrationHistory",
		"saveRegistrationSession",
	]);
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

test("registration facts distinguish absent, upcoming, reached, and elapsed boundaries", () => {
	const opensAt = new Date("2026-12-01T09:00:00+07:00");
	const closesAt = new Date("2026-12-01T03:00:00Z");
	const event = { status: "PUBLISHED", visibility: "HIDDEN" } as const;
	const window = { opensAt, closesAt };
	for (const [now, openingReached, closingReached] of [
		[new Date(opensAt.getTime() - 1), false, false],
		[opensAt, true, false],
		[new Date(closesAt.getTime() - 1), true, false],
		[closesAt, true, true],
		[new Date(closesAt.getTime() + 1), true, true],
	] as const)
		expect(evaluateRegistrationFacts(window, event, now)).toEqual({
			evaluatedAt: now.toISOString(),
			windowConfigured: true,
			openingReached,
			closingReached,
			eventStatus: "PUBLISHED",
			eventVisibility: "HIDDEN",
		});
	expect(
		evaluateRegistrationFacts(
			{ opensAt: null, closesAt: null },
			event,
			opensAt,
		),
	).toMatchObject({
		windowConfigured: false,
		openingReached: null,
		closingReached: null,
	});
});
