import type { ActiveIdentity } from "@resora/auth/sr-access";
import {
	isValidSrAssignment,
	officialDepartments,
} from "@resora/db/organization";
import {
	canAccessPersonalSr,
	canManageInternalAttendanceManually,
	canManageInternalEvent,
	hasSuperadminPrivilege,
} from "./identity-policy";

export const permissionCodes = [
	"ATTENDANCE_MANUAL_MANAGE",
	"EVALUATION_MANUAL_MANAGE",
	"EVALUATION_SETUP_MANAGE",
	"CLEAN_DORM_PERIOD_MANAGE",
] as const;
export type PermissionCode = (typeof permissionCodes)[number];
export const permissionCatalog = [
	{
		code: permissionCodes[0],
		category: "HCO",
		categoryLabel: "HCO",
		label: "Input & Koreksi Absensi Manual",
		description:
			"Mengizinkan input dan koreksi kehadiran manual serta akses audit terkait.",
		eligibleDepartment: "HCO",
	},
	{
		code: permissionCodes[1],
		category: "HCO",
		categoryLabel: "HCO",
		label: "Input, Edit Manual & Konfigurasi Penilaian SR",
		description:
			"Mengizinkan input/koreksi nilai manual, konfigurasi awal periode/jabatan/bobot, dan moderasi komentar pada modul Penilaian SR.",
		eligibleDepartment: "HCO",
	},
	{
		code: permissionCodes[2],
		category: "PENILAIAN",
		categoryLabel: "Penilaian SR",
		label: "Kelola Pengaturan Penilaian SR",
		description:
			"Mengizinkan pengelolaan periode, bobot, jadwal, kategori event, dan kunci periode penilaian SR. Hanya untuk anggota HCO, diberikan oleh KADEP HCO atau Superadmin; tidak termasuk membuka revisi.",
		eligibleDepartment: "HCO",
	},
	{
		code: permissionCodes[3],
		category: "KEBERSIHAN",
		categoryLabel: "Kebersihan kamar",
		label: "Kelola periode inspeksi kamar",
		description:
			"Membuka dan mengubah periode inspeksi kamar, serta melihat kemajuan semua gedung. Untuk anggota ADAPTIF.",
		eligibleDepartment: "ADAPTIF",
	},
] as const;

const officialDepartmentCodes = new Set<string>(
	officialDepartments.map((row) => row.code),
);

export function applicablePermissions(
	departmentCode: string | null | undefined,
) {
	if (!departmentCode || !officialDepartmentCodes.has(departmentCode))
		return [];
	return permissionCatalog.filter(
		(permission) => permission.eligibleDepartment === departmentCode,
	);
}

export function eligibleForManualGrant(
	identity: ActiveIdentity | null | undefined,
) {
	return (
		identity?.actor === "SR" &&
		identity.departmentCode === "HCO" &&
		canManageInternalEvent(identity)
	);
}

export function eligibleForEvaluationSetupGrant(
	identity: ActiveIdentity | null | undefined,
) {
	return (
		canAccessPersonalSr(identity) &&
		identity.departmentCode === "HCO" &&
		isValidSrAssignment(identity.departmentCode, identity.positionCode)
	);
}

export function canAdministerPermission(
	identity: ActiveIdentity | null | undefined,
	permissionCode: PermissionCode,
) {
	if (hasSuperadminPrivilege(identity)) return true;
	// Pedoman §12: KADEP HCO gives HCO members setup and attendance access.
	if (
		permissionCode === "EVALUATION_SETUP_MANAGE" ||
		permissionCode === "ATTENDANCE_MANUAL_MANAGE"
	) {
		return canManageInternalAttendanceManually(identity);
	}
	return false;
}

export function canAdministerAnyPermission(
	identity: ActiveIdentity | null | undefined,
) {
	return (
		hasSuperadminPrivilege(identity) ||
		canManageInternalAttendanceManually(identity)
	);
}

export function needsManualGrant(identity: ActiveIdentity | null | undefined) {
	return (
		eligibleForManualGrant(identity) &&
		!canManageInternalAttendanceManually(identity)
	);
}

export function manualPermissionState(
	identity: ActiveIdentity | null | undefined,
	explicit: boolean,
) {
	const intrinsic = canManageInternalAttendanceManually(identity);
	return {
		intrinsic,
		explicit,
		effective: intrinsic || (explicit && eligibleForManualGrant(identity)),
		eligibleForGrant: needsManualGrant(identity),
	};
}

export function evaluationSetupPermissionState(
	identity: ActiveIdentity | null | undefined,
	explicit: boolean,
) {
	const intrinsic = canManageInternalAttendanceManually(identity);
	const eligible = eligibleForEvaluationSetupGrant(identity);
	return {
		intrinsic,
		explicit,
		effective: intrinsic || (explicit && eligible),
		eligibleForGrant: eligible && !intrinsic,
	};
}

/** Kadep Adaptif dan superadmin mengelola periode inspeksi; anggota Adaptif lain perlu diberi izin. */
export function cleanDormPermissionState(
	identity: ActiveIdentity | null | undefined,
	explicit: boolean,
) {
	const eligible =
		canAccessPersonalSr(identity) && identity.departmentCode === "ADAPTIF";
	const intrinsic =
		hasSuperadminPrivilege(identity) ||
		(eligible && identity.positionCode === "KADEP");
	return {
		intrinsic,
		explicit,
		effective: intrinsic || (explicit && eligible),
		eligibleForGrant: eligible && !intrinsic,
	};
}

export function permissionState(
	identity: ActiveIdentity | null | undefined,
	permissionCode: PermissionCode,
	explicit: boolean,
) {
	if (permissionCode === "CLEAN_DORM_PERIOD_MANAGE")
		return cleanDormPermissionState(identity, explicit);
	if (permissionCode === "EVALUATION_SETUP_MANAGE") {
		return evaluationSetupPermissionState(identity, explicit);
	}
	return manualPermissionState(identity, explicit);
}
