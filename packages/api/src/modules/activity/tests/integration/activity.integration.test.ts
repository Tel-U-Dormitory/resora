import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { getActiveIdentity } from "@resora/auth/sr-access";
import { createDb, type Database } from "@resora/db";
import { seedOrganization } from "@resora/db/organization";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import {
	cancelParticipantRegistration,
	registerParticipant,
} from "../../../../application/activity-participants";
import { createRegistrationEvent } from "../../../../application/activity-registration";
import { eventDraftSchema } from "../../../../contracts/attendance";
import { appRouter } from "../../../../routers";
import { lockEventForManagement } from "../../../events/events.public";
import { insertParticipantRegistration } from "../../activity.public";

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

		async function participant(actor: keyof typeof ids) {
			const identity = await getActiveIdentity(db, ids[actor]);
			if (!identity) throw Error("Synthetic identity is unavailable");
			return identity;
		}

		async function publishedFixture(capacity: number | null, enabled = true) {
			const { eventId } = await caller("owner").activity.create({
				event,
				registration: { enabled, capacity, window: null },
			});
			await caller("other").attendance.publish({ eventId });
			return eventId;
		}

		// Only the integration tests supply an affirmative participant policy.
		const approvedFixture = () => true;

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

		test("participant status is caller-scoped and participant writes fail closed without policy", async () => {
			const member = await participant("member");
			const other = await participant("other");
			const eventId = await publishedFixture(null);
			const disabled = await publishedFixture(null, false);
			const draft = (
				await caller("owner").activity.create({ event, registration })
			).eventId;
			const missingId = randomUUID();
			await expect(
				caller().activity.getMyRegistration({ eventId }),
			).rejects.toMatchObject({ code: "UNAUTHORIZED" });
			await expect(
				registerParticipant(db, member, eventId),
			).rejects.toMatchObject({ code: "FORBIDDEN" });
			await expect(
				registerParticipant(db, member, eventId, () => false),
			).rejects.toMatchObject({ code: "FORBIDDEN" });
			await expect(
				registerParticipant(db, member, disabled, approvedFixture),
			).rejects.toMatchObject({ code: "FORBIDDEN" });
			for (const unavailable of [draft, missingId])
				await expect(
					registerParticipant(db, member, unavailable, approvedFixture),
				).rejects.toMatchObject({ code: "NOT_FOUND" });
			await db.$client.query(
				"UPDATE events SET visibility = 'HIDDEN' WHERE id = $1",
				[eventId],
			);
			await expect(
				registerParticipant(db, member, eventId, approvedFixture),
			).rejects.toMatchObject({ code: "NOT_FOUND" });
			await db.$client.query(
				"UPDATE events SET visibility = 'VISIBLE' WHERE id = $1",
				[eventId],
			);
			const registered = await registerParticipant(
				db,
				member,
				eventId,
				approvedFixture,
			);
			expect(registered).toMatchObject({
				eventId,
				status: "REGISTERED",
				cancelledAt: null,
			});
			expect(
				await caller("member").activity.getMyRegistration({ eventId }),
			).toEqual(registered);
			expect(
				await caller("other").activity.getMyRegistration({ eventId }),
			).toBeNull();
			expect(
				await caller("member").activity.getMyRegistration({
					eventId: missingId,
				}),
			).toBeNull();
			await expect(
				caller("other").activity.getMyRegistration({
					eventId,
					userId: ids.member,
				} as never),
			).rejects.toMatchObject({ code: "BAD_REQUEST" });
			await expect(
				cancelParticipantRegistration(
					db,
					other,
					eventId,
					registered.registrationId,
					approvedFixture,
				),
			).rejects.toMatchObject({ code: "NOT_FOUND" });
			await expect(
				cancelParticipantRegistration(
					db,
					member,
					eventId,
					registered.registrationId,
				),
			).rejects.toMatchObject({ code: "FORBIDDEN" });
			await registerParticipant(db, other, eventId, approvedFixture);
			expect(
				await caller("owner").activity.getConfiguration({ eventId }),
			).toMatchObject({ registrationCount: 2, remainingCapacity: null });
			await expect(
				registerParticipant(db, member, eventId, approvedFixture),
			).rejects.toMatchObject({
				code: "CONFLICT",
				message: "ALREADY_REGISTERED",
			});
			await expect(
				db.$client.query(
					"INSERT INTO activity_registrations(event_id,user_id,registered_at) VALUES ($1,$2,now())",
					[eventId, ids.member],
				),
			).rejects.toMatchObject({ code: "23505" });
		});

		test("the department event report and complete CSV include active and cancelled records without identity identifiers", async () => {
			const eventId = await publishedFixture(20);
			const member = await participant("member");
			const other = await participant("other");
			const first = await registerParticipant(
				db,
				member,
				eventId,
				approvedFixture,
			);
			const second = await registerParticipant(
				db,
				other,
				eventId,
				approvedFixture,
			);
			await cancelParticipantRegistration(
				db,
				member,
				eventId,
				first.registrationId,
				approvedFixture,
			);
			await expect(
				caller("other").activity.getRegistrationReport({ eventId }),
			).rejects.toMatchObject({ code: "FORBIDDEN" });
			await expect(
				caller("member").activity.exportRegistrationReport({ eventId }),
			).rejects.toMatchObject({ code: "FORBIDDEN" });
			await expect(
				caller().activity.exportRegistrationReport({ eventId }),
			).rejects.toMatchObject({ code: "UNAUTHORIZED" });
			const owner = caller("owner").activity;
			const report = await owner.getRegistrationReport({ eventId, limit: 1 });
			expect(report).toMatchObject({
				eventTitle: event.title,
				totals: { active: 1, cancelled: 1 },
				hasMore: true,
			});
			expect(report.participants).toHaveLength(1);
			expect(report.participants[0]).not.toHaveProperty("userId");
			const csv = (await owner.exportRegistrationReport({ eventId })).content;
			expect(csv).toContain('"Pendaftar aktif","1"');
			expect(csv).toContain('"Pendaftaran dibatalkan","1"');
			expect(csv).toContain('"Synthetic SR","Dibatalkan"');
			expect(csv).toContain('"Synthetic SR","Terdaftar"');
			expect(csv).not.toContain(ids.member);
			expect(csv).not.toContain(second.registrationId);
		});

		test("registration report and CSV apply the same authorized status filter", async () => {
			const eventId = await publishedFixture(20);
			const member = await participant("member");
			const other = await participant("other");
			const active = await registerParticipant(
				db,
				member,
				eventId,
				approvedFixture,
			);
			const cancelled = await registerParticipant(
				db,
				other,
				eventId,
				approvedFixture,
			);
			await cancelParticipantRegistration(
				db,
				other,
				eventId,
				cancelled.registrationId,
				approvedFixture,
			);
			const owner = caller("owner").activity;
			const input = { eventId, status: "CANCELLED" as const };
			const filtered = await owner.getRegistrationReport({
				...input,
				limit: 1,
			});
			expect(filtered).toMatchObject({
				status: "CANCELLED",
				totals: { active: 1, cancelled: 1 },
				hasMore: false,
			});
			expect(filtered.participants.map((row) => row.registrationId)).toEqual([
				cancelled.registrationId,
			]);
			const registered = await owner.getRegistrationReport({
				eventId,
				status: "REGISTERED",
			});
			expect(registered.participants.map((row) => row.registrationId)).toEqual([
				active.registrationId,
			]);
			const file = await owner.exportRegistrationReport(input);
			expect(file.filename).toEndWith("-dibatalkan.csv");
			expect(file.content).toContain('"Filter daftar peserta","Dibatalkan"');
			expect(file.content).toContain('"Synthetic SR","Dibatalkan"');
			expect(file.content).not.toContain('"Synthetic SR","Terdaftar"');
			await expect(
				caller("other").activity.exportRegistrationReport(input),
			).rejects.toMatchObject({ code: "FORBIDDEN" });
			await expect(
				owner.getRegistrationReport({ ...input, status: "PENDING" } as never),
			).rejects.toMatchObject({ code: "BAD_REQUEST" });
		});

		test("confirmation is an opt-in setting restricted to finite event quotas", async () => {
			const eventId = await publishedFixture(20);
			const owner = caller("owner").activity;
			expect(
				(await owner.getConfiguration({ eventId })).confirmationRequired,
			).toBe(false);
			const required = { ...registration, confirmationRequired: true };
			await expect(
				caller("other").activity.configure({ eventId, registration: required }),
			).rejects.toMatchObject({ code: "FORBIDDEN" });
			await owner.configure({ eventId, registration: required });
			await expect(
				owner.configure({
					eventId,
					registration: { ...registration, capacity: null },
				}),
			).rejects.toMatchObject({ code: "BAD_REQUEST" });
			await expect(
				db.$client.query(
					"UPDATE activity_registration_configs SET capacity = NULL WHERE event_id = $1",
					[eventId],
				),
			).rejects.toMatchObject({ code: "23514" });
			expect(
				(await owner.getConfiguration({ eventId })).confirmationRequired,
			).toBe(true);
			const updated = await owner.configure({
				eventId,
				registration: {
					...required,
					confirmationRequired: false,
					capacity: null,
				},
			});
			expect(updated).toMatchObject({
				confirmationRequired: false,
				capacity: null,
			});
		});

		test("waiting-list configuration is opt-in, scoped and retained by legacy saves", async () => {
			const eventId = await publishedFixture(20);
			const owner = caller("owner").activity;
			expect(
				(await owner.getConfiguration({ eventId })).waitingListEnabled,
			).toBe(false);
			await expect(
				caller("other").activity.configure({
					eventId,
					registration: { ...registration, waitingListEnabled: true },
				}),
			).rejects.toMatchObject({ code: "FORBIDDEN" });
			await owner.configure({
				eventId,
				registration: { ...registration, waitingListEnabled: true },
			});
			expect(
				(await owner.configure({ eventId, registration })).waitingListEnabled,
			).toBe(true);
			expect(
				(
					await owner.configure({
						eventId,
						registration: { ...registration, waitingListEnabled: false },
					})
				).waitingListEnabled,
			).toBe(false);
		});

		test("KADEP manages configuration-only classes within the authorized event", async () => {
			const first = await publishedFixture(null);
			const second = await publishedFixture(null);
			const owner = caller("owner").activity;
			await owner.saveRegistrationSession({
				eventId: first,
				session: { name: "Responsi A", capacity: 12 },
			});
			await owner.saveRegistrationSession({
				eventId: first,
				session: { name: "Responsi B", capacity: null },
			});
			const page = await owner.listRegistrationSessions({
				eventId: first,
				limit: 1,
			});
			expect(page.hasMore).toBe(true);
			const sessionId = page.sessions[0]?.id;
			if (!sessionId) throw new Error("Expected a configured session");
			await expect(
				owner.saveRegistrationSession({
					eventId: second,
					session: { sessionId, name: "Moved", capacity: 10 },
				}),
			).rejects.toMatchObject({ code: "NOT_FOUND" });
			await expect(
				caller("other").activity.listRegistrationSessions({ eventId: first }),
			).rejects.toMatchObject({ code: "FORBIDDEN" });
			await expect(
				caller("member").activity.saveRegistrationSession({
					eventId: first,
					session: { name: "Denied", capacity: null },
				}),
			).rejects.toMatchObject({ code: "FORBIDDEN" });
			await expect(
				owner.saveRegistrationSession({
					eventId: first,
					session: { name: "Invalid", capacity: 0 },
				}),
			).rejects.toMatchObject({ code: "BAD_REQUEST" });
			await owner.saveRegistrationSession({
				eventId: first,
				session: { sessionId, name: "Updated session", capacity: 32 },
			});
			expect(
				(await owner.listRegistrationSessions({ eventId: first, limit: 1 }))
					.sessions,
			).toEqual([{ id: sessionId, name: "Updated session", capacity: 32 }]);
			expect(
				(await owner.getConfiguration({ eventId: first })).registrationCount,
			).toBe(0);
		});

		test("personal registration detail verifies attempt ownership and rechecks Events visibility", async () => {
			const eventId = await publishedFixture(null);
			const member = await participant("member");
			const registration = await registerParticipant(
				db,
				member,
				eventId,
				approvedFixture,
			);
			const input = { registrationId: registration.registrationId };
			const detail = caller("member").activity.getMyRegistrationDetail;
			await expect(
				caller().activity.getMyRegistrationDetail(input),
			).rejects.toMatchObject({ code: "UNAUTHORIZED" });
			await expect(
				caller("other").activity.getMyRegistrationDetail(input),
			).rejects.toMatchObject({ code: "NOT_FOUND" });
			await expect(
				detail({ ...input, userId: ids.member } as never),
			).rejects.toMatchObject({ code: "BAD_REQUEST" });
			expect(await detail(input)).toMatchObject({
				accountId: ids.member,
				event: {
					title: event.title,
					startsAt: new Date(event.startsAt).toISOString(),
				},
				registration: {
					registrationId: registration.registrationId,
					status: "REGISTERED",
				},
			});
			await cancelParticipantRegistration(
				db,
				member,
				eventId,
				registration.registrationId,
				approvedFixture,
			);
			await db.$client.query(
				"UPDATE events SET visibility = 'HIDDEN' WHERE id = $1",
				[eventId],
			);
			const hidden = await detail(input);
			expect(hidden.event).toBeNull();
			expect(hidden.registration.status).toBe("CANCELLED");
			expect(hidden.registration).not.toHaveProperty("eventId");
		});

		test("personal registration history pages only caller records and hides restricted event metadata", async () => {
			const member = await participant("member");
			const hidden = await publishedFixture(null);
			const visible = await publishedFixture(null);
			const first = await registerParticipant(
				db,
				member,
				visible,
				approvedFixture,
			);
			const second = await registerParticipant(
				db,
				member,
				hidden,
				approvedFixture,
			);
			await db.$client.query(
				"UPDATE events SET visibility = 'HIDDEN' WHERE id = $1",
				[hidden],
			);
			await expect(
				caller().activity.myRegistrationHistory({}),
			).rejects.toMatchObject({ code: "UNAUTHORIZED" });
			await expect(
				caller("member").activity.myRegistrationHistory({
					userId: ids.other,
				} as never),
			).rejects.toMatchObject({ code: "BAD_REQUEST" });
			const page = await caller("member").activity.myRegistrationHistory({
				limit: 1,
			});
			const next = await caller("member").activity.myRegistrationHistory({
				limit: 1,
				offset: 1,
			});
			expect(page.accountId).toBe(ids.member);
			expect(page.hasMore).toBe(true);
			expect(page.registrations[0]).toMatchObject({
				registrationId: second.registrationId,
				eventTitle: null,
			});
			expect(page.registrations[0]).not.toHaveProperty("eventId");
			expect(next.registrations[0]).toMatchObject({
				registrationId: first.registrationId,
				eventTitle: event.title,
			});
			const outsider = await caller("colleague").activity.myRegistrationHistory(
				{},
			);
			expect(outsider.registrations).toEqual([]);
		});

		test("independent transactions cannot overbook the final slot or reduce capacity below the active count", async () => {
			const member = await participant("member");
			const other = await participant("other");
			const finalSlot = await publishedFixture(1);
			const results = await Promise.allSettled([
				registerParticipant(db, member, finalSlot, approvedFixture),
				registerParticipant(db, other, finalSlot, approvedFixture),
			]);
			expect(
				results.filter((result) => result.status === "fulfilled"),
			).toHaveLength(1);
			expect(
				results.find((result) => result.status === "rejected"),
			).toMatchObject({
				reason: { code: "CONFLICT", message: "REGISTRATION_FULL" },
			});
			expect(
				await caller("owner").activity.getConfiguration({ eventId: finalSlot }),
			).toMatchObject({
				enabled: true,
				registrationCount: 1,
				remainingCapacity: 0,
			});
			const colleague = await participant("colleague");
			await expect(
				registerParticipant(db, colleague, finalSlot, ({ config }) => {
					config.capacity = null;
					return true;
				}),
			).rejects.toMatchObject({
				code: "CONFLICT",
				message: "REGISTRATION_FULL",
			});

			const duplicate = await publishedFixture(null);
			const attempts = await Promise.allSettled([
				registerParticipant(db, member, duplicate, approvedFixture),
				registerParticipant(db, member, duplicate, approvedFixture),
			]);
			expect(
				attempts.filter((result) => result.status === "fulfilled"),
			).toHaveLength(1);
			expect(
				attempts.find((result) => result.status === "rejected"),
			).toMatchObject({
				reason: { code: "CONFLICT", message: "ALREADY_REGISTERED" },
			});

			const eventId = await publishedFixture(2);
			await registerParticipant(db, member, eventId, approvedFixture);
			const reduce = () =>
				caller("owner").activity.configure({
					eventId,
					registration: { enabled: true, window: null, capacity: 1 },
				});
			const race = await Promise.allSettled([
				registerParticipant(db, other, eventId, approvedFixture),
				reduce(),
			]);
			expect(
				race.filter((result) => result.status === "fulfilled"),
			).toHaveLength(1);
			expect(race.find((result) => result.status === "rejected")).toMatchObject(
				{ reason: { code: "CONFLICT" } },
			);
			const current = await caller("owner").activity.getConfiguration({
				eventId,
			});
			expect(current.registrationCount).toBe(current.capacity ?? -1);
			expect(current.remainingCapacity).toBe(0);
			if (current.capacity === 1) {
				await caller("owner").activity.configure({
					eventId,
					registration: { enabled: true, window: null, capacity: 2 },
				});
				await registerParticipant(db, other, eventId, approvedFixture);
			}
			const competingReductions = await Promise.allSettled([
				reduce(),
				reduce(),
			]);
			for (const result of competingReductions)
				expect(result).toMatchObject({
					status: "rejected",
					reason: { message: "CAPACITY_BELOW_REGISTRATIONS" },
				});
			expect(
				await caller("owner").activity.getConfiguration({ eventId }),
			).toMatchObject({
				capacity: 2,
				registrationCount: 2,
				remainingCapacity: 0,
			});
		});

		test("cancellation releases one slot under contention, retains history and rolls back failed writes", async () => {
			const member = await participant("member");
			const other = await participant("other");
			const eventId = await publishedFixture(1);
			await expect(
				db.transaction(async (tx) => {
					await lockEventForManagement(tx, eventId);
					await insertParticipantRegistration(
						tx,
						eventId,
						ids.member,
						1,
						new Date(),
					);
					throw Error("Synthetic rollback");
				}),
			).rejects.toThrow("Synthetic rollback");
			expect(
				await caller("owner").activity.getConfiguration({ eventId }),
			).toMatchObject({
				registrationCount: 0,
				remainingCapacity: 1,
			});
			const registered = await registerParticipant(
				db,
				member,
				eventId,
				approvedFixture,
			);
			const cancel = () =>
				cancelParticipantRegistration(
					db,
					member,
					eventId,
					registered.registrationId,
					approvedFixture,
				);
			const [first, second, attempt] = await Promise.allSettled([
				cancel(),
				cancel(),
				registerParticipant(db, other, eventId, approvedFixture),
			]);
			expect(
				[first, second].filter((result) => result.status === "fulfilled"),
			).toHaveLength(1);
			expect(
				[first, second].find((result) => result.status === "rejected"),
			).toMatchObject({
				reason: { code: "CONFLICT", message: "REGISTRATION_NOT_ACTIVE" },
			});
			if (attempt.status === "rejected") {
				expect(attempt.reason).toMatchObject({
					code: "CONFLICT",
					message: "REGISTRATION_FULL",
				});
				await registerParticipant(db, other, eventId, approvedFixture);
			}
			const cancelled = await caller("member").activity.getMyRegistration({
				eventId,
			});
			expect(cancelled).toMatchObject({
				registrationId: registered.registrationId,
				status: "CANCELLED",
				registeredAt: registered.registeredAt,
				cancelledAt: expect.any(String),
			});
			expect(
				await caller("other").activity.getMyRegistration({ eventId }),
			).toMatchObject({ status: "REGISTERED" });
			expect(
				await caller("owner").activity.getConfiguration({ eventId }),
			).toMatchObject({
				registrationCount: 1,
				remainingCapacity: 0,
			});
			const rls = await db.$client.query(
				"SELECT relrowsecurity, (SELECT count(*)::int FROM pg_policies WHERE schemaname='public' AND tablename='activity_registrations') policy_count FROM pg_class WHERE oid='public.activity_registrations'::regclass",
			);
			expect(rls.rows).toEqual([{ relrowsecurity: true, policy_count: 0 }]);
			await expect(
				db.$client.query(
					"UPDATE activity_registrations SET cancelled_at = registered_at - interval '1 second' WHERE id = $1",
					[registered.registrationId],
				),
			).rejects.toMatchObject({ code: "23514" });
			await expect(
				db.$client.query(
					"DELETE FROM activity_registration_configs WHERE event_id = $1",
					[eventId],
				),
			).rejects.toMatchObject({
				code: "23503",
				table: "activity_registrations",
			});
			const historyUser = randomUUID();
			await expect(
				db.transaction(async (tx) => {
					await tx.execute(
						sql`INSERT INTO "user"(id,name,email) VALUES (${historyUser}, 'Synthetic history', 'history@activity.invalid')`,
					);
					await tx.execute(
						sql`INSERT INTO activity_registrations(event_id,user_id,registered_at,cancelled_at) VALUES (${eventId}, ${historyUser}, now(), now())`,
					);
					await tx.execute(sql`DELETE FROM "user" WHERE id = ${historyUser}`);
				}),
			).rejects.toMatchObject({
				cause: { code: "23503", table: "activity_registrations" },
			});
			await expect(
				db.transaction(async (tx) => {
					await tx.execute(
						sql`DELETE FROM attendance_sessions WHERE internal_event_id = ${eventId}`,
					);
					await tx.execute(sql`DELETE FROM events WHERE id = ${eventId}`);
				}),
			).rejects.toMatchObject({
				cause: { code: "23503", table: "activity_registrations" },
			});
			expect(
				await caller("member").activity.getMyRegistration({ eventId }),
			).toEqual(cancelled);
		});
	},
);
