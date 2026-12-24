import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import { broadcasts } from "@resora/db/schema/broadcast";
import {
	and,
	count,
	desc,
	eq,
	gt,
	isNotNull,
	isNull,
	lte,
	or,
} from "drizzle-orm";
import type { z } from "zod";
import { databaseNow } from "../../utils/database";
import { fail } from "../../utils/errors";
import {
	canManageAnnouncement,
	canManageBroadcast,
	canReadBroadcast,
	getLiveOperationalIdentity,
	getUserRoles,
	hasSuperadminPrivilege,
} from "../identity/identity.public";
import type {
	BroadcastChannel,
	createBroadcastSchema,
	listBroadcastsSchema,
	updateBroadcastSchema,
} from "./broadcast.contracts";

type BroadcastRow = typeof broadcasts.$inferSelect;

const DAY = 24 * 60 * 60 * 1000;
const MAX_DAYS = 7;
const CHANNELS: Record<
	BroadcastChannel,
	Record<"read" | "write", (identity: ActiveIdentity) => boolean>
> = {
	INBOX: { read: canReadBroadcast, write: canManageBroadcast },
	SISTEM: { read: () => true, write: canManageAnnouncement },
};

export function isBroadcastActive(
	row: Pick<BroadcastRow, "publishedAt" | "expiresAt" | "archivedAt">,
	now: Date,
) {
	return !row.archivedAt && row.publishedAt <= now && row.expiresAt > now;
}

function canOwn(identity: ActiveIdentity, row: BroadcastRow) {
	return (
		CHANNELS[row.channel as BroadcastChannel].write(identity) &&
		(identity.userId === row.createdByUserId ||
			hasSuperadminPrivilege(identity))
	);
}

function expiryAfter(publishedAt: Date, days: number) {
	return new Date(publishedAt.getTime() + days * DAY);
}

async function requireLive(
	tx: DatabaseTransaction,
	identity: ActiveIdentity,
	channel: BroadcastChannel,
	access: "read" | "write",
) {
	const live = await getLiveOperationalIdentity(tx, identity.userId);
	if (!live || !CHANNELS[channel][access](live))
		fail("FORBIDDEN", "BROADCAST_ACCESS_DENIED");
	return live;
}

/** "KADEP HCO", supaya penerima tahu kabar datang dari siapa. */
function senderRole(
	sender:
		| {
				actor: string;
				isSuperadmin: boolean;
				departmentCode: string | null;
				positionCode: string | null;
		  }
		| undefined,
) {
	if (!sender) return "Sistem";
	if (sender.isSuperadmin || sender.actor === "SYSTEM_ADMIN")
		return "Superadmin";
	return [sender.positionCode, sender.departmentCode].filter(Boolean).join(" ");
}

export function listBroadcasts(
	db: Database,
	identity: ActiveIdentity,
	{ jenis, view, limit, offset }: z.infer<typeof listBroadcastsSchema>,
) {
	return db.transaction(
		async (tx) => {
			const live = await requireLive(tx, identity, jenis, "read");
			const now = await databaseNow(tx);
			const filter = and(
				eq(broadcasts.channel, jenis),
				view === "ACTIVE"
					? and(
							isNull(broadcasts.archivedAt),
							lte(broadcasts.publishedAt, now),
							gt(broadcasts.expiresAt, now),
						)
					: or(
							isNotNull(broadcasts.archivedAt),
							lte(broadcasts.expiresAt, now),
						),
			);
			const rows = await tx
				.select()
				.from(broadcasts)
				.where(filter)
				.orderBy(desc(broadcasts.publishedAt), desc(broadcasts.id))
				.limit(limit)
				.offset(offset);
			const [total] = await tx
				.select({ count: count() })
				.from(broadcasts)
				.where(filter);
			const senders = await getUserRoles(
				tx,
				rows.flatMap((row) => row.createdByUserId ?? []),
			);
			return {
				items: rows.map((row) => {
					const sender = senders.get(row.createdByUserId ?? "");
					const editable = isBroadcastActive(row, now) && canOwn(live, row);
					return {
						id: row.id,
						jenis: row.channel as BroadcastChannel,
						title: row.title,
						content: row.content,
						linkUrl: row.linkUrl,
						// Kabar yang diterbitkan RESORA sendiri tidak punya akun pengirim.
						creatorName: sender?.name ?? "RESORA",
						creatorRole: senderRole(sender),
						createdByUserId: row.createdByUserId,
						publishedAt: row.publishedAt.toISOString(),
						expiresAt: row.expiresAt.toISOString(),
						archivedAt: row.archivedAt?.toISOString() ?? null,
						status: view,
						canEdit: editable,
						canArchive: editable,
					};
				}),
				total: total?.count ?? 0,
			};
		},
		{ isolationLevel: "repeatable read" },
	);
}

export function createBroadcast(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof createBroadcastSchema>,
) {
	return db.transaction(async (tx) => {
		const live = await requireLive(tx, identity, input.jenis, "write");
		const now = await databaseNow(tx);
		const [row] = await tx
			.insert(broadcasts)
			.values({
				channel: input.jenis,
				title: input.title,
				content: input.content,
				linkUrl: input.linkUrl,
				createdByUserId: live.userId,
				publishedAt: now,
				expiresAt: expiryAfter(now, input.hari),
				createdAt: now,
				updatedAt: now,
			})
			.returning({ id: broadcasts.id });
		if (!row) throw Error("Missing broadcast");
		return row;
	});
}

/** Kabar yang sudah berakhir tidak bisa diubah lagi. */
function changeBroadcast(
	db: Database,
	identity: ActiveIdentity,
	id: string,
	change: (row: BroadcastRow, now: Date) => Partial<BroadcastRow>,
) {
	return db.transaction(async (tx) => {
		const [row] = await tx
			.select()
			.from(broadcasts)
			.where(eq(broadcasts.id, id))
			.for("update");
		const now = await databaseNow(tx);
		if (!row || !isBroadcastActive(row, now))
			fail("NOT_FOUND", "BROADCAST_NOT_FOUND");
		const live = await requireLive(
			tx,
			identity,
			row.channel as BroadcastChannel,
			"write",
		);
		if (!canOwn(live, row)) fail("FORBIDDEN", "BROADCAST_ACCESS_DENIED");
		await tx
			.update(broadcasts)
			.set({
				...change(row, now),
				updatedByUserId: live.userId,
				updatedAt: now,
			})
			.where(eq(broadcasts.id, id));
		return { id };
	});
}

export function updateBroadcast(
	db: Database,
	identity: ActiveIdentity,
	{ id, hari, ...fields }: z.infer<typeof updateBroadcastSchema>,
) {
	return changeBroadcast(db, identity, id, (row) => ({
		...fields,
		expiresAt: expiryAfter(row.publishedAt, hari),
	}));
}

export function archiveBroadcast(
	db: Database,
	identity: ActiveIdentity,
	id: string,
) {
	return changeBroadcast(db, identity, id, (_row, now) => ({
		archivedAt: now,
	}));
}

/**
 * Publishes an announcement from RESORA itself, inside the caller's
 * transaction so it is sent exactly once. Never expose this to transport.
 */
export async function createSystemBroadcast(
	tx: DatabaseTransaction,
	input: {
		title: string;
		content: string;
		linkUrl: string | null;
		expiresAt: Date;
		now: Date;
	},
) {
	const latest = expiryAfter(input.now, MAX_DAYS);
	const [row] = await tx
		.insert(broadcasts)
		.values({
			title: input.title,
			content: input.content,
			linkUrl: input.linkUrl,
			createdByUserId: null,
			publishedAt: input.now,
			expiresAt: input.expiresAt < latest ? input.expiresAt : latest,
			createdAt: input.now,
			updatedAt: input.now,
		})
		.returning({ id: broadcasts.id });
	if (!row) throw Error("Missing broadcast");
	return row.id;
}
