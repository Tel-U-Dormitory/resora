import {
	type ActiveDitmawaIdentity,
	type ActiveDtIdentity,
	type ActiveIdentity,
	type ActiveSrIdentity,
	requiresPasswordChange,
} from "@resora/auth/sr-access";
import { isValidSrAssignment } from "@resora/db/organization";

// Use only server-derived ctx.identity after protectedProcedure validates the session.
// Resource state/invitation/reason/audit checks remain in their owning domain.
type Identity = ActiveIdentity | null | undefined;

export function canAccessPersonalSr(
	identity: Identity,
): identity is ActiveSrIdentity {
	return (
		identity?.actor === "SR" &&
		identity.isActive === true &&
		!requiresPasswordChange(identity)
	);
}

export function canAccessPersonalDt(
	identity: Identity,
): identity is ActiveDtIdentity {
	return (
		identity?.actor === "DT" &&
		identity.isActive === true &&
		!requiresPasswordChange(identity)
	);
}

// Ditmawa (pengawas institusi eksternal): akun DITMAWA aktif tanpa kewajiban ganti
// password. Ini hanya gerbang masuk; cakupan data dan field dibatasi modul dashboard.
export function canAccessDitmawaDashboard(
	identity: Identity,
): identity is ActiveDitmawaIdentity {
	return (
		identity?.actor === "DITMAWA" &&
		identity.isActive === true &&
		!requiresPasswordChange(identity)
	);
}

// Pengelola DT: Departemen Adaptif aktif dan SUPERADMIN sah.
export function canManageDt(identity: Identity) {
	return (
		hasSuperadminPrivilege(identity) ||
		(canAccessPersonalSr(identity) &&
			identity != null &&
			isValidSrAssignment(identity.departmentCode, identity.positionCode) &&
			identity.departmentCode === "ADAPTIF")
	);
}

// Editor CMS website (P1-02): seluruh SR aktif Departemen MEDIA dan SUPERADMIN sah.
export function canManageCms(identity: Identity) {
	return (
		hasSuperadminPrivilege(identity) ||
		(canAccessPersonalSr(identity) &&
			identity != null &&
			isValidSrAssignment(identity.departmentCode, identity.positionCode) &&
			identity.departmentCode === "MEDIA")
	);
}

// Pengirim aspirasi anonim (PX-02 D1): SR aktif dan DT aktif. Maba/penghuni lain
// menyusul setelah memiliki akun. SYSTEM_ADMIN tidak mengirim aspirasi.
export function canSubmitAspiration(identity: Identity) {
	return canAccessPersonalSr(identity) || canAccessPersonalDt(identity);
}

// Pengelola aspirasi (PX-02 D2): SR aktif Departemen HCO dan SUPERADMIN sah.
// Publikasi memakai maker-checker di service (D3), bukan peran terpisah.
export function canManageAspiration(identity: Identity) {
	return (
		hasSuperadminPrivilege(identity) ||
		(canAccessPersonalSr(identity) &&
			identity != null &&
			isValidSrAssignment(identity.departmentCode, identity.positionCode) &&
			identity.departmentCode === "HCO")
	);
}

// Berita Acara Harian (PX-03 D1): penulis laporan adalah SR aktif dengan penugasan
// sah. DT menunggu ACC PM (FR-LOG-001/008) dan belum diberi akses.
export function canWriteDailyLog(identity: Identity) {
	return (
		canAccessPersonalSr(identity) &&
		identity != null &&
		isValidSrAssignment(identity.departmentCode, identity.positionCode)
	);
}

export type DailyLogOversight =
	| { kind: "ALL" }
	| { kind: "DEPARTMENT"; departmentCode: string }
	| null;

// Pengawas berita acara (PX-03 D3): Pimpinan SR (Departemen INTI) dan SUPERADMIN
// sah mengawasi seluruh laporan; KADEP mengawasi laporan departemennya. Kepala
// gedung belum ada di data organisasi (TBD).
export function dailyLogOversight(identity: Identity): DailyLogOversight {
	if (hasSuperadminPrivilege(identity)) return { kind: "ALL" };
	if (!canWriteDailyLog(identity) || identity?.actor !== "SR") return null;
	if (identity.departmentCode === "INTI") return { kind: "ALL" };
	if (identity.positionCode === "KADEP")
		return { kind: "DEPARTMENT", departmentCode: identity.departmentCode };
	return null;
}

export function canAccessDailyLog(identity: Identity) {
	return canWriteDailyLog(identity) || dailyLogOversight(identity) !== null;
}

// Shared operational gate; SUPERADMIN overrides department/position, never eligibility.
export function canManageInternalEvent(identity: Identity) {
	return (
		hasSuperadminPrivilege(identity) ||
		(canAccessPersonalSr(identity) &&
			identity != null &&
			isValidSrAssignment(identity.departmentCode, identity.positionCode) &&
			identity.departmentCode === "HCO")
	);
}

export function canManageInternalAttendanceManually(identity: Identity) {
	return (
		canManageInternalEvent(identity) &&
		(hasSuperadminPrivilege(identity) ||
			(identity?.actor === "SR" && identity.positionCode === "KADEP"))
	);
}

export function canManageCommittee(identity: Identity) {
	return (
		identity != null &&
		!requiresPasswordChange(identity) &&
		(hasSuperadminPrivilege(identity) ||
			(canAccessPersonalSr(identity) &&
				isValidSrAssignment(identity.departmentCode, identity.positionCode) &&
				identity.departmentCode === "HCO"))
	);
}

// Reporting access is separate from authority to change event classification.
export function canReadAttendancePoints(identity: Identity) {
	return (
		identity != null &&
		!requiresPasswordChange(identity) &&
		(hasSuperadminPrivilege(identity) ||
			(canAccessPersonalSr(identity) &&
				isValidSrAssignment(identity.departmentCode, identity.positionCode) &&
				identity.departmentCode === "HCO"))
	);
}

// Scoring classification is intrinsic authority, never an explicit manual-attendance grant.
export function canManageEventScoring(identity: Identity) {
	return (
		identity != null &&
		!requiresPasswordChange(identity) &&
		(hasSuperadminPrivilege(identity) ||
			(canAccessPersonalSr(identity) &&
				isValidSrAssignment(identity.departmentCode, identity.positionCode) &&
				identity.departmentCode === "HCO" &&
				identity.positionCode === "KADEP"))
	);
}

export function canReadBroadcast(identity: Identity) {
	return (
		identity != null &&
		!requiresPasswordChange(identity) &&
		(hasSuperadminPrivilege(identity) ||
			(canAccessPersonalSr(identity) &&
				isValidSrAssignment(identity.departmentCode, identity.positionCode)))
	);
}

export function canManageBroadcast(identity: Identity) {
	return (
		canReadBroadcast(identity) &&
		(hasSuperadminPrivilege(identity) ||
			(identity?.actor === "SR" &&
				(identity.departmentCode === "INTI" ||
					identity.positionCode === "KADEP")))
	);
}

// Includes general-activity manual attendance: no KADEP requirement.
export function canOperateGeneralActivity(identity: Identity) {
	return (
		hasSuperadminPrivilege(identity) ||
		(canAccessPersonalSr(identity) && identity.departmentCode === "ADAPTIF")
	);
}

export function hasSuperadminPrivilege(identity: Identity) {
	return (
		identity?.isActive === true &&
		identity.mustChangePassword === false &&
		identity?.isSuperadmin === true &&
		(identity.actor === "SYSTEM_ADMIN" ||
			(identity.actor === "SR" &&
				isValidSrAssignment(identity.departmentCode, identity.positionCode)))
	);
}
