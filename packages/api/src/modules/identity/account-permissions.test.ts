import { expect, test } from "bun:test";
import type { ActiveSrIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import { setAccountPermissionSchema } from "./account-permissions";
import {
	canManageEvaluationSetup,
	canManageManualAttendance,
	canManageManualEvaluation,
} from "./identity.public";
import {
	canManageBroadcast,
	canManageCommittee,
	canManageInternalEvent,
	hasSuperadminPrivilege,
} from "./identity-policy";
import {
	applicablePermissions,
	canAdministerPermission,
	evaluationSetupPermissionState,
	manualPermissionState,
	permissionCatalog,
} from "./permission-catalog";

const identity: ActiveSrIdentity = {
	userId: "synthetic",
	actor: "SR",
	nim: "00001",
	isActive: true,
	mustChangePassword: false,
	departmentCode: "HCO",
	positionCode: "ANGGOTA",
	buildingId: "building",
	isSuperadmin: false,
};
test("typed permission catalog and strict management inputs reject arbitrary privileges/ownership", () => {
	expect(permissionCatalog).toHaveLength(4);
	expect(permissionCatalog[0]).toMatchObject({
		code: "ATTENDANCE_MANUAL_MANAGE",
		category: "HCO",
		categoryLabel: "HCO",
		eligibleDepartment: "HCO",
	});
	expect(permissionCatalog[1]).toMatchObject({
		code: "EVALUATION_MANUAL_MANAGE",
		category: "HCO",
		categoryLabel: "HCO",
		eligibleDepartment: "HCO",
	});
	expect(permissionCatalog[2]).toMatchObject({
		code: "EVALUATION_SETUP_MANAGE",
		category: "PENILAIAN",
		categoryLabel: "Penilaian SR",
		eligibleDepartment: "HCO",
	});
	for (const permissionCode of [
		"EVALUATION_MANUAL_MANAGE",
		"EVALUATION_SETUP_MANAGE",
	]) {
		expect(
			setAccountPermissionSchema.safeParse({
				userId: "synthetic",
				permissionCode,
				enabled: true,
			}).success,
		).toBe(true);
	}
	for (const permissionCode of ["SUPERADMIN", "ABSENSI", "UNKNOWN"])
		expect(
			setAccountPermissionSchema.safeParse({
				userId: "synthetic",
				permissionCode,
				enabled: true,
			}).success,
		).toBe(false);
	expect(
		setAccountPermissionSchema.safeParse({
			userId: "synthetic",
			permissionCode: "ATTENDANCE_MANUAL_MANAGE",
			enabled: true,
			grantedByUserId: "forged",
		}).success,
	).toBe(false);
});
test("applicable catalog follows structural department; HCO-only (A-11) except ADAPTIF's room inspections", () => {
	const kebersihan = permissionCatalog.filter(
		(item) => item.code === "CLEAN_DORM_PERIOD_MANAGE",
	);
	expect(applicablePermissions("ADAPTIF")).toEqual(kebersihan);
	expect(applicablePermissions("HCO")).toEqual(
		permissionCatalog.filter((item) => item.eligibleDepartment === "HCO"),
	);
	for (const department of [
		"RND",
		"MEDIA",
		"SOSIAL",
		"AKADEMIK",
		"SPIRITUAL",
		"INTI",
	]) {
		expect(applicablePermissions(department)).toEqual([]);
	}
	for (const department of ["UNKNOWN", null, undefined])
		expect(applicablePermissions(department)).toEqual([]);
});
test("setup and attendance admin authority allows Superadmin and KADEP HCO only", () => {
	const kadepHco = { ...identity, positionCode: "KADEP" as const };
	const superadmin = { ...identity, isSuperadmin: true };
	const rndKadep = {
		...identity,
		departmentCode: "RND",
		positionCode: "KADEP" as const,
	};

	expect(canAdministerPermission(kadepHco, "EVALUATION_SETUP_MANAGE")).toBe(
		true,
	);
	expect(canAdministerPermission(kadepHco, "ATTENDANCE_MANUAL_MANAGE")).toBe(
		true,
	);
	for (const other of [identity, rndKadep])
		expect(canAdministerPermission(other, "ATTENDANCE_MANUAL_MANAGE")).toBe(
			false,
		);
	expect(canAdministerPermission(kadepHco, "EVALUATION_MANUAL_MANAGE")).toBe(
		false,
	);
	expect(canAdministerPermission(superadmin, "EVALUATION_SETUP_MANAGE")).toBe(
		true,
	);
	expect(canAdministerPermission(superadmin, "ATTENDANCE_MANUAL_MANAGE")).toBe(
		true,
	);
	expect(canAdministerPermission(identity, "EVALUATION_SETUP_MANAGE")).toBe(
		false,
	);
	expect(canAdministerPermission(rndKadep, "EVALUATION_SETUP_MANAGE")).toBe(
		false,
	);
});
test("intrinsic/explicit/effective permissions retain structural role isolation and password gates", () => {
	for (const positionCode of ["KADEP", "SEKDEP", "ANGGOTA"]) {
		const sr = { ...identity, positionCode };
		expect(canManageCommittee(sr)).toBe(true);
		expect(manualPermissionState(sr, false).effective).toBe(
			positionCode === "KADEP",
		);
		expect(manualPermissionState(sr, true).effective).toBe(true);
		expect(manualPermissionState(sr, true).eligibleForGrant).toBe(
			positionCode !== "KADEP",
		);
		expect(canManageInternalEvent(sr)).toBe(true);
	}
	for (const sr of [
		{ ...identity, departmentCode: "RND" },
		{ ...identity, isActive: false },
		{ ...identity, positionCode: "KETUM" },
		{ ...identity, passwordResetRequired: true as const },
		{ ...identity, isSuperadmin: true, mustChangePassword: true },
	])
		expect(manualPermissionState(sr, true).effective).toBe(false);

	// A-11: EVALUATION_SETUP_MANAGE is grantable to active HCO members only.
	const rndMember = { ...identity, departmentCode: "RND" };
	expect(evaluationSetupPermissionState(rndMember, true)).toEqual({
		intrinsic: false,
		explicit: true,
		effective: false,
		eligibleForGrant: false,
	});
	expect(evaluationSetupPermissionState(identity, false)).toEqual({
		intrinsic: false,
		explicit: false,
		effective: false,
		eligibleForGrant: true,
	});
	expect(evaluationSetupPermissionState(identity, true)).toEqual({
		intrinsic: false,
		explicit: true,
		effective: true,
		eligibleForGrant: true,
	});
	for (const ineligible of [
		{ ...identity, isActive: false },
		{ ...identity, positionCode: "KETUM" },
		{ ...identity, passwordResetRequired: true as const },
		{ ...identity, isSuperadmin: true, mustChangePassword: true },
	]) {
		expect(evaluationSetupPermissionState(ineligible, true).effective).toBe(
			false,
		);
		expect(
			evaluationSetupPermissionState(ineligible, false).eligibleForGrant,
		).toBe(false);
	}

	const sr = {
		...identity,
		departmentCode: "RND",
		committeePositionCode: "KADEP",
	};
	expect(hasSuperadminPrivilege(sr)).toBe(false);
	expect(canManageCommittee(sr)).toBe(false);
	expect(canManageBroadcast(sr)).toBe(false);
	expect(manualPermissionState(sr, false).effective).toBe(false);
	expect(
		manualPermissionState({ ...identity, isSuperadmin: true }, false).intrinsic,
	).toBe(true);
});
test("grant lookup fails closed on database failure; non-eligible and intrinsic access avoid grant queries", async () => {
	const db = {
		select: () => {
			throw new Error("synthetic database unavailable");
		},
	} as unknown as Database;
	await expect(canManageManualAttendance(db, identity)).rejects.toThrow(
		"synthetic database unavailable",
	);
	expect(
		await canManageManualAttendance(db, { ...identity, departmentCode: "RND" }),
	).toBe(false);
	expect(
		await canManageManualAttendance(db, { ...identity, positionCode: "KADEP" }),
	).toBe(true);
	await expect(canManageManualEvaluation(db, identity)).rejects.toThrow(
		"synthetic database unavailable",
	);
	expect(
		await canManageManualEvaluation(db, { ...identity, departmentCode: "RND" }),
	).toBe(false);
	expect(
		await canManageManualEvaluation(db, { ...identity, positionCode: "KADEP" }),
	).toBe(true);
	await expect(canManageEvaluationSetup(db, identity)).rejects.toThrow(
		"synthetic database unavailable",
	);
	expect(
		await canManageEvaluationSetup(db, { ...identity, departmentCode: "RND" }),
	).toBe(false);
	expect(
		await canManageEvaluationSetup(db, { ...identity, positionCode: "KADEP" }),
	).toBe(true);
	expect(
		await canManageEvaluationSetup(db, {
			...identity,
			isActive: false,
		}),
	).toBe(false);
});
