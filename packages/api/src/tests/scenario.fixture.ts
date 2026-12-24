import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import type { AuthConfig } from "@resora/auth";
import { createDb, type Database } from "@resora/db";
import { seedOrganization } from "@resora/db/organization";
import { user } from "@resora/db/schema/auth";
import { dtMemberships } from "@resora/db/schema/dt";
import {
	buildings,
	srPeriodMemberships,
	srPeriods,
	srProfiles,
	systemPrivileges,
	userProfiles,
} from "@resora/db/schema/identity";
import type { ObjectStorage } from "@resora/storage";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import sharp from "sharp";
import { appRouter } from "../routers";

// Uji integrasi lewat router yang sama dengan aplikasi. Tiap berkas mendapat database
// kosong sendiri di Postgres sekali pakai (`pnpm run e2e:db:up`), jadi bisa berjalan
// bersamaan dan tidak pernah menyentuh database pengembangan.

/** Diisi alamat database `resora_identity_test_e2e`; tanpa ini uji integrasi dilewati. */
export const TEST_DB_URL = process.env.RESORA_API_TEST_DB_URL;

const people = {
	ketum: ["Sari Ketum", "INTI", "KETUM", "A"],
	kadepHco: ["Tono Hco", "HCO", "KADEP", "A"],
	kadepAdaptif: ["Umar Adaptif", "ADAPTIF", "KADEP", "A"],
	anggotaAdaptif: ["Vina Adaptif", "ADAPTIF", "ANGGOTA", "B"],
	kadepSosial: ["Wati Sosial", "SOSIAL", "KADEP", "A"],
	kadepRnd: ["Yani Rnd", "RND", "KADEP", "A"],
	kadepMedia: ["Zaki Media", "MEDIA", "KADEP", "A"],
	anggota: ["Andi Anggota", "RND", "ANGGOTA", "A"],
	anggotaB: ["Bela Anggota", "MEDIA", "ANGGOTA", "B"],
	dt: ["Doni Dorm", null, null, "A"],
	ditmawa: ["Dita Ditmawa", null, null, null],
	superadmin: ["Siti Super", null, null, null],
} as const;
export type Role = keyof typeof people;

const ACTORS: Partial<Record<Role, "DT" | "DITMAWA" | "SYSTEM_ADMIN">> = {
	dt: "DT",
	ditmawa: "DITMAWA",
	superadmin: "SYSTEM_ADMIN",
};

const authConfig: AuthConfig = {
	BETTER_AUTH_URL: "http://127.0.0.1:3000",
	CORS_ORIGIN: "http://127.0.0.1:3001",
	BETTER_AUTH_SECRET: "rahasia-sintetis-untuk-uji-integrasi-0000",
	NODE_ENV: "test",
	AUTH_RATE_LIMIT_ENABLED: "false",
};

/** Penyimpanan di memori dengan perilaku yang sama: privat dan publik terpisah. */
export function memoryStorage() {
	const files = new Map<string, { bytes: Uint8Array; contentType: string }>();
	const published = new Map<string, { contentType: string }>();
	const read = (key: string) => {
		const file = files.get(key);
		if (!file) throw new Error(`Berkas uji tidak ada: ${key}`);
		return file;
	};
	const storage: ObjectStorage = {
		createPrivateUploadUrl: async (key, contentType) => ({
			url: `https://unggah.invalid/${key}`,
			method: "PUT",
			headers: { "content-type": contentType, "if-none-match": "*" },
			expiresInSeconds: 60,
		}),
		createPrivateDownloadUrl: async (key) => ({
			url: `https://privat.invalid/${key}`,
			expiresInSeconds: 60,
		}),
		getPrivateObjectMetadata: async (key) => {
			const file = files.get(key);
			return (
				file && {
					size: file.bytes.length,
					contentType: file.contentType,
					etag: key,
				}
			);
		},
		getPrivateObjectBytes: async (key) => read(key),
		putPrivateObject: async (key, bytes, contentType) => {
			files.set(key, { bytes, contentType });
		},
		copyPrivateObject: async (sourceKey, targetKey, contentType) => {
			files.set(targetKey, { ...read(sourceKey), contentType });
		},
		copyPrivateObjectToPublic: async ({
			sourceKey,
			targetKey,
			contentType,
		}) => {
			read(sourceKey);
			published.set(targetKey, { contentType });
		},
		deletePrivateObject: async (key) => {
			files.delete(key);
		},
		deletePublicObject: async (key) => {
			published.delete(key);
		},
		getPublicObjectUrl: (key) => `https://publik.invalid/${key}`,
	};
	return { storage, files, published };
}

function requireLoopback(value: string) {
	const url = new URL(value);
	if (
		url.hostname !== "127.0.0.1" ||
		url.pathname !== "/resora_identity_test_e2e" ||
		url.search
	)
		throw new Error("DATABASE_UJI_HARUS_LOKAL");
	return url;
}

async function createEmptyDatabase(name: string) {
	const url = requireLoopback(TEST_DB_URL ?? "");
	const admin = createDb({ DATABASE_URL: url.href, DB_POOL_MAX: 1 });
	try {
		await admin.$client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
		await admin.$client.query(`CREATE DATABASE "${name}"`);
	} finally {
		await admin.$client.end();
	}
	url.pathname = `/${name}`;
	return createDb({ DATABASE_URL: url.href, DB_POOL_MAX: 4 });
}

async function addPeople(db: Database) {
	const buildingOf = new Map(
		(await db.select().from(buildings)).map((row) => [row.code, row.id]),
	);
	const [period] = await db
		.insert(srPeriods)
		.values({ name: "Masa Uji", startsOn: "2020-01-01", endsOn: "2099-12-31" })
		.returning();
	if (!period) throw new Error("Masa uji gagal dibuat");
	const ids = {} as Record<Role, string>;
	let number = 0;
	for (const role of Object.keys(people) as Role[]) {
		const [name, departmentCode, positionCode, building] = people[role];
		const id = randomUUID();
		const actor = ACTORS[role] ?? "SR";
		ids[role] = id;
		const username =
			actor === "SYSTEM_ADMIN" ? "uji.super" : `12022699${10 + number++}`;
		await db.transaction(async (tx) => {
			await tx.insert(user).values({
				id,
				name,
				email: `${role.toLowerCase()}@uji.invalid`,
				emailVerified: true,
				username,
				displayUsername: username,
			});
			await tx.insert(userProfiles).values({
				userId: id,
				actor,
				isActive: true,
				mustChangePassword: false,
			});
			if (departmentCode) {
				await tx.insert(srProfiles).values({
					userId: id,
					departmentCode,
					positionCode,
					buildingId: buildingOf.get(building) ?? "",
				});
				await tx
					.insert(srPeriodMemberships)
					.values({ userId: id, periodId: period.id });
			}
			if (actor === "SYSTEM_ADMIN")
				await tx
					.insert(systemPrivileges)
					.values({ userId: id, privilegeCode: "SUPERADMIN" });
			if (actor === "DT")
				await tx.insert(dtMemberships).values({
					userId: id,
					periodName: "Masa Uji",
					status: "ACTIVE",
					startsOn: "2020-01-01",
					endsOn: "2099-12-31",
					departmentCode: "ADAPTIF",
					buildingId: buildingOf.get(building ?? "") ?? null,
					registeredByUserId: ids.kadepAdaptif,
				});
		});
	}
	return { ids, periodId: period.id };
}

export async function openScenario(module: string) {
	const db = await createEmptyDatabase(`resora_test_${module}`);
	await migrate(db, {
		migrationsFolder: resolve(import.meta.dir, "../../../db/src/migrations"),
	});
	await seedOrganization(db, true);
	const { ids, periodId } = await addPeople(db);
	const memory = memoryStorage();
	const context = {
		db,
		storage: memory.storage,
		authConfig,
		anonymousKeySecret: "rahasia-anonim-sintetis",
		qrSigningSecret: "rahasia-qr-sintetis-untuk-uji-integrasi",
		clientIp: "203.0.113.7",
	};
	return {
		db,
		authConfig,
		ids,
		periodId,
		...memory,
		as: (role: Role) =>
			appRouter.createCaller({
				...context,
				session: { user: { id: ids[role], name: people[role][0] } } as never,
			}),
		visitor: appRouter.createCaller({ ...context, session: null }),
		nameOf: (role: Role) => people[role][0],
		close: () => db.$client.end(),
	};
}
export type Scenario = Awaited<ReturnType<typeof openScenario>>;

/** Gambar JPEG kecil sebagai data URL, bentuk yang dikirim layar. */
export async function photo(color = "#b3261e") {
	const bytes = await photoBytes(color);
	return `data:image/jpeg;base64,${Buffer.from(bytes).toString("base64")}`;
}

export async function photoBytes(color = "#b3261e") {
	return new Uint8Array(
		await sharp({
			create: { width: 80, height: 60, channels: 3, background: color },
		})
			.jpeg()
			.toBuffer(),
	);
}
