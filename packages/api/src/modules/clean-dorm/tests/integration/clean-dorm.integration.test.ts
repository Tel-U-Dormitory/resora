import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { createDb, type Database } from "@resora/db";
import { seedOrganization } from "@resora/db/organization";
import type { ObjectStorage } from "@resora/storage";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import sharp from "sharp";
import { appRouter } from "../../../../routers";

const target = process.env.RESORA_CLEAN_DORM_TEST_DB_URL;
const databaseName = "resora_test_clean_dorm";

function createInMemoryStorage(): ObjectStorage {
	const privateObjects = new Map<
		string,
		{ bytes: Uint8Array; contentType: string }
	>();
	return {
		createPrivateUploadUrl: async (key, contentType) => ({
			url: `https://storage.invalid/upload/${key}`,
			method: "PUT",
			headers: { "content-type": contentType, "if-none-match": "*" },
			expiresInSeconds: 300,
		}),
		createPrivateDownloadUrl: async (key) => ({
			url: `https://storage.invalid/download/${key}`,
			expiresInSeconds: 60,
		}),
		getPrivateObjectMetadata: async (key) => {
			const entry = privateObjects.get(key);
			return entry
				? {
						size: entry.bytes.byteLength,
						contentType: entry.contentType,
						etag: '"test"',
					}
				: undefined;
		},
		getPrivateObjectBytes: async (key) => {
			const entry = privateObjects.get(key);
			if (!entry) throw new Error("Missing object");
			return entry;
		},
		copyPrivateObject: async (sourceKey, targetKey, contentType) => {
			const entry = privateObjects.get(sourceKey);
			if (!entry) throw new Error("Missing source object");
			privateObjects.set(targetKey, { bytes: entry.bytes, contentType });
		},
		copyPrivateObjectToPublic: async () => undefined,
		deletePrivateObject: async (key) => {
			privateObjects.delete(key);
		},
		deletePublicObject: async () => undefined,
		getPublicObjectUrl: (key) => `https://public.invalid/${key}`,
		putRawForTest(key: string, bytes: Uint8Array, contentType: string) {
			privateObjects.set(key, { bytes, contentType });
		},
	} as ObjectStorage & {
		putRawForTest: (
			key: string,
			bytes: Uint8Array,
			contentType: string,
		) => void;
	};
}

(target ? describe : describe.skip)(
	"Clean-Dorm on disposable PostgreSQL",
	() => {
		let db: Database;
		let storage: ReturnType<typeof createInMemoryStorage> & {
			putRawForTest?: (
				key: string,
				bytes: Uint8Array,
				contentType: string,
			) => void;
		};
		let buildings: { A: string; B: string; C: string };
		const window = {
			name: "Periode sintetis",
			startsAt: "2020-12-01T08:00:00+07:00",
			endsAt: "2020-12-02T08:00:00+07:00",
		};

		function caller(id: string | null) {
			return appRouter.createCaller({
				db,
				storage,
				session: id ? ({ user: { id } } as never) : null,
			}).cleanDorm;
		}

		beforeAll(async () => {
			storage = createInMemoryStorage();
			const url = new URL(target ?? "");
			if (
				!["postgres:", "postgresql:"].includes(url.protocol) ||
				url.hostname !== "127.0.0.1" ||
				url.pathname !== `/${databaseName}` ||
				!url.port ||
				!url.username ||
				url.search ||
				url.hash
			)
				throw new Error(
					"An explicitly named empty loopback database is required",
				);
			db = createDb({ DATABASE_URL: url.href, DB_POOL_MAX: 4 });
			const {
				rows: [connection],
			} = await db.$client.query(
				`select current_database() as name, current_user as role,
				host(inet_server_addr()) as host, inet_server_port() as port,
				(select count(*)::int from pg_tables where schemaname in ('public', 'drizzle')) as tables`,
			);
			expect(connection).toEqual({
				name: databaseName,
				role: decodeURIComponent(url.username),
				host: "127.0.0.1",
				port: Number(url.port),
				tables: 0,
			});
			await migrate(db, {
				migrationsFolder: resolve(
					import.meta.dir,
					"../../../../../../db/src/migrations",
				),
			});
			await seedOrganization(db);
			const { rows } = await db.$client.query("select code, id from buildings");
			const findBuilding = (code: string) => {
				const building = rows.find((row) => row.code === code);
				if (!building) throw new Error(`Missing synthetic building ${code}`);
				return String(building.id);
			};
			buildings = {
				A: findBuilding("A"),
				B: findBuilding("B"),
				C: findBuilding("C"),
			};
			await db.$client.query(`
			insert into clean_dorm_floors (building_id, label)
				select id, 'Lantai 1' from buildings where code in ('A', 'B');
			insert into clean_dorm_rooms (floor_id, label)
				select f.id, b.code || '01' from clean_dorm_floors f join buildings b on b.id = f.building_id;
			insert into sr_periods (name, starts_on, ends_on)
				values ('Aktif', current_date - 2, current_date + 2),
					('Kedaluwarsa', current_date - 10, current_date - 4);
		`);
			for (const [id, department, position, building, active, tenure] of [
				["a", "HCO", "ANGGOTA", "A", true, "Aktif"],
				["b", "HCO", "KADEP", "B", true, "Aktif"],
				["kadep", "ADAPTIF", "KADEP", "A", true, "Aktif"],
				["granted", "ADAPTIF", "ANGGOTA", "A", true, "Aktif"],
				["inactive", "ADAPTIF", "KADEP", "A", false, "Aktif"],
				["expired", "ADAPTIF", "KADEP", "A", true, "Kedaluwarsa"],
			] as const) {
				await db.transaction(async (tx) => {
					await tx.execute(sql`insert into "user" (id, name, email, username)
						values (${id}, ${id}, ${`${id}@synthetic.invalid`}, ${id})`);
					await tx.execute(sql`insert into user_profiles (user_id, actor, is_active, must_change_password)
						values (${id}, 'SR', ${active}, false)`);
					await tx.execute(sql`insert into sr_profiles (user_id, department_code, position_code, building_id)
						values (${id}, ${department}, ${position}, ${buildings[building]})`);
					await tx.execute(sql`insert into sr_period_memberships (user_id, period_id)
						select ${id}, id from sr_periods where name = ${tenure}`);
				});
			}
			await db.$client.query(
				"insert into user_permission_grants (user_id, permission_code, granted_by_user_id) values ('granted', 'CLEAN_DORM_PERIOD_MANAGE', 'kadep')",
			);
		}, 30_000);

		afterAll(async () => {
			await db?.$client.end();
		});

		test("new inventory and period tables have RLS and exclude Data API roles", async () => {
			const { rows } = await db.$client.query(`
			select tablename, rowsecurity,
				not exists (
					select 1 from pg_roles
					where rolname in ('anon', 'authenticated')
					and has_table_privilege(rolname, 'public.' || tablename, 'SELECT, INSERT, UPDATE, DELETE')
				) as api_denied
			from pg_tables
			where schemaname = 'public' and tablename like 'clean_dorm_%'
		`);
			expect(rows).toHaveLength(7);
			expect(rows.every((row) => row.rowsecurity && row.api_denied)).toBe(true);
		});

		test("current assignment scopes rooms and inactive or expired SR fail closed", async () => {
			expect(
				(await caller("a").workspace()).inventory.map((room) => room.roomLabel),
			).toEqual(["A01"]);
			expect(
				(await caller("b").workspace()).inventory.map((room) => room.roomLabel),
			).toEqual(["B01"]);
			for (const id of [null, "inactive", "expired"]) {
				await expect(caller(id).workspace()).rejects.toMatchObject({
					code: "UNAUTHORIZED",
				});
			}
		});

		test("periods and targets are scoped, immutable across master edits, and manager writes check live grants", async () => {
			const input = { ...window, buildingIds: [buildings.A] };
			expect(await caller("b").management()).toBeNull();
			await expect(caller("b").createPeriod(input)).rejects.toMatchObject({
				code: "FORBIDDEN",
			});
			await expect(
				caller("kadep").createPeriod({
					...input,
					buildingIds: [buildings.A, buildings.C],
				}),
			).rejects.toMatchObject({ code: "BAD_REQUEST" });

			const { id: periodId } = await caller("granted").createPeriod(input);
			expect((await caller("a").workspace()).periods).toMatchObject([
				{ id: periodId, status: "ENDED" },
			]);
			expect((await caller("b").workspace()).periods).toEqual([]);
			await expect(
				caller("b").periodTargets({ periodId, buildingId: buildings.A }),
			).rejects.toMatchObject({ code: "FORBIDDEN" });
			await expect(
				caller("b").periodTargets({ periodId, buildingId: buildings.B }),
			).rejects.toMatchObject({ code: "NOT_FOUND" });

			const change = { ...window, periodId, version: 1, name: "Diperbarui" };
			await caller("kadep").updatePeriod(change);
			await expect(caller("kadep").updatePeriod(change)).rejects.toMatchObject({
				code: "CONFLICT",
			});
			await db.$client.query(
				"update clean_dorm_rooms set label = 'A02' where label = 'A01'",
			);
			await db.$client.query(
				"update clean_dorm_floors set label = 'Lantai baru' where building_id = $1",
				[buildings.A],
			);
			const coverage = await caller("a").periodTargets({
				periodId,
				buildingId: buildings.A,
			});
			expect(coverage).toMatchObject({
				targetCount: 1,
				targets: [{ roomLabel: "A01", floorLabel: "Lantai 1" }],
			});
			expect((await caller("a").workspace()).inventory).toMatchObject([
				{ roomLabel: "A02", floorLabel: "Lantai baru" },
			]);

			await db.$client.query(
				"update user_permission_grants set revoked_by_user_id = 'kadep', revoked_at = now() where user_id = 'granted'",
			);
			await expect(
				caller("granted").updatePeriod({ ...change, version: 2 }),
			).rejects.toMatchObject({ code: "FORBIDDEN" });
		});

		test("drafts are private, versioned, independent per inspector, and writable only in the open window", async () => {
			const {
				rows: [times],
			} = await db.$client.query<{ starts: Date; ends: Date }>(
				"select now() - interval '1 hour' as starts, now() + interval '1 hour' as ends",
			);
			if (!times) throw new Error("Missing inspection period fixture times");
			const period = {
				name: "Draf sintetis",
				startsAt: times.starts.toISOString(),
				endsAt: times.ends.toISOString(),
			};
			const { id: periodId } = await caller("kadep").createPeriod({
				...period,
				buildingIds: [buildings.A, buildings.B],
			});
			const coverage = await caller("a").periodTargets({
				periodId,
				buildingId: buildings.A,
			});
			const [targetRoom] = coverage.targets;
			if (!targetRoom) throw new Error("Missing inspection room fixture");
			const input = { periodId, roomId: targetRoom.roomId };
			const ratings = { bathroom: 5, room: null, odor: 2 };
			const emptyMedia = { bathroom: [], bedroom: [], odor: [] };
			const initial = {
				...input,
				version: null,
				ratings,
				descriptions: {
					bathroom: " Catatan toilet ",
					room: null,
					odor: null,
				},
				hasResidentConflict: null,
				conflictDescription: null,
				media: emptyMedia,
			};
			expect(await caller("a").inspectionDraft(input)).toMatchObject({
				draft: null,
				inspectorName: "a",
				attachmentsAvailable: true,
				period: { status: "OPEN" },
			});
			await expect(
				caller("a").saveInspectionDraft({ ...initial, roomId: randomUUID() }),
			).rejects.toMatchObject({ code: "NOT_FOUND" });
			await expect(
				caller("a").saveInspectionDraft({
					...initial,
					ratings: { ...ratings, odor: 6 },
				}),
			).rejects.toMatchObject({ code: "BAD_REQUEST" });
			for (const inspector of [null, "inactive", "expired", "b"]) {
				const code = inspector === "b" ? "FORBIDDEN" : "UNAUTHORIZED";
				await expect(
					caller(inspector).inspectionDraft(input),
				).rejects.toMatchObject({ code });
				await expect(
					caller(inspector).saveInspectionDraft(initial),
				).rejects.toMatchObject({ code });
			}
			const competing = await Promise.allSettled([
				caller("a").saveInspectionDraft(initial),
				caller("a").saveInspectionDraft(initial),
			]);
			expect(
				competing.filter((result) => result.status === "fulfilled"),
			).toHaveLength(1);
			expect(
				competing.find((result) => result.status === "rejected"),
			).toMatchObject({ reason: { code: "CONFLICT" } });
			const restored = (await caller("a").inspectionDraft(input)).draft;
			expect(restored).toMatchObject({
				version: 1,
				ratings,
				descriptions: {
					bathroom: "Catatan toilet",
					room: null,
					odor: null,
				},
				score: null,
				finalizedAt: null,
			});
			expect((await caller("kadep").inspectionDraft(input)).draft).toBeNull();
			await expect(
				caller("kadep").saveInspectionDraft({ ...initial, version: 1 }),
			).rejects.toMatchObject({ code: "CONFLICT" });
			const ownDraft = await caller("kadep").saveInspectionDraft({
				...initial,
				descriptions: { bathroom: null, room: null, odor: null },
			});
			expect(ownDraft.id).not.toBe(restored?.id);

			const sampleJpeg = new Uint8Array(
				await sharp({
					create: {
						width: 8,
						height: 8,
						channels: 3,
						background: { r: 255, g: 111, b: 111 },
					},
				})
					.jpeg()
					.toBuffer(),
			);
			const uploadSectionMedia = async () => {
				const intent = await caller("a").uploadIntent({
					contentType: "image/jpeg",
				});
				const key = new URL(intent.upload.url).pathname.replace(
					/^\/upload\//,
					"",
				);
				storage.putRawForTest?.(key, sampleJpeg, "image/jpeg");
				return caller("a").completeUpload({
					uploadIntentId: intent.uploadIntentId,
				});
			};
			const bathroomMedia = await uploadSectionMedia();
			const bedroomMedia = await uploadSectionMedia();

			const updated = {
				...initial,
				version: 1,
				ratings: { ...ratings, room: 5 },
				descriptions: { bathroom: null, room: "Rapi", odor: null },
				hasResidentConflict: true,
				conflictDescription: "Perlu mediasi piket",
				media: {
					bathroom: [bathroomMedia.mediaId],
					bedroom: [bedroomMedia.mediaId],
					odor: [],
				},
			};
			expect(await caller("a").saveInspectionDraft(updated)).toMatchObject({
				id: restored?.id,
				version: 2,
				score: 4,
				hasResidentConflict: true,
				conflictDescription: "Perlu mediasi piket",
			});
			await expect(
				caller("a").saveInspectionDraft(updated),
			).rejects.toMatchObject({ code: "CONFLICT" });
			expect(
				await caller("a").periodTargets({ periodId, buildingId: buildings.A }),
			).toEqual({
				...coverage,
				draftCount: 1,
				inspectedCount: 1,
				remainingCount: coverage.remainingCount - 1,
				targets: coverage.targets.map((target) =>
					target.roomId === input.roomId
						? { ...target, inspectionStatus: "DRAFT" }
						: target,
				),
			});
			expect(
				await caller("a").finalizeInspection({ ...input, version: 2 }),
			).toMatchObject({
				id: restored?.id,
				version: 3,
				score: 4,
			});
			const { rows } = await db.$client.query(
				"select count(*)::int as drafts, count(finalized_at)::int as completed from clean_dorm_inspections where period_id = $1 and room_id = $2",
				[periodId, input.roomId],
			);
			expect(rows).toEqual([{ drafts: 2, completed: 1 }]);
			await expect(
				db.$client.query(
					"update clean_dorm_inspections set bathroom = 0 where id = $1",
					[restored?.id],
				),
			).rejects.toMatchObject({ code: "23514" });

			const upcoming = await caller("kadep").createPeriod({
				...period,
				startsAt: times.ends.toISOString(),
				endsAt: new Date(times.ends.getTime() + 3600_000).toISOString(),
				buildingIds: [buildings.A],
			});
			await expect(
				caller("a").saveInspectionDraft({ ...initial, periodId: upcoming.id }),
			).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
			await caller("kadep").updatePeriod({
				...period,
				endsAt: new Date(times.starts.getTime() + 60_000).toISOString(),
				periodId,
				version: 1,
			});
			await expect(
				caller("kadep").saveInspectionDraft({
					...initial,
					version: ownDraft.version,
				}),
			).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
			expect(await caller("a").inspectionDraft(input)).toMatchObject({
				draft: { id: restored?.id, version: 3 },
				period: { status: "ENDED" },
			});
		});
	},
);
