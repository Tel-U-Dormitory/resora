import { expect, test } from "bun:test";
import type {
	ActiveDtIdentity,
	ActiveIdentity,
	ActiveSrIdentity,
} from "@resora/auth/sr-access";
import { canViewDtLeaderboard } from "./identity-policy";
import * as access from "./permission-catalog";

// Kelola semua gedung dan absensi DT hanya untuk Kadep Adaptif, PIC Dorm Team, dan superadmin.
// SR lain, dari departemen mana pun, hanya mengurus DT di gedungnya.

function sr(
	departmentCode: string,
	positionCode: string,
	overrides: Partial<ActiveSrIdentity> = {},
): ActiveSrIdentity {
	return {
		userId: "synthetic",
		actor: "SR",
		nim: "00001",
		isActive: true,
		mustChangePassword: false,
		departmentCode,
		positionCode,
		buildingId: "gedung-a",
		isSuperadmin: false,
		...overrides,
	};
}
const systemAdmin: ActiveIdentity = {
	userId: "synthetic-system",
	actor: "SYSTEM_ADMIN",
	username: "resora.admin",
	isActive: true,
	mustChangePassword: false,
	isSuperadmin: true,
};
const dt = {
	userId: "synthetic-dt",
	actor: "DT",
	isActive: true,
	mustChangePassword: false,
} as ActiveDtIdentity;

const buildingActions = [
	"save",
	"activate",
	"reject",
	"assign",
	"resetPassword",
	"end",
] as const;
const managerActions = ["move", "extend", "archive"] as const;

test("Kadep Adaptif, PIC Dorm Team, dan superadmin mengelola DT semua gedung", () => {
	for (const [identity, isPic] of [
		[sr("ADAPTIF", "KADEP"), false],
		[sr("ADAPTIF", "ANGGOTA"), true],
		[sr("ADAPTIF", "SEKDEP"), true],
		[sr("RND", "ANGGOTA", { isSuperadmin: true }), false],
		[systemAdmin, false],
	] as const)
		expect(access.dtMemberScope(identity, isPic)).toBe("ALL");
});

test("SR lain dari departemen mana pun hanya mengelola DT gedungnya", () => {
	for (const identity of [
		sr("ADAPTIF", "ANGGOTA"),
		sr("ADAPTIF", "SEKDEP"),
		sr("HCO", "KADEP"),
		sr("HCO", "ANGGOTA"),
		sr("RND", "KADEP"),
		sr("MEDIA", "ANGGOTA"),
		sr("INTI", "KETUM"),
	])
		expect(access.dtMemberScope(identity, false)).toBe("OWN_BUILDING");
});

test("izin PIC yang tertinggal tidak berlaku di luar Adaptif", () => {
	for (const identity of [sr("HCO", "KADEP"), sr("RND", "ANGGOTA")]) {
		expect(access.dtMemberScope(identity, true)).toBe("OWN_BUILDING");
		expect(access.canManageDtAttendance(identity, true)).toBe(false);
	}
});

test("DT, akun nonaktif, dan penugasan tidak sah tidak mengelola siapa pun", () => {
	for (const identity of [
		null,
		dt,
		sr("ADAPTIF", "KADEP", { isActive: false }),
		sr("ADAPTIF", "KADEP", { passwordResetRequired: true }),
		sr("RND", "KETUM"),
	]) {
		expect(access.dtMemberScope(identity, true)).toBeNull();
		expect(access.canManageDtAttendance(identity, true)).toBe(false);
	}
});

test("SR gedung bisa mendaftarkan sampai menonaktifkan, tanpa memindah, memperpanjang, atau mengarsipkan", () => {
	for (const action of buildingActions)
		expect(access.canChangeDtMember("OWN_BUILDING", action)).toBe(true);
	for (const action of managerActions)
		expect(access.canChangeDtMember("OWN_BUILDING", action)).toBe(false);
});

test("pengelola semua gedung bisa melakukan semua aksi, dan tanpa cakupan tidak bisa apa pun", () => {
	for (const action of [...buildingActions, ...managerActions]) {
		expect(access.canChangeDtMember("ALL", action)).toBe(true);
		expect(access.canChangeDtMember(null, action)).toBe(false);
	}
});

test("QR, input, dan persetujuan absensi DT hanya untuk Kadep Adaptif, PIC, dan superadmin", () => {
	for (const [identity, isPic, allowed] of [
		[sr("ADAPTIF", "KADEP"), false, true],
		[sr("ADAPTIF", "ANGGOTA"), true, true],
		[systemAdmin, false, true],
		[sr("ADAPTIF", "ANGGOTA"), false, false],
		[sr("ADAPTIF", "SEKDEP"), false, false],
		[sr("HCO", "KADEP"), false, false],
		[sr("HCO", "ANGGOTA"), false, false],
		[sr("INTI", "KETUM"), false, false],
	] as const)
		expect(access.canManageDtAttendance(identity, isPic)).toBe(allowed);
});

test("leaderboard DT terbuka untuk semua SR, DT, dan superadmin", () => {
	for (const identity of [
		sr("ADAPTIF", "KADEP"),
		sr("HCO", "ANGGOTA"),
		sr("RND", "ANGGOTA"),
		dt,
		systemAdmin,
	])
		expect(canViewDtLeaderboard(identity)).toBe(true);
	for (const identity of [
		null,
		{ ...dt, isActive: false },
		sr("RND", "ANGGOTA", { isActive: false }),
		{ ...systemAdmin, isActive: false },
	])
		expect(canViewDtLeaderboard(identity)).toBe(false);
});
