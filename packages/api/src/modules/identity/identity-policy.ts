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

/** Leaderboard DT terbuka untuk semua SR, DT, dan superadmin. */
export const canViewDtLeaderboard = (identity: Identity) =>
	canAccessPersonalSr(identity) ||
	canAccessPersonalDt(identity) ||
	hasSuperadminPrivilege(identity);

/** Izin kehadiran diajukan peserta sendiri: SR aktif atau DT aktif. */
export function canSubmitExcuse(
	identity: Identity,
): identity is ActiveSrIdentity | ActiveDtIdentity {
	return canAccessPersonalSr(identity) || canAccessPersonalDt(identity);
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

// inDorm: SR aktif dengan penugasan sah dan DT aktif boleh memposting.
export function canWriteDailyLog(identity: Identity) {
	return (
		canAccessPersonalDt(identity) ||
		(canAccessPersonalSr(identity) &&
			isValidSrAssignment(identity.departmentCode, identity.positionCode))
	);
}

// Menyukai, berkomentar, dan merapikan postingan.
export function canReactDailyLog(identity: Identity) {
	return canWriteDailyLog(identity) || hasSuperadminPrivilege(identity);
}

// Ditmawa hanya membaca.
export function canAccessDailyLog(identity: Identity) {
	return canReactDailyLog(identity) || canAccessDitmawaDashboard(identity);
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

// Pengumuman sistem ditulis superadmin; semua akun membacanya.
export function canManageAnnouncement(identity: Identity) {
	return hasSuperadminPrivilege(identity);
}

// Pelanggaran, kebersihan kamar, dan kegiatan peserta luar.
export function canAccessDormOperations(identity: Identity) {
	return canAccessPersonalSr(identity) || hasSuperadminPrivilege(identity);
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
