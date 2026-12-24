import type { Database } from "@resora/db";
import {
	pushDeliveries,
	pushSubscriptions,
} from "@resora/db/schema/notification";
import {
	and,
	arrayContains,
	eq,
	inArray,
	lt,
	lte,
	not,
	sql,
} from "drizzle-orm";
import type { z } from "zod";
import type {
	NotificationMessage,
	NotificationTopic,
	subscribeSchema,
} from "./notification.contracts";
import type { PushSender } from "./push-sender";

/** Lebih lama dari sorotan mana pun, supaya kabar lama tidak terkirim ulang. */
const KEEP_DAYS = 120;

export const highlightKey = (id: string) => `sorotan:${id}`;

/** Perangkat yang berpindah tangan ikut pemilik barunya. */
export async function subscribe(
	db: Database,
	owner: { userId: string; sessionId: string },
	input: z.infer<typeof subscribeSchema>,
) {
	const values = { ...owner, ...input };
	await db
		.insert(pushSubscriptions)
		.values(values)
		.onConflictDoUpdate({
			target: pushSubscriptions.endpoint,
			set: {
				...values,
				updatedAt: new Date(),
				createdAt: sql`CASE WHEN ${pushSubscriptions.userId} = ${owner.userId} THEN ${pushSubscriptions.createdAt} ELSE now() END`,
			},
		});
	return { ok: true };
}

const ownDevice = (userId: string, endpoint: string) =>
	and(
		eq(pushSubscriptions.userId, userId),
		eq(pushSubscriptions.endpoint, endpoint),
	);

export async function unsubscribe(
	db: Database,
	userId: string,
	endpoint: string,
) {
	await db.delete(pushSubscriptions).where(ownDevice(userId, endpoint));
	return { ok: true };
}

/** Mengembalikan kunci yang baru ditandai; yang sudah pernah tidak ikut. */
export async function claimDeliveries(
	db: Database,
	userId: string,
	keys: readonly string[],
) {
	if (!keys.length) return [];
	const rows = await db
		.insert(pushDeliveries)
		.values([...new Set(keys)].map((key) => ({ userId, key })))
		.onConflictDoNothing()
		.returning({ key: pushDeliveries.key });
	return rows.map((row) => row.key);
}

export async function releaseDelivery(
	db: Database,
	userId: string,
	key: string,
) {
	await db
		.delete(pushDeliveries)
		.where(and(eq(pushDeliveries.userId, userId), eq(pushDeliveries.key, key)));
}

/** Orang yang punya perangkat untuk topik ini. `since`: hanya yang sudah berlangganan saat itu. */
export async function listSubscribers(
	db: Database,
	topic: NotificationTopic,
	{ since, except }: { since?: Date; except?: string } = {},
) {
	const rows = await db
		.selectDistinct({ userId: pushSubscriptions.userId })
		.from(pushSubscriptions)
		.where(
			and(
				not(arrayContains(pushSubscriptions.muted, [topic])),
				since ? lte(pushSubscriptions.createdAt, since) : undefined,
				except
					? sql`NOT EXISTS (SELECT 1 FROM ${pushDeliveries} WHERE ${pushDeliveries.userId} = ${pushSubscriptions.userId} AND ${pushDeliveries.key} = ${except})`
					: undefined,
			),
		);
	return rows.map((row) => row.userId);
}

async function sendTo(
	db: Database,
	send: PushSender,
	devices: (typeof pushSubscriptions.$inferSelect)[],
	message: NotificationMessage,
) {
	const results = await Promise.all(
		devices.map(async (device) => ({
			id: device.id,
			result: await send(device, message),
		})),
	);
	const gone = results.filter((row) => row.result === "GONE");
	if (gone.length)
		await db.delete(pushSubscriptions).where(
			inArray(
				pushSubscriptions.id,
				gone.map((row) => row.id),
			),
		);
	return results.map((row) => row.result);
}

/**
 * Mengirim satu pesan ke semua perangkat seseorang, paling banyak sekali.
 * Bila semuanya terkendala sementara, tandanya dilepas supaya dicoba lagi.
 */
export async function deliver(
	db: Database,
	send: PushSender,
	userId: string,
	message: NotificationMessage,
) {
	const devices = await db
		.select()
		.from(pushSubscriptions)
		.where(
			and(
				eq(pushSubscriptions.userId, userId),
				not(arrayContains(pushSubscriptions.muted, [message.topic])),
			),
		);
	if (!devices.length) return false;
	const [claimed] = await claimDeliveries(db, userId, [message.key]);
	if (!claimed) return false;
	const results = await sendTo(db, send, devices, message);
	if (results.includes("SENT")) return true;
	if (results.includes("RETRY")) await releaseDelivery(db, userId, message.key);
	return false;
}

/** Tombol "Coba notifikasi": hanya ke perangkat yang menekannya. */
export async function sendTest(
	db: Database,
	send: PushSender,
	userId: string,
	endpoint: string,
) {
	const devices = await db
		.select()
		.from(pushSubscriptions)
		.where(ownDevice(userId, endpoint));
	const [result] = await sendTo(db, send, devices, {
		key: "coba",
		topic: "KABAR",
		title: "Halo dari Galih!",
		body: "Notifikasinya sudah nyala. Kabar penting, tugas, dan sorotan bakal mampir ke sini.",
		href: "/saya",
		galih: "tawa",
	});
	return { sent: result === "SENT" };
}

export async function forgetOldDeliveries(db: Database, now: Date) {
	await db
		.delete(pushDeliveries)
		.where(
			lt(
				pushDeliveries.createdAt,
				new Date(now.getTime() - KEEP_DAYS * 86_400_000),
			),
		);
}
