import { expect, test } from "bun:test";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import { jakartaDate as wibDate } from "../../utils/time";
import {
	canManageAspiration,
	canSubmitAspiration,
} from "../identity/identity.public";
import {
	ASPIRATION_TRANSITIONS,
	aspirationListSchema,
	aspirationPublicListSchema,
	aspirationStatusSchema,
	aspirationSubmitSchema,
} from "./aspiration.contracts";
import { aspirationSubjectKey } from "./aspiration.service";

function sr(
	departmentCode: string,
	positionCode: string,
	extra: Partial<ActiveIdentity> = {},
): ActiveIdentity {
	return {
		userId: `synthetic-${departmentCode}-${positionCode}`,
		actor: "SR",
		nim: "0000000001",
		isActive: true,
		mustChangePassword: false,
		isSuperadmin: false,
		departmentCode,
		positionCode,
		buildingId: "synthetic-building",
		...extra,
	} as ActiveIdentity;
}

const dt = {
	userId: "synthetic-dt",
	actor: "DT",
	nim: "0000000009",
	isActive: true,
	mustChangePassword: false,
	isSuperadmin: false,
} as ActiveIdentity;

const systemAdmin = {
	userId: "synthetic-admin",
	actor: "SYSTEM_ADMIN",
	username: "admin",
	isActive: true,
	mustChangePassword: false,
	isSuperadmin: true,
} as ActiveIdentity;

test("submit policy: active SR and DT only; inactive or system admin denied", () => {
	expect(canSubmitAspiration(sr("MEDIA", "ANGGOTA"))).toBe(true);
	expect(canSubmitAspiration(sr("HCO", "KADEP"))).toBe(true);
	expect(canSubmitAspiration(dt)).toBe(true);
	expect(canSubmitAspiration(sr("MEDIA", "ANGGOTA", { isActive: false }))).toBe(
		false,
	);
	expect(
		canSubmitAspiration(
			sr("MEDIA", "ANGGOTA", {
				passwordResetRequired: true,
			} as Partial<ActiveIdentity>),
		),
	).toBe(false);
	expect(canSubmitAspiration(systemAdmin)).toBe(false);
	expect(canSubmitAspiration(null)).toBe(false);
});

test("manage policy: every HCO position and SUPERADMIN; others denied", () => {
	for (const position of ["KADEP", "SEKDEP", "ANGGOTA"])
		expect(canManageAspiration(sr("HCO", position))).toBe(true);
	expect(canManageAspiration(sr("MEDIA", "KADEP"))).toBe(false);
	expect(canManageAspiration(sr("INTI", "KETUM"))).toBe(false);
	expect(canManageAspiration(sr("HCO", "ANGGOTA", { isActive: false }))).toBe(
		false,
	);
	expect(canManageAspiration(sr("INTI", "KETUM", { isSuperadmin: true }))).toBe(
		true,
	);
	expect(canManageAspiration(systemAdmin)).toBe(true);
	expect(canManageAspiration(dt)).toBe(false);
});

test("submission requires policy acknowledgement and bounded plain text", () => {
	const valid = {
		category: "SARAN",
		body: "Mohon jam malam ruang belajar diperpanjang.",
		targetBuildingId: null,
		acknowledgedPolicy: true,
	};
	expect(aspirationSubmitSchema.safeParse(valid).success).toBe(true);
	expect(
		aspirationSubmitSchema.safeParse({ ...valid, acknowledgedPolicy: false })
			.success,
	).toBe(false);
	expect(
		aspirationSubmitSchema.safeParse({ ...valid, body: "pendek" }).success,
	).toBe(false);
	expect(
		aspirationSubmitSchema.safeParse({ ...valid, body: "a".repeat(2001) })
			.success,
	).toBe(false);
	expect(
		aspirationSubmitSchema.safeParse({ ...valid, category: "LAINNYA" }).success,
	).toBe(false);
	expect(
		aspirationSubmitSchema.safeParse({ ...valid, body: "isi\u0000tidak valid" })
			.success,
	).toBe(false);
	// No client-supplied identity fields are accepted.
	expect(
		aspirationSubmitSchema.safeParse({ ...valid, userId: "x" }).success,
	).toBe(false);
});

test("rejection needs a reason; reason only allowed for rejection", () => {
	const base = {
		aspirationId: "00000000-0000-4000-8000-000000000000",
		expectedVersion: 1,
	};
	expect(
		aspirationStatusSchema.safeParse({ ...base, status: "DITOLAK" }).success,
	).toBe(false);
	expect(
		aspirationStatusSchema.safeParse({
			...base,
			status: "DITOLAK",
			rejectionReason: "SPAM",
		}).success,
	).toBe(true);
	expect(
		aspirationStatusSchema.safeParse({
			...base,
			status: "DITINJAU",
			rejectionReason: "SPAM",
		}).success,
	).toBe(false);
});

test("status transitions follow the FR follow-up flow", () => {
	expect(ASPIRATION_TRANSITIONS.MASUK).toEqual(["DITINJAU", "DITOLAK"]);
	expect(ASPIRATION_TRANSITIONS.MASUK).not.toContain("SELESAI");
	expect(ASPIRATION_TRANSITIONS.DITOLAK).toEqual(["DITINJAU"]);
});

test("list and public schemas bound inputs", () => {
	expect(
		aspirationListSchema.safeParse({ from: "2026-11-30", to: "2026-11-01" })
			.success,
	).toBe(false);
	expect(aspirationListSchema.safeParse({ limit: 51 }).success).toBe(false);
	expect(aspirationPublicListSchema.parse({ limit: "5" }).limit).toBe(5);
	expect(
		aspirationPublicListSchema.safeParse({ status: "MASUK" }).success,
	).toBe(false);
});

test("subject key is a keyed, stable 64-hex digest that does not contain the ID", () => {
	const key = aspirationSubjectKey("secret-a", "user-123");
	expect(key).toMatch(/^[0-9a-f]{64}$/);
	expect(aspirationSubjectKey("secret-a", "user-123")).toBe(key);
	expect(aspirationSubjectKey("secret-b", "user-123")).not.toBe(key);
	expect(aspirationSubjectKey("secret-a", "user-124")).not.toBe(key);
	expect(key).not.toContain("user");
});

test("quota day follows Asia/Jakarta", () => {
	expect(wibDate(new Date("2026-11-30T16:59:59Z"))).toBe("2026-11-30");
	expect(wibDate(new Date("2026-11-30T17:00:00Z"))).toBe("2026-12-01");
});
