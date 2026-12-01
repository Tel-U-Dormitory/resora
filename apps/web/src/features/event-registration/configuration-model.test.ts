import { expect, test } from "bun:test";
import type { RegistrationConfiguration } from "@resora/api/modules/activity/activity.contracts";
import {
	emptyRegistration,
	parseRegistrationDraft,
	registrationDraft,
	registrationOperator,
} from "./configuration-model";

const saved = {
	eventId: "event",
	departmentCode: "RND",
	enabled: false,
	waitingListEnabled: false,
	confirmationRequired: false,
	opensAt: "2026-12-01T18:05:15.123Z",
	closesAt: "2026-12-02T01:00:00.000Z",
	capacity: 40,
	facts: {
		evaluatedAt: "2026-12-01T08:00:00.000Z",
		windowConfigured: true,
		openingReached: false,
		closingReached: false,
		eventStatus: "DRAFT",
		eventVisibility: "VISIBLE",
	},
} satisfies RegistrationConfiguration;

test("displays saved UTC windows in WIB and retains the exact instants during unrelated edits", () => {
	const draft = registrationDraft(saved);
	expect(draft.opensAt).toBe("2026-12-02T01:05:15");
	expect(draft.closesAt).toBe("2026-12-02T08:00:00");
	expect(draft.enabled).toBe(false);
	expect(
		parseRegistrationDraft({ ...draft, enabled: true }, saved).config,
	).toEqual({
		enabled: true,
		waitingListEnabled: false,
		confirmationRequired: false,
		window: { opensAt: saved.opensAt, closesAt: saved.closesAt },
		capacity: 40,
	});
	expect(
		parseRegistrationDraft({ ...draft, closesAt: "2026-12-02T09:00:00" }, saved)
			.config?.window?.closesAt,
	).toBe("2026-12-02T02:00:00.000Z");
});

test("validates incomplete, impossible, and incorrectly ordered windows", () => {
	const draft = registrationDraft(saved);
	expect(
		parseRegistrationDraft({ ...draft, opensAt: "", closesAt: "" }).errors,
	).toHaveProperty("opensAt");
	expect(
		parseRegistrationDraft({ ...draft, opensAt: "2026-02-30T01:00:00" }).errors,
	).toHaveProperty("opensAt");
	expect(
		parseRegistrationDraft({ ...draft, opensAt: "0000-01-01T00:00:00" }).errors,
	).toHaveProperty("opensAt");
	expect(
		parseRegistrationDraft({ ...draft, closesAt: draft.opensAt }).errors,
	).toHaveProperty("closesAt");
});

test("serializes optional settings and rejects capacity outside the API range", () => {
	expect(parseRegistrationDraft(emptyRegistration).config).toEqual({
		enabled: true,
		window: null,
		capacity: null,
	});
	for (const capacity of ["", "0", "-1", "1.5", "2e3", "2147483648"])
		expect(
			parseRegistrationDraft({ ...emptyRegistration, limited: true, capacity })
				.errors,
		).toHaveProperty("capacity");
	expect(
		parseRegistrationDraft({
			...emptyRegistration,
			limited: true,
			capacity: "2147483647",
		}).config?.capacity,
	).toBe(2_147_483_647);
});

test("requires a finite quota for a confirmation setting", () => {
	expect(
		parseRegistrationDraft({ ...emptyRegistration, confirmationRequired: true })
			.errors,
	).toHaveProperty("confirmationRequired");
	expect(
		parseRegistrationDraft({
			...registrationDraft(saved),
			confirmationRequired: true,
		}).config,
	).toMatchObject({ confirmationRequired: true, capacity: 40 });
});

test("only an eligible KADEP session exposes registration entry points", () => {
	const operator = {
		userId: "operator",
		actor: "SR",
		positionCode: "KADEP",
		requiresPasswordChange: false,
	};
	expect(registrationOperator(operator)).toBe("operator");
	expect(
		registrationOperator({ ...operator, actor: "SYSTEM_ADMIN" }),
	).toBeUndefined();
	expect(
		registrationOperator({ ...operator, positionCode: "ANGGOTA" }),
	).toBeUndefined();
	expect(
		registrationOperator({ ...operator, requiresPasswordChange: true }),
	).toBeUndefined();
	expect(registrationOperator(null)).toBeUndefined();
});
