import { expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { ActiveIdentity, ActiveSrIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import { userPermissionGrants } from "@resora/db/schema/identity";
import { getTableConfig, PgDialect } from "drizzle-orm/pg-core";
import {
	setAccountPermission,
	setAccountPermissionSchema,
} from "./account-permissions";
import {
	applicablePermissions,
	canAdministerPermission,
	permissionState,
} from "./permission-catalog";

// Superadmin membagi akses PIC per modul: PIC satu modul tidak menjadi KADEP penuh.
const PIC_CLEAN_DORM = "CLEAN_DORM_PERIOD_MANAGE";
const PIC_DT = "DT_MANAGE";
const picCodes = [PIC_CLEAN_DORM, PIC_DT] as const;
const hcoCodes = [
	"ATTENDANCE_MANUAL_MANAGE",
	"EVALUATION_MANUAL_MANAGE",
	"EVALUATION_SETUP_MANAGE",
] as const;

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
		buildingId: "building",
		isSuperadmin: false,
		...overrides,
	};
}

test("katalog Adaptif berisi tepat dua izin PIC yang terpisah", () => {
	const codes: string[] = applicablePermissions("ADAPTIF").map(
		(item) => item.code,
	);
	expect(codes.sort()).toEqual([...picCodes]);
});

test("izin PIC tidak ditawarkan ke departemen lain dan izin HCO tetap", () => {
	const hco: string[] = applicablePermissions("HCO").map((item) => item.code);
	expect(hco.sort()).toEqual([...hcoCodes]);
	for (const department of ["RND", "MEDIA", "SOSIAL", "INTI", null])
		expect(applicablePermissions(department)).toEqual([]);
});

test("skema tabel mengizinkan kode PIC tanpa menghapus kode lama", () => {
	const constraint = getTableConfig(userPermissionGrants).checks.find(
		(item) => item.name === "user_permission_grants_code_check",
	);
	if (!constraint) throw new Error("Permission code constraint required");
	const definition = new PgDialect().sqlToQuery(constraint.value).sql;
	for (const code of [...hcoCodes, ...picCodes])
		expect(definition).toContain(`'${code}'`);
});

test("migrasi terakhir untuk kode izin memuat semua kode", () => {
	const folder = resolve(import.meta.dir, "../../../../db/src/migrations");
	// Dari yang terbaru, dan berhenti di temuan pertama: riwayatnya panjang.
	let definition: string | undefined;
	for (const name of readdirSync(folder).sort().reverse()) {
		const file = join(folder, name, "migration.sql");
		if (!existsSync(file)) continue;
		definition = readFileSync(file, "utf8")
			.split(";")
			.findLast((statement) =>
				statement.includes(
					'CONSTRAINT "user_permission_grants_code_check" CHECK',
				),
			);
		if (definition) break;
	}
	if (!definition) throw new Error("Permission code migration required");
	for (const code of [...hcoCodes, ...picCodes])
		expect(definition).toContain(`'${code}'`);
});

for (const code of picCodes) {
	test(`${code}: input beri dan cabut diterima`, () => {
		for (const enabled of [true, false])
			expect(
				setAccountPermissionSchema.safeParse({
					userId: "synthetic",
					permissionCode: code,
					enabled,
				}).success,
			).toBe(true);
	});

	test(`${code}: anggota Adaptif hanya berhak selama izinnya aktif`, () => {
		for (const positionCode of ["ANGGOTA", "SEKDEP"]) {
			const member = sr("ADAPTIF", positionCode);
			expect(permissionState(member, code, true)).toEqual({
				intrinsic: false,
				explicit: true,
				effective: true,
				eligibleForGrant: true,
			});
			expect(permissionState(member, code, false).effective).toBe(false);
		}
	});

	test(`${code}: KADEP Adaptif dan SUPERADMIN berhak tanpa diberi izin`, () => {
		for (const identity of [
			sr("ADAPTIF", "KADEP"),
			sr("RND", "ANGGOTA", { isSuperadmin: true }),
		])
			expect(permissionState(identity, code, false)).toMatchObject({
				intrinsic: true,
				effective: true,
				eligibleForGrant: false,
			});
	});

	test(`${code}: departemen lain tidak berhak walau izinnya masih tercatat`, () => {
		for (const identity of [
			sr("HCO", "KADEP"),
			sr("HCO", "ANGGOTA"),
			sr("RND", "ANGGOTA"),
			sr("MEDIA", "KADEP"),
		])
			expect(permissionState(identity, code, true)).toMatchObject({
				intrinsic: false,
				effective: false,
				eligibleForGrant: false,
			});
	});

	test(`${code}: akun nonaktif atau wajib ganti kata sandi tidak berhak`, () => {
		for (const identity of [
			null,
			sr("ADAPTIF", "ANGGOTA", { isActive: false }),
			sr("ADAPTIF", "ANGGOTA", { passwordResetRequired: true }),
			sr("ADAPTIF", "KADEP", { passwordResetRequired: true }),
		] satisfies (ActiveIdentity | null)[])
			expect(permissionState(identity, code, true)).toMatchObject({
				effective: false,
				eligibleForGrant: false,
			});
	});

	test(`${code}: hanya SUPERADMIN yang bisa memberi izin`, async () => {
		expect(
			canAdministerPermission(
				sr("RND", "ANGGOTA", { isSuperadmin: true }),
				code,
			),
		).toBe(true);
		const db = {
			transaction: () => {
				throw new Error("Database must not be reached");
			},
		} as unknown as Database;
		for (const identity of [
			sr("ADAPTIF", "KADEP"),
			sr("ADAPTIF", "ANGGOTA"),
			sr("HCO", "KADEP"),
		]) {
			expect(canAdministerPermission(identity, code)).toBe(false);
			await expect(
				setAccountPermission(db, identity, {
					userId: "synthetic-target",
					permissionCode: code,
					enabled: true,
				}),
			).rejects.toThrow("SUPERADMIN_REQUIRED");
		}
	});
}

test("akun Adaptif tidak bisa memakai izin HCO", () => {
	for (const code of hcoCodes)
		for (const positionCode of ["KADEP", "ANGGOTA"])
			expect(
				permissionState(sr("ADAPTIF", positionCode), code, true).effective,
			).toBe(false);
});
