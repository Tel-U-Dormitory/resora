import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { getActiveIdentity } from "@resora/auth/sr-access";
import { createDb, type Database } from "@resora/db";
import { seedOrganization } from "@resora/db/organization";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createRegistrationEvent } from "../../../../application/activity-registration";
import { eventDraftSchema } from "../../../../contracts/attendance";
import { appRouter } from "../../../../routers";

const target = process.env.RESORA_ACTIVITY_TEST_DB_URL;
const databaseName = "resora_activity_test";

function scratchTarget(value: string) {
	const url = new URL(value);
	if (
		!["postgres:", "postgresql:"].includes(url.protocol) ||
		url.hostname !== "127.0.0.1" ||
		url.pathname !== `/${databaseName}` ||
		!url.username ||
		!url.port ||
		url.search ||
		url.hash
	)
		throw Error("EXPLICIT_EMPTY_LOOPBACK_ACTIVITY_DATABASE_REQUIRED");
	return url;
}

test("the Activity integration target must be a dedicated, explicit loopback database", () => {
	for (const url of [
		"postgresql://test@remote:5432/resora_activity_test",
		"postgresql://test@127.0.0.1:5432/resora",
		"postgresql://test@127.0.0.1/resora_activity_test",
		"postgresql://test@127.0.0.1:5432/resora_activity_test?host=remote",
	])
		expect(() => scratchTarget(url)).toThrow();
});

(target ? describe : describe.skip)(
	"Activity API on disposable PostgreSQL",
	() => {
		let db: Database;
		const ids = {
			owner: randomUUID(),
			colleague: randomUUID(),
			other: randomUUID(),
			member: randomUUID(),
		};
		const event = {
			title: "Synthetic registration event",
			startsAt: "2026-12-01T10:00:00Z",
			endsAt: "2026-12-01T11:00:00Z",
			session: { centerLat: 0, centerLng: 0 },
		};
		const registration = {
			enabled: true,
			window: {
				opensAt: "2026-12-01T08:00:00Z",
				closesAt: "2026-12-01T09:00:00Z",
			},
			capacity: 20,
		};

		function caller(actor?: keyof typeof ids) {
			return appRouter.createCaller({
				db,
				session: actor
					? ({ user: { id: ids[actor], name: "Synthetic SR" } } as never)
					: null,
			});
		}

		beforeAll(async () => {
			const url = scratchTarget(target ?? "");
			db = createDb({ DATABASE_URL: url.href, DB_POOL_MAX: 4 });
			const result = await db.$client.query(
				"SELECT current_database() name,current_user role,host(inet_server_addr()) host,inet_server_port() port,(SELECT count(*)::int FROM pg_tables WHERE schemaname IN ('public','drizzle')) tables",
			);
			expect(result.rows[0]).toEqual({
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
			const period = await db.$client.query(
				"INSERT INTO sr_periods(name,starts_on,ends_on) VALUES ('Synthetic active',CURRENT_DATE-2,CURRENT_DATE+2) RETURNING id",
			);
			for (const [index, [actor, id]] of Object.entries(ids).entries()) {
				await db.transaction(async (tx) => {
					await tx.execute(
						sql`INSERT INTO "user"(id,name,email,username) VALUES (${id},'Synthetic SR',${`${actor}@activity.invalid`},${`012${index}`})`,
					);
					await tx.execute(
						sql`INSERT INTO user_profiles(user_id,actor,must_change_password,is_active) VALUES (${id},'SR',false,true)`,
					);
					await tx.execute(
						sql`INSERT INTO sr_profiles(user_id,department_code,position_code,building_id) SELECT ${id},${actor === "other" ? "HCO" : "RND"},${actor === "member" ? "ANGGOTA" : "KADEP"},id FROM buildings WHERE code='A'`,
					);
					await tx.execute(
						sql`INSERT INTO sr_period_memberships(user_id,period_id) VALUES (${id},${period.rows[0].id})`,
					);
				});
			}
		}, 30_000);

		afterAll(async () => {
			await db?.$client.end();
		});

		test("scopes creation, configuration and reads while preserving the internal Events path", async () => {
			await expect(
				caller().activity.create({ event, registration }),
			).rejects.toMatchObject({ code: "UNAUTHORIZED" });
			await expect(
				caller("member").activity.create({ event, registration }),
			).rejects.toMatchObject({ code: "FORBIDDEN" });
			await expect(
				caller("owner").activity.create({
					event,
					registration: { ...registration, capacity: 0 },
				}),
			).rejects.toMatchObject({ code: "BAD_REQUEST" });
			await expect(
				caller("owner").attendance.create({ ...event, rosterCriteria: {} }),
			).rejects.toMatchObject({ code: "FORBIDDEN" });

			const { eventId } = await caller("owner").activity.create({
				event,
				registration,
			});
			const pair = await db.$client.query(
				"SELECT e.status event_status,s.status session_status FROM events e JOIN attendance_sessions s ON s.internal_event_id=e.id WHERE e.id=$1",
				[eventId],
			);
			expect(pair.rows).toEqual([
				{ event_status: "DRAFT", session_status: "INACTIVE" },
			]);
			expect(
				await caller("colleague").activity.getConfiguration({ eventId }),
			).toMatchObject({ departmentCode: "RND", capacity: 20, enabled: true });
			await expect(
				caller("other").activity.getConfiguration({ eventId }),
			).rejects.toMatchObject({ code: "FORBIDDEN" });
			await expect(
				caller("other").activity.configure({ eventId, registration }),
			).rejects.toMatchObject({ code: "FORBIDDEN" });
			await expect(
				caller("owner").activity.configure({
					eventId: randomUUID(),
					registration,
				}),
			).rejects.toMatchObject({ code: "NOT_FOUND" });
			expect(
				await caller("colleague").activity.configure({
					eventId,
					registration: { enabled: false, window: null, capacity: null },
				}),
			).toMatchObject({
				enabled: false,
				opensAt: null,
				closesAt: null,
				capacity: null,
			});
			const legacy = await caller("other").attendance.create({
				...event,
				rosterCriteria: {},
			});
			await expect(
				caller("other").activity.configure({
					eventId: legacy.eventId,
					registration,
				}),
			).rejects.toMatchObject({ code: "NOT_FOUND" });
		});

		test("the database rejects invalid configurations and rolls back event and session insertion", async () => {
			const identity = await getActiveIdentity(db, ids.owner);
			if (!identity) throw Error("Expected synthetic identity");
			const title = "Synthetic rollback event";
			const draft = eventDraftSchema.parse({
				...event,
				title,
				rosterCriteria: {},
			});
			await expect(
				createRegistrationEvent(db, identity, draft, {
					...registration,
					capacity: -1,
				}),
			).rejects.toMatchObject({ cause: { code: "23514" } });
			expect(
				(
					await db.$client.query("SELECT id FROM events WHERE title=$1", [
						title,
					])
				).rows,
			).toEqual([]);
			expect(
				(
					await db.$client.query(
						"SELECT s.id FROM attendance_sessions s LEFT JOIN events e ON e.id=s.internal_event_id WHERE e.id IS NULL",
					)
				).rows,
			).toEqual([]);
			await expect(
				db.$client.query(
					"INSERT INTO activity_registration_configs(event_id,department_code,enabled) VALUES ($1,'RND',true)",
					[randomUUID()],
				),
			).rejects.toMatchObject({ code: "23503" });
		});

		test("concurrent repeated configuration keeps one row and reports existing lifecycle facts", async () => {
			const owner = caller("owner");
			const { eventId } = await owner.activity.create({ event, registration });
			const draft = await owner.activity.getConfiguration({ eventId });
			expect(draft).toMatchObject({
				opensAt: "2026-12-01T08:00:00.000Z",
				closesAt: "2026-12-01T09:00:00.000Z",
				facts: {
					windowConfigured: true,
					eventStatus: "DRAFT",
					eventVisibility: "VISIBLE",
				},
			});
			await expect(owner.attendance.publish({ eventId })).rejects.toMatchObject(
				{ code: "FORBIDDEN" },
			);
			await caller("other").attendance.publish({ eventId });
			const disabled = { capacity: null, window: null, enabled: false };
			const responses = await Promise.all([
				owner.activity.configure({ eventId, registration: disabled }),
				caller("colleague").activity.configure({
					eventId,
					registration: disabled,
				}),
			]);
			for (const result of responses)
				expect(result).toMatchObject({
					eventId,
					enabled: false,
					capacity: null,
					opensAt: null,
					closesAt: null,
					facts: {
						windowConfigured: false,
						openingReached: null,
						closingReached: null,
						eventStatus: "PUBLISHED",
						eventVisibility: "VISIBLE",
					},
				});
			expect(
				(
					await db.$client.query(
						"SELECT enabled FROM activity_registration_configs WHERE event_id = $1",
						[eventId],
					)
				).rows,
			).toEqual([{ enabled: false }]);
			expect(await owner.activity.getConfiguration({ eventId })).toMatchObject({
				enabled: false,
				facts: { eventStatus: "PUBLISHED" },
			});
			expect(
				await owner.activity.configure({ eventId, registration }),
			).toMatchObject({
				enabled: true,
				capacity: 20,
				facts: { eventStatus: "PUBLISHED" },
			});
		});

		test("the configuration has RLS and follows its event on deletion", async () => {
			const { eventId } = await caller("owner").activity.create({
				event,
				registration,
			});
			const rls = await db.$client.query(
				"SELECT relrowsecurity FROM pg_class WHERE oid = 'public.activity_registration_configs'::regclass",
			);
			expect(rls.rows).toEqual([{ relrowsecurity: true }]);
			await expect(
				db.$client.query(
					"UPDATE activity_registration_configs SET closes_at = NULL WHERE event_id = $1",
					[eventId],
				),
			).rejects.toMatchObject({ code: "23514" });

			await db.transaction(async (tx) => {
				await tx.execute(
					sql`DELETE FROM attendance_sessions WHERE internal_event_id = ${eventId}`,
				);
				await tx.execute(sql`DELETE FROM events WHERE id = ${eventId}`);
			});
			const configs = await db.$client.query(
				"SELECT event_id FROM activity_registration_configs WHERE event_id = $1",
				[eventId],
			);
			expect(configs.rows).toEqual([]);
		});

		test("management listing derives live department, pages and reflects saved configuration", async () => {
			const rnd = caller("owner").activity;
			const hco = caller("other").activity;
			await expect(
				caller().activity.listManagedEvents({}),
			).rejects.toMatchObject({ code: "UNAUTHORIZED" });
			await expect(
				caller("member").activity.listManagedEvents({}),
			).rejects.toMatchObject({ code: "FORBIDDEN" });
			await expect(
				hco.listManagedEvents({ departmentCode: "RND" } as never),
			).rejects.toMatchObject({ code: "BAD_REQUEST" });
			expect(await hco.listManagedEvents({})).toEqual({
				scope: { accountId: ids.other, departmentCode: "HCO" },
				events: [],
				hasMore: false,
			});
			const { eventId } = await rnd.create({
				event: { ...event, title: "RND listing fixture" },
				registration,
			});
			const { eventId: otherId } = await hco.create({
				event: { ...event, title: "HCO listing fixture" },
				registration: { enabled: false, window: null, capacity: null },
			});
			const ordinary = await caller("other").attendance.create({
				...event,
				rosterCriteria: {},
			});
			const listed = (await rnd.listManagedEvents({})).events;
			expect(listed.find((item) => item.eventId === eventId)).toEqual({
				eventId,
				title: "RND listing fixture",
				startsAt: "2026-12-01T10:00:00.000Z",
				endsAt: "2026-12-01T11:00:00.000Z",
				status: "DRAFT",
				enabled: true,
				opensAt: "2026-12-01T08:00:00.000Z",
				closesAt: "2026-12-01T09:00:00.000Z",
				capacity: 20,
			});
			expect(listed.map((item) => item.eventId)).not.toContain(otherId);
			expect(
				(await hco.listManagedEvents({})).events.map((item) => item.eventId),
			).toEqual([otherId]);
			expect(
				(await hco.listManagedEvents({})).events.map((item) => item.eventId),
			).not.toContain(ordinary.eventId);
			const pageSize = 1;
			expect(listed.length).toBeGreaterThan(2);
			const idsAcrossPages: string[] = [];
			for (let offset = 0; offset <= listed.length; offset += pageSize) {
				const response = await rnd.listManagedEvents({
					limit: pageSize,
					offset,
				});
				expect(response.events).toEqual(
					listed.slice(offset, offset + pageSize),
				);
				expect(response.hasMore).toBe(offset + pageSize < listed.length);
				idsAcrossPages.push(...response.events.map((item) => item.eventId));
			}
			expect(idsAcrossPages).toEqual([...new Set(idsAcrossPages)].sort());
			await rnd.configure({
				eventId,
				registration: { enabled: false, window: null, capacity: null },
			});
			expect(
				(await rnd.listManagedEvents({})).events.find(
					(item) => item.eventId === eventId,
				),
			).toMatchObject({
				enabled: false,
				opensAt: null,
				closesAt: null,
				capacity: null,
			});
			const colleague = caller("colleague").activity;
			await db.$client.query(
				"UPDATE sr_profiles SET department_code = 'HCO' WHERE user_id = $1",
				[ids.colleague],
			);
			try {
				const transferred = await colleague.listManagedEvents({});
				expect(transferred.scope).toEqual({
					accountId: ids.colleague,
					departmentCode: "HCO",
				});
				expect(transferred.events.map((item) => item.eventId)).toEqual([
					otherId,
				]);
			} finally {
				await db.$client.query(
					"UPDATE sr_profiles SET department_code = 'RND' WHERE user_id = $1",
					[ids.colleague],
				);
			}
		});
	},
);
