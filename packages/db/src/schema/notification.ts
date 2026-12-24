import {
	index,
	pgTable,
	primaryKey,
	text,
	timestamp,
	uuid,
} from "drizzle-orm/pg-core";
import { session, user } from "./auth";

/** Satu perangkat yang mau menerima notifikasi. */
export const pushSubscriptions = pgTable(
	"push_subscriptions",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		// Keluar akun menghapus sesinya, jadi perangkat itu ikut berhenti menerima.
		sessionId: text("session_id")
			.notNull()
			.references(() => session.id, { onDelete: "cascade" }),
		endpoint: text("endpoint").notNull().unique(),
		p256dh: text("p256dh").notNull(),
		auth: text("auth").notNull(),
		/** Topik yang dimatikan di perangkat ini. */
		muted: text("muted").array().notNull().default([]),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(t) => [
		index("push_subscriptions_user_idx").on(t.userId),
		index("push_subscriptions_session_idx").on(t.sessionId),
	],
).enableRLS();

/** Penanda "sudah dikabari", supaya satu kabar tidak terkirim dua kali. */
export const pushDeliveries = pgTable(
	"push_deliveries",
	{
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		key: text("key").notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		primaryKey({ columns: [t.userId, t.key] }),
		index("push_deliveries_created_idx").on(t.createdAt),
	],
).enableRLS();
