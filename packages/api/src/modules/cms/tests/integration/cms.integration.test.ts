import { afterAll, beforeAll, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { type AuthConfig, createAuth } from "@resora/auth";
import { getActiveIdentity } from "@resora/auth/sr-access";
import { createDb } from "@resora/db";
import { seedOrganization } from "@resora/db/organization";
import {
	cmsAudits,
	cmsContents,
	cmsMedia,
	cmsPublicRenditions,
} from "@resora/db/schema/cms";
import {
	buildings,
	srPeriodMemberships,
	srPeriods,
	systemPrivileges,
	userProfiles,
} from "@resora/db/schema/identity";
import type { ObjectStorage } from "@resora/storage";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import sharp from "sharp";
import { createSrAccount } from "../../../identity/provisioning/sr-account";
import { cmsPublicListSchema } from "../../cms.contracts";
import {
	cmsContentDetail,
	completeCmsUpload,
	createCmsContent,
	createCmsUploadIntent,
	deleteCmsContent,
	deleteCmsMedia,
	deleteCmsMediaMany,
	listCmsContents,
	publishCmsContent,
	retryCmsMediaSync,
	unpublishCmsContent,
	updateCmsContent,
} from "../../cms.service";
import {
	getPublishedCmsContent,
	listPublishedCmsContents,
} from "../../cms-public-read";

const TEST_DB_URL = process.env.CMS_TEST_DATABASE_URL;

export function guardCmsTestDatabaseUrl(value: string) {
	const parsed = new URL(value);
	const loopback = ["127.0.0.1", "localhost", "::1", "[::1]"].includes(
		parsed.hostname,
	);
	const dbName = parsed.pathname.replace(/^\/+/, "");
	const hasHostOverride = parsed.searchParams.has("host");
	if (
		!["postgres:", "postgresql:"].includes(parsed.protocol) ||
		!loopback ||
		!dbName ||
		!/test/i.test(dbName) ||
		hasHostOverride ||
		parsed.hash
	) {
		throw new Error(
			"CMS integration tests require an isolated loopback test database URL (CMS_TEST_DATABASE_URL)",
		);
	}
	return value;
}

test("CMS integration test DB guard rejects remote, shared, or non-test URLs", () => {
	for (const unsafe of [
		"postgresql://user:pass@ep-cool-host.neon.tech/resora_cms_test",
		"postgresql://127.0.0.1:5432/resora",
		"postgresql://127.0.0.1:5432/postgres",
		"postgresql://127.0.0.1:5432/resora_cms_test?host=remote.invalid",
		"http://127.0.0.1:5432/resora_cms_test",
	]) {
		expect(() => guardCmsTestDatabaseUrl(unsafe)).toThrow();
	}
	expect(
		guardCmsTestDatabaseUrl("postgresql://127.0.0.1:5432/resora_cms_test"),
	).toBe("postgresql://127.0.0.1:5432/resora_cms_test");
});

const authConfig: AuthConfig = {
	BETTER_AUTH_URL: "http://127.0.0.1:3000",
	CORS_ORIGIN: "http://127.0.0.1:3001",
	BETTER_AUTH_SECRET: "synthetic-cms-integration-secret-00000000000",
	NODE_ENV: "test",
	AUTH_RATE_LIMIT_ENABLED: "false",
};

type Stored = { bytes: Uint8Array; contentType: string };

// In-memory stand-in for R2: tests never touch a real bucket.
function fakeStorage() {
	const privateObjects = new Map<string, Stored>();
	const publicObjects = new Map<string, Stored>();
	const state = { failPublicDelete: false };
	const cacheControls: (string | undefined)[] = [];
	const storage: ObjectStorage = {
		createPrivateUploadUrl: async (key, contentType) => ({
			url: `https://fake.invalid/private/${key}`,
			method: "PUT",
			headers: { "content-type": contentType, "if-none-match": "*" },
			expiresInSeconds: 300,
		}),
		createPrivateDownloadUrl: async (key) => ({
			url: `https://fake.invalid/private/${key}?signed`,
			expiresInSeconds: 60,
		}),
		getPrivateObjectMetadata: async (key) => {
			const item = privateObjects.get(key);
			return item
				? {
						size: item.bytes.byteLength,
						contentType: item.contentType,
						etag: "e",
					}
				: undefined;
		},
		getPrivateObjectBytes: async (key) => {
			const item = privateObjects.get(key);
			if (!item) throw new Error("missing");
			return { bytes: item.bytes, contentType: item.contentType };
		},
		copyPrivateObject: async (source, target, contentType) => {
			const item = privateObjects.get(source);
			if (!item) throw new Error("missing");
			privateObjects.set(target, { bytes: item.bytes, contentType });
		},
		copyPrivateObjectToPublic: async ({
			sourceKey,
			targetKey,
			contentType,
			cacheControl,
		}) => {
			cacheControls.push(cacheControl);
			const item = privateObjects.get(sourceKey);
			if (!item) throw new Error("missing");
			publicObjects.set(targetKey, { bytes: item.bytes, contentType });
		},
		deletePrivateObject: async (key) => {
			privateObjects.delete(key);
		},
		deletePublicObject: async (key) => {
			if (state.failPublicDelete) throw new Error("synthetic delete failure");
			publicObjects.delete(key);
		},
		getPublicObjectUrl: (key) => `https://public.invalid/${key}`,
	};
	return { storage, privateObjects, publicObjects, state, cacheControls };
}

if (!TEST_DB_URL) {
	test.skip("CMS integration tests require CMS_TEST_DATABASE_URL", () => {});
} else {
	const db = createDb({ DATABASE_URL: guardCmsTestDatabaseUrl(TEST_DB_URL) });
	const r2 = fakeStorage();
	type Identity = NonNullable<Awaited<ReturnType<typeof getActiveIdentity>>>;
	let mediaEditor!: Identity;
	let mediaKadep!: Identity;
	let hcoSr!: Identity;
	let superadmin!: Identity;
	let buildingId = "";
	let periodId = "";

	async function provision(
		departmentCode: string,
		positionCode: string,
		grantSuperadmin = false,
	) {
		const suffix = randomUUID().slice(0, 6);
		const userId = await db.transaction(async (tx) => {
			const ctx = await createAuth(authConfig, tx).$context;
			const hash = await ctx.password.hash("SyntheticPass123!");
			const id = await createSrAccount(
				tx,
				ctx,
				{
					name: `Synthetic ${departmentCode} ${suffix}`,
					nim: `9950${Math.floor(Math.random() * 1e6)
						.toString()
						.padStart(6, "0")}`,
					email: `cms-${suffix}@example.invalid`,
					departmentCode,
					positionCode,
					buildingId,
					isActive: true,
				},
				hash,
			);
			await tx.insert(srPeriodMemberships).values({ userId: id, periodId });
			if (grantSuperadmin) {
				await tx
					.update(userProfiles)
					.set({ mustChangePassword: false })
					.where(eq(userProfiles.userId, id));
				await tx.insert(systemPrivileges).values({
					userId: id,
					privilegeCode: "SUPERADMIN",
					grantedByUserId: id,
				});
			}
			return id;
		});
		const identity = await getActiveIdentity(db, userId);
		if (!identity) throw new Error("Failed to provision synthetic SR");
		return identity;
	}

	async function uploadImage(identity: Identity) {
		const intent = await createCmsUploadIntent(db, r2.storage, identity, {
			contentType: "image/png",
		});
		const key = new URL(intent.upload.url).pathname.replace("/private/", "");
		const bytes = await sharp({
			create: { width: 8, height: 6, channels: 3, background: "#3366ff" },
		})
			.png()
			.toBuffer();
		r2.privateObjects.set(key, {
			bytes: new Uint8Array(bytes),
			contentType: "image/png",
		});
		return {
			intent,
			key,
			result: await completeCmsUpload(db, r2.storage, identity, {
				uploadIntentId: intent.uploadIntentId,
			}),
		};
	}

	const article = {
		section: "ARTIKEL" as const,
		category: "BERITA" as const,
		title: "Kegiatan Sintetis Asrama",
		summary: "Ringkasan sintetis",
		body: "Paragraf pertama.\n\nParagraf kedua.",
		media: [] as { mediaId: string; altText: string }[],
	};

	beforeAll(async () => {
		await migrate(db, {
			migrationsFolder: resolve(
				import.meta.dir,
				"../../../../../../db/src/migrations",
			),
		});
		await seedOrganization(db);
		const [building] = await db.select({ id: buildings.id }).from(buildings);
		if (!building) throw new Error("Missing building");
		buildingId = building.id;
		const [period] = await db
			.insert(srPeriods)
			.values({
				name: `CMS Test Period ${randomUUID().slice(0, 6)}`,
				startsOn: "2026-01-01",
				endsOn: "2026-12-31",
			})
			.returning();
		if (!period) throw new Error("Missing period");
		periodId = period.id;
		mediaEditor = await provision("MEDIA", "ANGGOTA");
		mediaKadep = await provision("MEDIA", "KADEP");
		hcoSr = await provision("HCO", "KADEP");
		superadmin = await provision("INTI", "KETUM", true);
	});

	afterAll(async () => {
		await db.$client.end();
	});

	test("non-MEDIA SR is denied every editor operation; SUPERADMIN is allowed", async () => {
		await expect(
			listCmsContents(db, hcoSr, { limit: 20, offset: 0 }),
		).rejects.toThrow("CMS_ACCESS_DENIED");
		await expect(createCmsContent(db, hcoSr, article)).rejects.toThrow(
			"CMS_ACCESS_DENIED",
		);
		await expect(
			createCmsUploadIntent(db, r2.storage, hcoSr, {
				contentType: "image/png",
			}),
		).rejects.toThrow("CMS_ACCESS_DENIED");
		const created = await createCmsContent(db, superadmin, {
			...article,
			title: "Konten Superadmin",
		});
		expect(created.slug).toMatch(/^konten-superadmin-[a-z0-9]{6}$/);
	});

	test("draft is private until published; publish, edit and unpublish follow status rules", async () => {
		const { result: image, key: tmpKey } = await uploadImage(mediaEditor);
		expect(r2.privateObjects.has(tmpKey)).toBe(false);
		const created = await createCmsContent(db, mediaEditor, {
			...article,
			media: [{ mediaId: image.mediaId, altText: "Foto sintetis" }],
		});
		expect(
			await getPublishedCmsContent(db, r2.storage, created.slug),
		).toBeNull();
		expect(r2.publicObjects.size).toBe(0);

		const detail = await cmsContentDetail(
			db,
			r2.storage,
			mediaKadep,
			created.contentId,
		);
		expect(detail.status).toBe("DRAFT");
		expect(detail.createdByName).toContain("MEDIA");
		expect(detail.media[0]?.previewUrl).toContain("?signed");

		await expect(
			unpublishCmsContent(db, r2.storage, mediaEditor, {
				contentId: created.contentId,
				expectedVersion: created.version,
			}),
		).rejects.toThrow("CMS_TRANSITION_INVALID");

		const published = await publishCmsContent(db, r2.storage, mediaKadep, {
			contentId: created.contentId,
			expectedVersion: created.version,
		});
		expect(published.mediaSync).toEqual({
			pendingPublish: 0,
			pendingWithdrawal: 0,
		});
		const live = await getPublishedCmsContent(db, r2.storage, created.slug);
		expect(live?.title).toBe(article.title);
		expect(live?.coverImage?.alt).toBe("Foto sintetis");
		expect(live?.coverImage?.url).toStartWith("https://public.invalid/cms/");
		expect(JSON.stringify(live)).not.toContain(mediaEditor.userId);
		expect(r2.publicObjects.size).toBe(1);
		expect(r2.cacheControls.at(-1)).toBe(
			"public, max-age=300, must-revalidate",
		);

		await expect(
			updateCmsContent(db, r2.storage, mediaEditor, {
				...article,
				contentId: created.contentId,
				expectedVersion: created.version,
			}),
		).rejects.toThrow("CMS_VERSION_CONFLICT");

		// Removing the image from published content withdraws its public rendition.
		const edited = await updateCmsContent(db, r2.storage, mediaEditor, {
			...article,
			title: "Judul Diperbarui",
			contentId: created.contentId,
			expectedVersion: published.version,
		});
		expect(edited.mediaSync).toEqual({
			pendingPublish: 0,
			pendingWithdrawal: 0,
		});
		expect(r2.publicObjects.size).toBe(0);
		const updated = await getPublishedCmsContent(db, r2.storage, created.slug);
		expect(updated?.title).toBe("Judul Diperbarui");
		expect(updated?.coverImage).toBeNull();

		const withdrawn = await unpublishCmsContent(db, r2.storage, mediaEditor, {
			contentId: created.contentId,
			expectedVersion: edited.version,
		});
		expect(
			await getPublishedCmsContent(db, r2.storage, created.slug),
		).toBeNull();
		const audits = await db
			.select({ action: cmsAudits.action })
			.from(cmsAudits)
			.where(eq(cmsAudits.contentId, created.contentId));
		expect(audits.map((row) => row.action).sort()).toEqual([
			"CREATED",
			"PUBLISHED",
			"UNPUBLISHED",
			"UPDATED",
		]);

		const republished = await publishCmsContent(db, r2.storage, superadmin, {
			contentId: created.contentId,
			expectedVersion: withdrawn.version,
		});
		expect(republished.version).toBe(withdrawn.version + 1);
	});

	test("media uploaded by another editor cannot be attached by ID", async () => {
		const { result: image } = await uploadImage(mediaKadep);
		await expect(
			createCmsContent(db, mediaEditor, {
				...article,
				media: [{ mediaId: image.mediaId, altText: "" }],
			}),
		).rejects.toThrow("CMS_MEDIA_NOT_ATTACHABLE");
	});

	test("upload completion replays once and rejects invalid bytes", async () => {
		const { intent, result } = await uploadImage(mediaEditor);
		const replay = await completeCmsUpload(db, r2.storage, mediaEditor, {
			uploadIntentId: intent.uploadIntentId,
		});
		expect(replay).toMatchObject({ mediaId: result.mediaId, replayed: true });

		const bad = await createCmsUploadIntent(db, r2.storage, mediaEditor, {
			contentType: "image/png",
		});
		const badKey = new URL(bad.upload.url).pathname.replace("/private/", "");
		r2.privateObjects.set(badKey, {
			bytes: new TextEncoder().encode("<svg onload=alert(1)>"),
			contentType: "image/png",
		});
		await expect(
			completeCmsUpload(db, r2.storage, mediaEditor, {
				uploadIntentId: bad.uploadIntentId,
			}),
		).rejects.toThrow("CMS_IMAGE_INVALID");
		await expect(
			completeCmsUpload(db, r2.storage, mediaKadep, {
				uploadIntentId: intent.uploadIntentId,
			}),
		).rejects.toThrow("CMS_UPLOAD_INTENT_INVALID");
	});

	test("deleting content: drafts need no phrase, published items need the typed phrase and leave the website", async () => {
		const draft = await createCmsContent(db, mediaEditor, {
			...article,
			title: "Draft Dihapus",
		});
		await expect(
			deleteCmsContent(db, r2.storage, hcoSr, {
				contentId: draft.contentId,
				expectedVersion: draft.version,
			}),
		).rejects.toThrow("CMS_ACCESS_DENIED");
		await expect(
			deleteCmsContent(db, r2.storage, mediaEditor, {
				contentId: draft.contentId,
				expectedVersion: draft.version + 1,
			}),
		).rejects.toThrow("CMS_VERSION_CONFLICT");
		await deleteCmsContent(db, r2.storage, mediaEditor, {
			contentId: draft.contentId,
			expectedVersion: draft.version,
		});
		expect(
			await db
				.select()
				.from(cmsContents)
				.where(eq(cmsContents.id, draft.contentId)),
		).toHaveLength(0);

		const { result: image } = await uploadImage(mediaEditor);
		const item = await createCmsContent(db, mediaEditor, {
			...article,
			title: "Terbit Lalu Dihapus",
			media: [{ mediaId: image.mediaId, altText: "Gambar" }],
		});
		const published = await publishCmsContent(db, r2.storage, mediaEditor, {
			contentId: item.contentId,
			expectedVersion: item.version,
		});
		const publicBefore = r2.publicObjects.size;
		for (const confirmation of [undefined, "", "hapus", "hapus semua"])
			await expect(
				deleteCmsContent(db, r2.storage, mediaEditor, {
					contentId: item.contentId,
					expectedVersion: published.version,
					confirmation,
				}),
			).rejects.toThrow("CMS_DELETE_CONFIRMATION_REQUIRED");
		expect(
			await db
				.select()
				.from(cmsContents)
				.where(eq(cmsContents.id, item.contentId)),
		).toHaveLength(1);

		await deleteCmsContent(db, r2.storage, mediaEditor, {
			contentId: item.contentId,
			expectedVersion: published.version,
			confirmation: " Hapus Konten ",
		});
		expect(
			await db
				.select()
				.from(cmsContents)
				.where(eq(cmsContents.id, item.contentId)),
		).toHaveLength(0);
		expect(
			await db
				.select()
				.from(cmsAudits)
				.where(eq(cmsAudits.contentId, item.contentId)),
		).toHaveLength(0);
		expect(await getPublishedCmsContent(db, r2.storage, item.slug)).toBeNull();
		// The public copy is withdrawn; the gallery original stays reusable.
		expect(r2.publicObjects.size).toBe(publicBefore - 1);
		expect(
			await db.select().from(cmsMedia).where(eq(cmsMedia.id, image.mediaId)),
		).toHaveLength(1);
	});

	test("deleting media removes it from storage, but refuses media still in use", async () => {
		const { result: used } = await uploadImage(mediaEditor);
		const draft = await createCmsContent(db, mediaEditor, {
			...article,
			title: "Memakai Media",
			media: [{ mediaId: used.mediaId, altText: "Dipakai" }],
		});
		await expect(
			deleteCmsMedia(db, r2.storage, mediaEditor, { mediaId: used.mediaId }),
		).rejects.toThrow("CMS_MEDIA_IN_USE");
		expect(
			await db.select().from(cmsMedia).where(eq(cmsMedia.id, used.mediaId)),
		).toHaveLength(1);

		// Detaching it from the draft frees it.
		await updateCmsContent(db, r2.storage, mediaEditor, {
			...article,
			title: "Memakai Media",
			media: [],
			contentId: draft.contentId,
			expectedVersion: draft.version,
		});
		const [row] = await db
			.select({ key: cmsMedia.privateObjectKey })
			.from(cmsMedia)
			.where(eq(cmsMedia.id, used.mediaId));
		expect(row && r2.privateObjects.has(row.key)).toBe(true);
		await deleteCmsMedia(db, r2.storage, mediaEditor, {
			mediaId: used.mediaId,
		});
		expect(row && r2.privateObjects.has(row.key)).toBe(false);
		expect(
			await db.select().from(cmsMedia).where(eq(cmsMedia.id, used.mediaId)),
		).toHaveLength(0);
		await expect(
			deleteCmsMedia(db, r2.storage, mediaEditor, { mediaId: used.mediaId }),
		).rejects.toThrow("CMS_MEDIA_NOT_FOUND");
		await expect(
			deleteCmsMedia(db, r2.storage, hcoSr, { mediaId: used.mediaId }),
		).rejects.toThrow("CMS_ACCESS_DENIED");
	});

	test("bulk delete removes unused media and skips media still in use", async () => {
		const { result: free1 } = await uploadImage(mediaEditor);
		const { result: free2 } = await uploadImage(mediaEditor);
		const { result: used } = await uploadImage(mediaEditor);
		await createCmsContent(db, mediaEditor, {
			...article,
			title: "Memakai Media Massal",
			media: [{ mediaId: used.mediaId, altText: "Dipakai" }],
		});
		const missing = "00000000-0000-4000-8000-000000000000";
		const privateBefore = r2.privateObjects.size;
		const result = await deleteCmsMediaMany(db, r2.storage, mediaEditor, {
			mediaIds: [free1.mediaId, free2.mediaId, used.mediaId, missing],
		});
		expect(new Set(result.deleted)).toEqual(
			new Set([free1.mediaId, free2.mediaId]),
		);
		expect(result.inUse).toEqual([used.mediaId]);
		expect(result.notFound).toEqual([missing]);
		expect(r2.privateObjects.size).toBe(privateBefore - 2);
		expect(
			await db
				.select({ id: cmsMedia.id })
				.from(cmsMedia)
				.where(eq(cmsMedia.id, used.mediaId)),
		).toHaveLength(1);
		await expect(
			deleteCmsMediaMany(db, r2.storage, hcoSr, { mediaIds: [used.mediaId] }),
		).rejects.toThrow("CMS_ACCESS_DENIED");
	});

	test("failed public delete stays pending and is retried; shared media stays public", async () => {
		const { result: image } = await uploadImage(mediaEditor);
		const media = [{ mediaId: image.mediaId, altText: "Bersama" }];
		const first = await createCmsContent(db, mediaEditor, {
			...article,
			title: "Pertama",
			media,
		});
		const second = await createCmsContent(db, mediaEditor, {
			...article,
			section: "PRESTASI",
			category: null,
			title: "Prestasi Sintetis",
			media,
		});
		const p1 = await publishCmsContent(db, r2.storage, mediaEditor, {
			contentId: first.contentId,
			expectedVersion: first.version,
		});
		const p2 = await publishCmsContent(db, r2.storage, mediaEditor, {
			contentId: second.contentId,
			expectedVersion: second.version,
		});
		const publicBefore = r2.publicObjects.size;
		await unpublishCmsContent(db, r2.storage, mediaEditor, {
			contentId: first.contentId,
			expectedVersion: p1.version,
		});
		// Still referenced by the published Prestasi item.
		expect(r2.publicObjects.size).toBe(publicBefore);
		const prestasi = await listPublishedCmsContents(db, r2.storage, {
			section: "PRESTASI",
			page: 1,
			pageSize: 12,
		});
		expect(prestasi.items.map((item) => item.slug)).toContain(second.slug);
		expect(prestasi.items.every((item) => item.section === "PRESTASI")).toBe(
			true,
		);

		r2.state.failPublicDelete = true;
		const failed = await unpublishCmsContent(db, r2.storage, mediaEditor, {
			contentId: second.contentId,
			expectedVersion: p2.version,
		});
		expect(failed.mediaSync?.pendingWithdrawal).toBe(1);
		const pending = await db
			.select()
			.from(cmsPublicRenditions)
			.where(eq(cmsPublicRenditions.mediaId, image.mediaId));
		expect(pending[0]?.retiredAt).not.toBeNull();
		expect(pending[0]?.deletedAt).toBeNull();
		// Retired renditions are never served even before physical deletion.
		expect(
			await getPublishedCmsContent(db, r2.storage, second.slug),
		).toBeNull();

		r2.state.failPublicDelete = false;
		const retried = await retryCmsMediaSync(db, r2.storage, mediaEditor);
		expect(retried.pendingWithdrawal).toBe(0);
		expect(r2.publicObjects.size).toBe(publicBefore - 1);
	});

	test("category union uses global pagination/count and announcement fallback stays out of stored data", async () => {
		const query = cmsPublicListSchema.parse({
			section: "ARTIKEL",
			categories: "BERITA,DOKUMENTASI",
			pageSize: "1",
		});
		const before = await listPublishedCmsContents(db, r2.storage, query);
		const created = [];
		for (const [index, category] of [
			"BERITA",
			"DOKUMENTASI",
			"PENGUMUMAN",
		].entries()) {
			const item = await createCmsContent(db, mediaEditor, {
				...article,
				category: category as "BERITA" | "DOKUMENTASI" | "PENGUMUMAN",
				title: `SIMULASI union ${category}`,
				summary: null,
				body: "  Pengumuman\n\n sintetis\t resmi.  ",
			});
			await publishCmsContent(db, r2.storage, mediaEditor, {
				contentId: item.contentId,
				expectedVersion: item.version,
			});
			await db
				.update(cmsContents)
				.set({ firstPublishedAt: new Date(`2027-01-0${index + 1}T00:00:00Z`) })
				.where(eq(cmsContents.id, item.contentId));
			created.push(item);
		}
		await createCmsContent(db, mediaEditor, {
			...article,
			title: "SIMULASI draft excluded",
		});
		const first = await listPublishedCmsContents(db, r2.storage, query);
		const second = await listPublishedCmsContents(db, r2.storage, {
			...query,
			page: 2,
		});
		expect(first.total).toBe(before.total + 2);
		expect(second.total).toBe(first.total);
		expect(first.items[0]?.slug).toBe(created[1]?.slug);
		expect(second.items[0]?.slug).toBe(created[0]?.slug);
		expect(first.items[0]).not.toHaveProperty("body");
		expect(first.items[0]).not.toHaveProperty("announcementBody");
		const notice = created[2];
		if (!notice) throw new Error("Missing synthetic notice");
		const notices = await listPublishedCmsContents(db, r2.storage, {
			section: "ARTIKEL",
			category: "PENGUMUMAN",
			page: 1,
			pageSize: 12,
		});
		expect(
			notices.items.find((item) => item.slug === notice.slug)?.summary,
		).toBe("Pengumuman sintetis resmi.");
		expect(
			(await getPublishedCmsContent(db, r2.storage, notice.slug))?.summary,
		).toBe("Pengumuman sintetis resmi.");
		const [stored] = await db
			.select({ summary: cmsContents.summary })
			.from(cmsContents)
			.where(eq(cmsContents.id, notice.contentId));
		expect(stored?.summary).toBeNull();
		const oneEmpty = await listPublishedCmsContents(
			db,
			r2.storage,
			cmsPublicListSchema.parse({
				section: "ARTIKEL",
				categories: "DOKUMENTASI,ORGANISASI_SR",
			}),
		);
		const documentation = created[1];
		if (!documentation) throw new Error("Missing synthetic documentation");
		expect(oneEmpty.items.map((item) => item.slug)).toContain(
			documentation.slug,
		);
		expect(
			oneEmpty.items.every((item) => item.category === "DOKUMENTASI"),
		).toBe(true);
	});
}
