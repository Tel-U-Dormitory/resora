import { expect, test } from "bun:test";
import type { ActiveSrIdentity } from "@resora/auth/sr-access";
import {
	canSelfCancel,
	canSelfRegister,
} from "../../application/activity-participants";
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

test("activity router exposes management and participant registration procedures", () => {
	expect(Object.keys(activityRouter._def.procedures).sort()).toEqual([
		"cancelRegistration",
		"configure",
		"create",
		"exportRegistrationReport",
		"getConfiguration",
		"getMyRegistration",
		"getMyRegistrationDetail",
		"getParticipantRegistrationState",
		"getRegistrationReport",
		"listManagedEvents",
		"listRegistrationSessions",
		"myRegistrationHistory",
		"register",
		"saveRegistrationSession",
	]);
});

test("self-registration and self-cancellation policies enforce internal actor and schedule window", () => {
	const sr: ActiveSrIdentity = {
		actor: "SR",
		userId: "participant",
		nim: "0124",
		departmentCode: "RND",
		positionCode: "ANGGOTA",
		buildingId: "building",
		isActive: true,
		isSuperadmin: false,
		mustChangePassword: false,
	};
	const opensAt = new Date("2026-12-01T08:00:00Z");
	const closesAt = new Date("2026-12-05T08:00:00Z");
	const base = {
		identity: sr,
		event: {
			id: "event-1",
			title: "Event",
			description: "",
			startsAt: new Date("2026-12-06T08:00:00Z"),
			endsAt: new Date("2026-12-06T10:00:00Z"),
			status: "PUBLISHED" as const,
			visibility: "VISIBLE" as const,
			organizationContext: "STRUCTURAL" as const,
			committeeId: null,
		},
		config: {
			eventId: "event-1",
			departmentCode: "RND",
			enabled: true,
			waitingListEnabled: false,
			confirmationRequired: false,
			opensAt,
			closesAt,
			capacity: 10,
		},
		registration: null,
		now: new Date("2026-12-02T08:00:00Z"),
	};

	expect(canSelfRegister(base)).toBe(true);
	expect(
		canSelfRegister({ ...base, now: new Date("2026-11-30T08:00:00Z") }),
	).toBe(false);
	expect(canSelfRegister({ ...base, now: closesAt })).toBe(false);
	expect(
		canSelfRegister({
			...base,
			identity: {
				actor: "SYSTEM_ADMIN",
				userId: "admin",
				username: "admin",
				isActive: true,
				isSuperadmin: true,
				mustChangePassword: false,
			},
		}),
	).toBe(false);

	const registered = {
		...base,
		registration: {
			registrationId: "reg-1",
			eventId: "event-1",
			status: "REGISTERED" as const,
			registeredAt: "2026-12-02T07:00:00Z",
			cancelledAt: null,
		},
	};
	expect(canSelfCancel(registered)).toBe(true);
	expect(canSelfCancel({ ...registered, now: closesAt })).toBe(false);
	expect(canSelfCancel(base)).toBe(false);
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
