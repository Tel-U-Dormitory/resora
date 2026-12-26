import { expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import type { ObjectStorage } from "@resora/storage";
import { getTableName, type SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import {
	createExcuseUploadIntent,
	excuseDetail,
	listEventExcuseRequests,
	listMyExcuseRequests,
	reviewExcuseRequest,
	submitExcuseRequest,
} from "../attendance.public";

const FORBIDDEN = { code: "FORBIDDEN" };

const sr = (departmentCode: string, positionCode: string, lain = {}) => ({
	actor: "SR",
	departmentCode,
	positionCode,
	isSuperadmin: false,
	pic: false,
	...lain,
});
const bukanSr = (actor: string, isSuperadmin = false) => ({
	...sr("", "", { actor, isSuperadmin }),
	departmentCode: null,
	positionCode: null,
});

/** Data rekaan. `pic` berarti memegang hak DT_MANAGE. */
const ORANG = {
	hco: sr("HCO", "KADEP"),
	kadepAdaptif: sr("ADAPTIF", "KADEP"),
	pic: sr("ADAPTIF", "ANGGOTA", { pic: true }),
	anggotaAdaptif: sr("ADAPTIF", "ANGGOTA"),
	srBiasa: sr("RND", "ANGGOTA"),
	superadmin: bukanSr("SYSTEM_ADMIN", true),
	ditmawa: bukanSr("DITMAWA"),
	dt: bukanSr("DT"),
	dtLain: bukanSr("DT"),
};
type Nama = keyof typeof ORANG;
type Baris = Record<string, unknown>;

/**
 * Pengganti database: layanan yang diuji tetap yang asli.
 * Barisnya disaring menurut akun, izin, dan status yang disebut di klausa WHERE.
 */
function siapkan() {
	const event = {
		id: randomUUID(),
		title: "Kegiatan uji",
		status: "PUBLISHED",
		visibility: "VISIBLE",
		startsAt: new Date(Date.now() + 3_600_000),
		endsAt: new Date(Date.now() + 7_200_000),
	};
	const izin = (userId: Nama) => ({
		id: randomUUID(),
		eventId: event.id,
		userId,
		excuseKind: "ABSENT_NON_5K",
		category5k: null,
		reason: "Ada urusan",
		evidenceUrl: null,
		status: "PENDING",
		submittedAt: new Date(),
		reviewedByUserId: null,
		reviewedAt: null,
		reviewNote: null,
	});
	const bukti = { id: randomUUID(), privateObjectKey: "bukti/uji" };
	const state = {
		masaDtAktif: true,
		undangan: { srBiasa: "ANGGOTA", dt: "DT" } as Partial<Record<Nama, string>>,
		izin: [] as Baris[],
		catatan: [] as Baris[],
		unggahan: [] as Baris[],
	};
	const semua = (table: string): Baris[] => {
		switch (table) {
			case "user_profiles":
				return Object.entries(ORANG).map(([userId, orang]) => ({
					...orang,
					userId,
					nim: "1200000001",
					name: userId,
					tenureStatus: "ACTIVE",
					isActive: true,
					mustChangePassword: false,
					passwordResetRequired: false,
					buildingId: orang.actor === "SR" ? "gedung-a" : null,
					srUserId: orang.actor === "SR" ? userId : null,
				}));
			case "user":
				return Object.keys(ORANG).map((userId) => ({ userId, name: userId }));
			case "user_permission_grants":
				return Object.entries(ORANG)
					.filter(([, orang]) => orang.pic)
					.map(([userId]) => ({ userId, permissionCode: "DT_MANAGE" }));
			case "dt_memberships":
				return state.masaDtAktif
					? (["dt", "dtLain"] as const).map((userId) => ({
							userId,
							membershipId: randomUUID(),
							startsOn: "2026-01-01",
							endsOn: "2099-01-01",
						}))
					: [];
			case "events":
				return [event];
			case "event_participants":
				return Object.entries(state.undangan).map(([userId, positionCode]) => ({
					eventId: event.id,
					userId,
					positionCode,
				}));
			case "attendance_excuse_requests":
				return state.izin;
			case "attendance_excuse_media":
				return [{ ...bukti, excuseRequestId: null }];
			default:
				return [];
		}
	};
	const KOLOM = ["userId", "permissionCode", "status"] as const;
	const cocok = (rows: Baris[], params: unknown[]) =>
		KOLOM.reduce((sisa, kolom) => {
			const dikenal: readonly unknown[] = {
				userId: Object.keys(ORANG),
				permissionCode: ["DT_MANAGE", "ATTENDANCE_MANUAL_MANAGE"],
				status: ["PENDING", "APPROVED", "REJECTED"],
			}[kolom];
			const dicari = params.filter((p) => dikenal.includes(p));
			return dicari.length
				? sisa.filter((row) => !(kolom in row) || dicari.includes(row[kolom]))
				: sisa;
		}, rows).filter((row) => {
			const id = params.filter((p) => state.izin.some((i) => i.id === p));
			return !id.length || !("excuseKind" in row) || id.includes(row.id);
		});
	const params = (sql?: SQL) =>
		sql ? new PgDialect().sqlToQuery(sql).params : [];
	const palsu = {
		transaction: (run: (tx: unknown) => Promise<unknown>) => run(palsu),
		execute: async () => ({ rows: [{ now: new Date() }] }),
		select: () => {
			let rows: Baris[] = [];
			const query = {
				from: (table: Parameters<typeof getTableName>[0]) => {
					rows = semua(getTableName(table));
					return query;
				},
				innerJoin: () => query,
				leftJoin: () => query,
				where: (sql?: SQL) => {
					rows = cocok(rows, params(sql));
					return query;
				},
				for: () => query,
				orderBy: () => query,
				limit: () => query,
				// biome-ignore lint/suspicious/noThenProperty: kueri Drizzle memang bisa di-await.
				then: (resolve: (rows: Baris[]) => unknown) =>
					Promise.resolve(rows).then(resolve),
			};
			return query;
		},
		insert: (table: Parameters<typeof getTableName>[0]) => ({
			values: (data: Baris) => {
				const nama = getTableName(table);
				const baru = { ...izin("dt"), ...data };
				if (nama === "attendance_excuse_requests") state.izin.push(baru);
				else if (nama === "attendance_excuse_upload_intents")
					state.unggahan.push(data);
				else state.catatan.push(data);
				return Object.assign(Promise.resolve([baru]), {
					returning: async () => [baru],
				});
			},
		}),
		update: (table: Parameters<typeof getTableName>[0]) => ({
			set: (data: Baris) => ({
				where: (sql?: SQL) => {
					const kena =
						getTableName(table) === "attendance_excuse_requests"
							? cocok(state.izin, params(sql))
							: [];
					for (const row of kena) Object.assign(row, data);
					return Object.assign(Promise.resolve(kena), {
						returning: async () => kena,
					});
				},
			}),
		}),
	};
	const db = palsu as unknown as Database;
	const storage = {
		createPrivateUploadUrl: async (key: string) => ({
			url: `https://unggah.invalid/${key}`,
		}),
	} as unknown as ObjectStorage;
	/** Identitas dari sesi; hak sebenarnya dibaca ulang dari database. */
	const sebagai = (userId: Nama) =>
		({
			...ORANG[userId],
			userId,
			isActive: true,
			mustChangePassword: false,
		}) as unknown as ActiveIdentity;
	return {
		state,
		event,
		titip: (userId: Nama) => {
			const row = izin(userId);
			state.izin.push(row);
			return row.id;
		},
		ajukan: (userId: Nama) =>
			submitExcuseRequest(db, undefined, sebagai(userId), {
				eventId: event.id,
				excuseKind: "ABSENT_NON_5K",
				reason: "Ada urusan keluarga",
				mediaIds: [bukti.id],
			}),
		siapUnggah: (userId: Nama) =>
			createExcuseUploadIntent(db, storage, sebagai(userId), {
				contentType: "image/jpeg",
			}),
		milikku: (userId: Nama) => listMyExcuseRequests(db, sebagai(userId)),
		daftar: async (userId: Nama) =>
			(
				await listEventExcuseRequests(db, sebagai(userId), {
					eventId: event.id,
				})
			).map((row) => row.userId),
		rincian: (userId: Nama, excuseId: string) =>
			excuseDetail(db, undefined, sebagai(userId), { excuseId }),
		putuskan: (userId: Nama, excuseId: string) =>
			reviewExcuseRequest(db, sebagai(userId), {
				excuseId,
				decision: "APPROVED",
			}),
	};
}

test("DT mengunggah bukti, mengajukan izin, dan melihat izinnya sendiri", async () => {
	const f = siapkan();
	expect((await f.siapUnggah("dt")).uploadIntentId).toBeString();
	expect(f.state.unggahan).toMatchObject([{ uploaderUserId: "dt" }]);
	expect(await f.ajukan("dt")).toMatchObject({
		userId: "dt",
		status: "PENDING",
	});
	expect(await f.milikku("dt")).toMatchObject([{ status: "PENDING" }]);
});

test("SR tetap bisa mengajukan izin seperti sebelumnya", async () => {
	const f = siapkan();
	await f.siapUnggah("srBiasa");
	expect(await f.ajukan("srBiasa")).toMatchObject({ status: "PENDING" });
	expect(await f.milikku("srBiasa")).toHaveLength(1);
});

test("izin ditolak bila DT tidak diundang", async () => {
	const f = siapkan();
	await expect(f.ajukan("dtLain")).rejects.toThrow("NOT_INVITED");
	expect(f.state.izin).toHaveLength(0);
});

test("izin ditolak untuk DT yang masanya habis, Ditmawa, dan superadmin", async () => {
	for (const nama of ["dt", "ditmawa", "superadmin"] as const) {
		const f = siapkan();
		f.state.masaDtAktif = false;
		await expect(f.ajukan(nama)).rejects.toMatchObject(FORBIDDEN);
		await expect((async () => f.siapUnggah(nama))()).rejects.toMatchObject(
			FORBIDDEN,
		);
		expect(await f.milikku(nama)).toEqual([]);
		expect(f.state.izin).toHaveLength(0);
	}
});

test("izin DT diputuskan Kadep Adaptif, PIC, dan superadmin", async () => {
	for (const nama of ["kadepAdaptif", "pic", "superadmin"] as const) {
		const f = siapkan();
		const id = f.titip("dt");
		expect(await f.rincian(nama, id)).toMatchObject({ canReview: true });
		expect(await f.putuskan(nama, id)).toMatchObject({
			status: "APPROVED",
			reviewedByUserId: nama,
		});
		expect(f.state.catatan).toMatchObject([{ userId: "dt", kind: "EXCUSE" }]);
	}
});

test("izin DT tertutup untuk HCO, anggota Adaptif biasa, SR lain, dan DT sendiri", async () => {
	for (const nama of ["hco", "anggotaAdaptif", "srBiasa", "dt"] as const) {
		const f = siapkan();
		const id = f.titip("dt");
		await expect(f.putuskan(nama, id)).rejects.toMatchObject(FORBIDDEN);
		if (nama === "dt")
			expect(await f.rincian(nama, id)).toMatchObject({ canReview: false });
		else await expect(f.rincian(nama, id)).rejects.toMatchObject(FORBIDDEN);
		expect(f.state.izin).toMatchObject([{ status: "PENDING" }]);
		expect(f.state.catatan).toHaveLength(0);
	}
});

test("izin SR tetap milik HCO dan superadmin, bukan Adaptif", async () => {
	for (const nama of ["hco", "superadmin"] as const) {
		const f = siapkan();
		await f.putuskan(nama, f.titip("srBiasa"));
		expect(f.state.izin).toMatchObject([{ status: "APPROVED" }]);
	}
	for (const nama of ["kadepAdaptif", "pic", "anggotaAdaptif"] as const) {
		const f = siapkan();
		const id = f.titip("srBiasa");
		await expect(f.putuskan(nama, id)).rejects.toMatchObject(FORBIDDEN);
		await expect(f.rincian(nama, id)).rejects.toMatchObject(FORBIDDEN);
		expect(f.state.izin).toMatchObject([{ status: "PENDING" }]);
	}
});

test("daftar izin kegiatan campuran dipisah menurut pesertanya", async () => {
	const f = siapkan();
	f.titip("srBiasa");
	f.titip("dt");
	expect(await f.daftar("hco")).toEqual(["srBiasa"]);
	expect(await f.daftar("kadepAdaptif")).toEqual(["dt"]);
	expect(await f.daftar("pic")).toEqual(["dt"]);
	expect(await f.daftar("superadmin")).toEqual(["srBiasa", "dt"]);
	for (const nama of ["anggotaAdaptif", "srBiasa", "dt"] as const)
		await expect(f.daftar(nama)).rejects.toMatchObject(FORBIDDEN);
});
