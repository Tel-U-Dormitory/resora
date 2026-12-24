import { defineRelationsPart, sql } from "drizzle-orm";
import {
	boolean,
	check,
	doublePrecision,
	foreignKey,
	index,
	integer,
	jsonb,
	pgTable,
	primaryKey,
	text,
	timestamp,
	unique,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { srProfiles, userProfiles } from "./identity";

export type CommitteeEvaluationScope =
	| "ALL_COMMITTEE"
	| "OWN_DIVISION"
	| "PEER_DIVISION"
	| "NONE";

/** Pedoman §10.3.6: category of the committee's main event. */
export type CommitteeEventCategory = "ANNUAL" | "MONTHLY" | "WEEKLY";

export const committeePositionCodes = [
	"PIC",
	"KADIV",
	"WAKADIV",
	"SEKRE",
	"BENDAHARA",
	"ANGGOTA",
] as const;

export const DEFAULT_COMMITTEE_POSITION_CATALOG: ReadonlyArray<{
	code: (typeof committeePositionCodes)[number];
	label: string;
	evaluationScope: CommitteeEvaluationScope;
	sortOrder: number;
}> = [
	{
		code: "PIC",
		label: "PIC / Ketua Pelaksana",
		evaluationScope: "ALL_COMMITTEE",
		sortOrder: 10,
	},
	{
		code: "KADIV",
		label: "Kepala Divisi",
		evaluationScope: "OWN_DIVISION",
		sortOrder: 20,
	},
	{
		code: "WAKADIV",
		label: "Wakil Kepala Divisi",
		evaluationScope: "OWN_DIVISION",
		sortOrder: 25,
	},
	{
		code: "SEKRE",
		label: "Sekretaris",
		evaluationScope: "PEER_DIVISION",
		sortOrder: 30,
	},
	{
		code: "BENDAHARA",
		label: "Bendahara",
		evaluationScope: "PEER_DIVISION",
		sortOrder: 40,
	},
	{
		code: "ANGGOTA",
		label: "Anggota",
		evaluationScope: "PEER_DIVISION",
		sortOrder: 50,
	},
];

export const committeePositionCatalog = pgTable(
	"committee_position_catalog",
	{
		code: text("code").primaryKey(),
		label: text("label").notNull(),
		evaluationScope: text("evaluation_scope")
			.$type<CommitteeEvaluationScope>()
			.notNull()
			.default("PEER_DIVISION"),
		sortOrder: integer("sort_order").notNull().default(100),
		isSystemDefault: boolean("is_system_default").notNull().default(false),
		isActive: boolean("is_active").notNull().default(true),
		createdByUserId: text("created_by_user_id").references(() => user.id),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(t) => [
		check(
			"committee_position_catalog_code_valid",
			sql`${t.code} ~ '^[A-Z0-9_]{2,32}$'`,
		),
		check(
			"committee_position_catalog_label_nonblank",
			sql`length(btrim(${t.label})) > 0`,
		),
		check(
			"committee_position_catalog_scope_valid",
			sql`${t.evaluationScope} IN ('ALL_COMMITTEE', 'OWN_DIVISION', 'PEER_DIVISION', 'NONE')`,
		),
		index("committee_position_catalog_active_sort_idx").on(
			t.isActive,
			t.sortOrder,
		),
	],
).enableRLS();

export const committees = pgTable(
	"committees",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		name: text("name").notNull(),
		description: text("description").notNull().default(""),
		/** Planned category; the main event's own category wins once it has one. */
		eventCategory: text("event_category").$type<CommitteeEventCategory>(),
		/** Pedoman §8: null follows the category default, a number is HCO's override. */
		picBonus: doublePrecision("pic_bonus"),
		createdByUserId: text("created_by_user_id")
			.notNull()
			.references(() => user.id),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(t) => [
		check("committees_name_nonblank", sql`length(btrim(${t.name})) > 0`),
		check(
			"committees_event_category_valid",
			sql`${t.eventCategory} IN ('ANNUAL', 'MONTHLY', 'WEEKLY')`,
		),
		check("committees_pic_bonus_valid", sql`${t.picBonus} BETWEEN 0 AND 100`),
		index("committees_created_by_idx").on(t.createdByUserId),
	],
).enableRLS();

export const committeeDivisions = pgTable(
	"committee_divisions",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		committeeId: uuid("committee_id")
			.notNull()
			.references(() => committees.id),
		name: text("name").notNull(),
		/** Pedoman §8: null follows the category default, a number is HCO's override. */
		kadivBonus: doublePrecision("kadiv_bonus"),
	},
	(t) => [
		check(
			"committee_divisions_name_nonblank",
			sql`length(btrim(${t.name})) > 0`,
		),
		check(
			"committee_divisions_kadiv_bonus_valid",
			sql`${t.kadivBonus} BETWEEN 0 AND 100`,
		),
		uniqueIndex("committee_divisions_committee_name_idx").on(
			t.committeeId,
			sql`lower(btrim(${t.name}))`,
		),
		// PostgreSQL requires an exact unique target for the membership's composite FK.
		unique("committee_divisions_committee_id_id_key").on(t.committeeId, t.id),
	],
).enableRLS();

export const committeeMembers = pgTable(
	"committee_members",
	{
		committeeId: uuid("committee_id")
			.notNull()
			.references(() => committees.id),
		userId: text("user_id")
			.notNull()
			.references(() => userProfiles.userId),
		divisionId: uuid("division_id").notNull(),
		positionCode: text("position_code")
			.notNull()
			.references(() => committeePositionCatalog.code),
	},
	(t) => [
		primaryKey({ columns: [t.committeeId, t.userId] }),
		foreignKey({
			name: "committee_members_committee_division_fkey",
			columns: [t.committeeId, t.divisionId],
			foreignColumns: [committeeDivisions.committeeId, committeeDivisions.id],
		}),
		check(
			"committee_members_position_code",
			sql`length(btrim(${t.positionCode})) > 0`,
		),
		index("committee_members_user_idx").on(t.userId),
		index("committee_members_division_idx").on(t.committeeId, t.divisionId),
	],
).enableRLS();

export type CommitteeBonusAuditState = {
	eventCategory?: CommitteeEventCategory | null;
	mainEventId?: string | null;
	picBonus?: number | null;
	/** Only the divisions that changed; the name is kept as evidence. */
	divisions?: { id: string; name: string; kadivBonus: number | null }[];
};

// Append-only (guard trigger in the migration). No committee FK on
// purpose: the evidence must survive deleting an empty committee.
export const committeeBonusAudits = pgTable(
	"committee_bonus_audits",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		committeeId: uuid("committee_id").notNull(),
		actorUserId: text("actor_user_id")
			.notNull()
			.references(() => user.id),
		beforeState: jsonb("before_state")
			.$type<CommitteeBonusAuditState>()
			.notNull(),
		afterState: jsonb("after_state")
			.$type<CommitteeBonusAuditState>()
			.notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		check(
			"committee_bonus_audits_state_object_valid",
			sql`jsonb_typeof(${t.beforeState}) = 'object' AND jsonb_typeof(${t.afterState}) = 'object'`,
		),
		index("committee_bonus_audits_committee_time_idx").on(
			t.committeeId,
			t.createdAt,
		),
	],
).enableRLS();

export const committeeRelations = defineRelationsPart(
	{
		committees,
		committeeDivisions,
		committeeMembers,
		committeePositionCatalog,
		user,
		userProfiles,
		srProfiles,
	},
	(r) => ({
		committees: {
			creator: r.one.user({
				from: r.committees.createdByUserId,
				to: r.user.id,
				optional: false,
			}),
			divisions: r.many.committeeDivisions({
				from: r.committees.id,
				to: r.committeeDivisions.committeeId,
			}),
			members: r.many.committeeMembers({
				from: r.committees.id,
				to: r.committeeMembers.committeeId,
			}),
		},
		committeeDivisions: {
			committee: r.one.committees({
				from: r.committeeDivisions.committeeId,
				to: r.committees.id,
				optional: false,
			}),
			members: r.many.committeeMembers({
				from: r.committeeDivisions.id,
				to: r.committeeMembers.divisionId,
			}),
		},
		committeePositionCatalog: {
			members: r.many.committeeMembers({
				from: r.committeePositionCatalog.code,
				to: r.committeeMembers.positionCode,
			}),
		},
		committeeMembers: {
			committee: r.one.committees({
				from: r.committeeMembers.committeeId,
				to: r.committees.id,
				optional: false,
			}),
			division: r.one.committeeDivisions({
				from: r.committeeMembers.divisionId,
				to: r.committeeDivisions.id,
				optional: false,
			}),
			position: r.one.committeePositionCatalog({
				from: r.committeeMembers.positionCode,
				to: r.committeePositionCatalog.code,
				optional: false,
			}),
			profile: r.one.userProfiles({
				from: r.committeeMembers.userId,
				to: r.userProfiles.userId,
				optional: false,
			}),
			sr: r.one.srProfiles({
				from: r.committeeMembers.userId,
				to: r.srProfiles.userId,
				optional: true,
			}),
		},
	}),
);
