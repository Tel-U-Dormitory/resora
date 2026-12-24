import { expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import type { ActiveIdentity, ActiveSrIdentity } from "@resora/auth/sr-access";
import {
	type EventEditAuditState,
	eventAuditLogs,
	eventDeletionAudits,
	events,
} from "@resora/db/schema/events";
import { getTableName } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/pg-core";
import { appRouter } from "../../../routers";
import {
	activateSession,
	closeEvent,
	deleteEventDraft,
	getEvent,
	listEvents,
} from "..";
import { fixture } from "./fixtures/event-workflow";

const sr = (
	positionCode = "ANGGOTA",
	departmentCode = "HCO",
): ActiveSrIdentity => ({
	userId: "synthetic-admin",
	actor: "SR",
	nim: "0000000001",
	isActive: true,
	mustChangePassword: false,
	isSuperadmin: false,
	departmentCode,
	positionCode,
	buildingId: randomUUID(),
});

test("event audit schema/migration is additive with mandatory states/reason, FKs and append-only triggers", () => {
	const table = getTableConfig(eventAuditLogs);
	expect(table.foreignKeys).toHaveLength(2);
	expect(table.indexes).toHaveLength(1);
	expect(table.checks).toHaveLength(3);
	const sql = readFileSync(
		new URL(
			"../../../../../db/src/migrations/20261015073510_superadmin_event_editing/migration.sql",
			import.meta.url,
		),
		"utf8",
	);
	expect(
		[...sql.matchAll(/CREATE TABLE "([^"]+)"/g)].map((match) => match[1]),
	).toEqual(["event_audit_logs"]);
	expect(sql).toContain("BEFORE UPDATE OR DELETE");
	expect(sql).toContain("BEFORE TRUNCATE");
	expect(sql).toContain("ERRCODE = '23514'");
	expect(sql).not.toMatch(
		/ALTER TABLE "(?:events|attendance_records|qr_challenges)"/,
	);
});

function unusedDraft() {
	const f = fixture();
	f.state.event.status = "DRAFT";
	f.state.event.publishedAt = null;
	f.state.participants = [];
	return f;
}
const reason = "Synthetic administrative decision";

test("SR list/detail denies hidden/archived URLs; operators retain permitted management access and archive filtering", async () => {
	for (const visibility of ["VISIBLE", "HIDDEN", "ARCHIVED"] as const) {
		const f = fixture();
		f.state.event.visibility = visibility;
		if (visibility === "ARCHIVED") {
			f.state.event.status = "CLOSED";
			f.state.session.status = "CLOSED";
		}
		f.state.identity = sr("ANGGOTA", "RND");
		const participant = f.state.participants[0];
		if (!participant) throw new Error("Missing synthetic invitation");
		f.state.participants.push({
			...participant,
			userId: f.state.identity.userId,
		});
		const listing = await listEvents(f.db, f.state.identity);
		expect(listing.events).toHaveLength(visibility === "VISIBLE" ? 1 : 0);
		const filter = f.state.filters.find((query) => query.table === "events");
		expect(filter?.params).toContain("VISIBLE");
		expect(filter?.params).toContain(f.state.identity.userId);
		if (visibility !== "VISIBLE")
			await expect(
				getEvent(f.db, f.state.identity, f.state.event.id),
			).rejects.toMatchObject({ code: "NOT_FOUND" });
		else
			expect(
				(await getEvent(f.db, f.state.identity, f.state.event.id))
					.administration,
			).toBeNull();
		await expect(
			listEvents(f.db, f.state.identity, { visibility: "ARCHIVED" }),
		).rejects.toMatchObject({ code: "FORBIDDEN" });
		f.state.identity = sr();
		expect((await listEvents(f.db, f.state.identity)).events).toHaveLength(
			visibility === "ARCHIVED" ? 0 : 1,
		);
		expect(
			(await getEvent(f.db, f.state.identity, f.state.event.id)).canManage,
		).toBe(true);
		f.state.identity = { ...sr("ANGGOTA", "RND"), isSuperadmin: true };
		expect(
			(await listEvents(f.db, f.state.identity, { visibility })).events,
		).toHaveLength(1);
		expect(
			(await getEvent(f.db, f.state.identity, f.state.event.id)).administration,
		).not.toBeNull();
	}
});

test("hidden INACTIVE activation is denied, HCO may still close, and visible HCO activation is unchanged", async () => {
	const f = fixture();
	f.state.identity = sr();
	f.state.event.visibility = "HIDDEN";
	await expect(
		activateSession(f.db, f.state.identity, f.state.event.id),
	).rejects.toMatchObject({
		code: "CONFLICT",
		message: "HIDDEN_EVENT_ACTIVATION_FORBIDDEN",
	});
	expect(f.state.writes).toHaveLength(0);
	await closeEvent(f.db, f.state.identity, f.state.event.id);
	expect(f.state.event).toMatchObject({
		status: "CLOSED",
		visibility: "HIDDEN",
	});
	expect(f.state.session.status).toBe("CLOSED");
	const visible = fixture();
	visible.state.identity = sr();
	await activateSession(
		visible.db,
		visible.state.identity,
		visible.state.event.id,
	);
	expect(visible.state.session.status).toBe("ACTIVE");
	expect(visible.state.qrReferences).toHaveLength(1);
});

test("eligible DRAFT deletes session then event, leaving only the immutable deletion tombstone", async () => {
	const f = unusedDraft();
	expect(
		(await getEvent(f.db, f.state.identity, f.state.event.id)).administration
			?.canDeleteDraft,
	).toBe(true);
	await deleteEventDraft(f.db, f.state.identity, {
		eventId: f.state.event.id,
		reason,
	});
	expect(f.state.eventDeleted).toBe(true);
	expect(f.state.sessionDeleted).toBe(true);
	expect(f.state.audits).toHaveLength(0);
	expect(f.state.writes).toEqual([
		"delete:attendance_sessions",
		"delete:events",
		"event_deletion_audits",
	]);
	expect(f.state.tombstones).toMatchObject([
		{
			eventId: f.state.event.id,
			actorUserId: f.state.identity.userId,
			action: "EVENT_DRAFT_DELETED",
			reason,
			eventSnapshot: { title: f.state.event.title, status: "DRAFT" },
		},
	]);
	await expect(
		deleteEventDraft(f.db, f.state.identity, {
			eventId: f.state.event.id,
			reason,
		}),
	).rejects.toMatchObject({ code: "NOT_FOUND" });
	expect(f.state.tombstones).toHaveLength(1);
});

test("deletion rejects every operational reference, used session, and PUBLISHED/CLOSED lifecycle", async () => {
	for (const condition of [
		"participants",
		"attendance",
		"qr",
		"event-audit",
		"attendance-audit",
		"activated",
		"session-active",
		"published",
		"closed",
	]) {
		const f = unusedDraft();
		if (condition === "participants")
			f.state.participants = fixture().state.participants;
		if (condition === "attendance")
			f.state.records.push({
				id: randomUUID(),
				source: "MANUAL",
				attendanceAt: new Date(),
				timingClass: "LATE",
				scanLat: 0,
			});
		if (condition === "qr") f.state.qrReferences.push({});
		if (condition === "event-audit")
			f.state.audits = fixture().state.audits.concat({
				actorUserId: f.state.identity.userId,
				action: "existing",
				reason,
				beforeState: {} as EventEditAuditState,
				afterState: {} as EventEditAuditState,
			});
		if (condition === "attendance-audit") f.state.attendanceAudits.push({});
		if (condition === "activated")
			Object.assign(f.state.session, { activatedAt: new Date() });
		if (condition === "session-active") f.state.session.status = "ACTIVE";
		if (condition === "published") f.state.event.status = "PUBLISHED";
		if (condition === "closed") {
			f.state.event.status = "CLOSED";
			f.state.session.status = "CLOSED";
		}
		await expect(
			deleteEventDraft(f.db, f.state.identity, {
				eventId: f.state.event.id,
				reason,
			}),
		).rejects.toMatchObject({ code: "CONFLICT" });
		expect(f.state.eventDeleted).toBe(false);
		expect(f.state.sessionDeleted).toBe(false);
		expect(f.state.tombstones).toHaveLength(0);
		expect(f.state.writes).toHaveLength(0);
	}
});

test("audit failures and unexpected FK conflicts roll back both deleted rows", async () => {
	for (const failure of ["audit", "fk", "missing-row"]) {
		const draft = unusedDraft();
		draft.state.auditFailure = failure === "audit";
		draft.state.deleteFailure = failure === "fk";
		draft.state.emptyDelete = failure === "missing-row";
		await expect(
			deleteEventDraft(draft.db, draft.state.identity, {
				eventId: draft.state.event.id,
				reason,
			}),
		).rejects.toThrow();
		expect(draft.state.eventDeleted).toBe(false);
		expect(draft.state.sessionDeleted).toBe(false);
		expect(draft.state.tombstones).toHaveLength(0);
	}
});

test("draft deletion rejects HCO/KADEP/SR and reload revoked/inactive SUPERADMIN under locks", async () => {
	{
		const invoke = (f: ReturnType<typeof fixture>, identity: ActiveIdentity) =>
			deleteEventDraft(f.db, identity, { eventId: f.state.event.id, reason });
		for (const identity of [
			sr(),
			sr("KADEP"),
			sr("ANGGOTA", "RND"),
			{ ...fixture().state.identity, isActive: false },
		]) {
			const f = fixture();
			await expect(invoke(f, identity)).rejects.toMatchObject({
				code: "FORBIDDEN",
			});
			expect(f.state.locks).toHaveLength(0);
		}
		for (const revoked of [false, true]) {
			const f = unusedDraft();
			const cached = { ...f.state.identity };
			f.state.onEventLock = () => {
				f.state.identity = revoked
					? sr()
					: { ...f.state.identity, isActive: false };
			};
			await expect(invoke(f, cached)).rejects.toMatchObject({
				code: "FORBIDDEN",
			});
			expect(f.state.writes).toHaveLength(0);
		}
	}
});

test("new protected API operations reject anonymous/forged requests and accept eligible SUPERADMIN", async () => {
	const f = unusedDraft();
	const caller = (session: boolean) =>
		appRouter.createCaller({
			db: f.db,
			session: session
				? ({ user: { id: f.state.identity.userId } } as never)
				: null,
		});
	await expect(
		caller(false).attendance.deleteDraft({ eventId: f.state.event.id, reason }),
	).rejects.toMatchObject({ code: "UNAUTHORIZED" });
	f.state.identity = sr();
	await expect(
		caller(true).attendance.deleteDraft({ eventId: f.state.event.id, reason }),
	).rejects.toMatchObject({ code: "FORBIDDEN" });
	f.state.identity = { ...sr("ANGGOTA", "RND"), isSuperadmin: true };
	await caller(true).attendance.deleteDraft({
		eventId: f.state.event.id,
		reason,
	});
	expect(f.state.tombstones).toHaveLength(1);
});

test("Part 2 migration retains Part 1 FK/guards and uses one deletion-safe append-only tombstone table", () => {
	expect(events.visibility.default).toBe("VISIBLE");
	const table = getTableConfig(eventDeletionAudits);
	expect(
		table.foreignKeys.map((key) => getTableName(key.reference().foreignTable)),
	).toEqual(["user"]);
	expect(eventDeletionAudits.eventId.isUnique).toBe(true);
	const sql = readFileSync(
		new URL(
			"../../../../../db/src/migrations/20261015083956_event_visibility_deletion/migration.sql",
			import.meta.url,
		),
		"utf8",
	);
	expect(sql).toContain("DEFAULT 'VISIBLE' NOT NULL");
	expect(sql).toContain("BEFORE UPDATE OR DELETE");
	expect(sql).toContain("BEFORE TRUNCATE");
	expect(sql).toContain("public.guard_event_audit_mutation()");
	expect(sql).not.toMatch(
		/DROP (?:TRIGGER|FUNCTION|TABLE)|ON DELETE CASCADE|DROP CONSTRAINT "event_audit_logs_event_id/,
	);
});
