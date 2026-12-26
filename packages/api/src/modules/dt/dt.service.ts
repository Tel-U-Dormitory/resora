import type { AuthConfig } from "@resora/auth";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	type DtAuditAction,
	dtAssignmentHistories,
	dtAudits,
	dtMemberships,
} from "@resora/db/schema/dt";
import { and, desc, eq, inArray, isNull, ne } from "drizzle-orm";
import type { z } from "zod";
import { databaseNow } from "../../utils/database";
import { daysBetween, jakartaDate } from "../../utils/date";
import { fail } from "../../utils/errors";
import {
	authorizedTransaction,
	canChangeDtMember,
	canViewDtLeaderboard,
	type DtMemberAction,
	type DtMemberScope,
	deactivateDtAccount,
	findActiveBuildingByCode,
	getDtAccounts,
	getUserDisplayNames,
	issueTemporaryPassword,
	readBuildingDirectory,
	readDtMemberScope,
	requireAuthConfig,
	saveDtAccount,
} from "../identity/identity.public";
import {
	type assignMemberSchema,
	type DtState,
	dtState,
	type extendMemberSchema,
	type memberReasonSchema,
	type saveCandidateSchema,
} from "./dt.contracts";

type Membership = typeof dtMemberships.$inferSelect;
type Audit = typeof dtAudits.$inferSelect;
type Buildings = Awaited<ReturnType<typeof readBuildingDirectory>>;

// ---------- Hak ----------

/** Gedung yang boleh diurus; `null` berarti semua gedung. */
type Access = { scope: DtMemberScope; buildingId: string | null };

function dtTransaction<T>(
	db: Database,
	identity: ActiveIdentity,
	run: (
		tx: DatabaseTransaction,
		live: ActiveIdentity,
		access: Access,
	) => Promise<T>,
	{ write = false } = {},
) {
	return authorizedTransaction(
		db,
		identity.userId,
		() => true,
		async (tx, live) => {
			const scope = await readDtMemberScope(tx, live, write);
			if (!scope) fail("FORBIDDEN", "LAPORAN_BUKAN_HAK");
			if (scope === "ALL") return run(tx, live, { scope, buildingId: null });
			if (live.actor !== "SR") fail("FORBIDDEN", "LAPORAN_BUKAN_HAK");
			return run(tx, live, { scope, buildingId: live.buildingId });
		},
		{ write },
	);
}

function requireAction(
	access: Access,
	action: DtMemberAction,
	buildingId: string | null,
) {
	if (
		!canChangeDtMember(access.scope, action) ||
		(access.buildingId !== null && access.buildingId !== buildingId)
	)
		fail("FORBIDDEN", "LAPORAN_BUKAN_HAK");
}

// ---------- Membaca ----------

function historyLabel(audit: Audit, buildings: Buildings) {
	const labels: Record<DtAuditAction, string> = {
		CANDIDATE_REGISTERED: "Didaftarkan sebagai calon",
		CANDIDATE_UPDATED: "Data calon diubah",
		MEMBERSHIP_ACTIVATED: "Diaktifkan",
		MEMBERSHIP_REJECTED: "Ditolak",
		PERIOD_EXTENDED: "Masa diperpanjang",
		MEMBERSHIP_ENDED: "Keanggotaan diakhiri",
		MEMBERSHIP_ARCHIVED: "Diarsipkan",
		ASSIGNMENT_UPDATED: "Program kerja diubah",
		PASSWORD_RESET: "Kata sandi direset",
	};
	const building = audit.afterState?.buildingId;
	if (
		audit.action === "ASSIGNMENT_UPDATED" &&
		building !== audit.beforeState?.buildingId
	)
		return `Dipindah ke ${buildings.get(String(building))?.name ?? "gedung lain"}`;
	return labels[audit.action];
}

/** Kejadian yang alasannya diketik pengelola; sisanya alasan bawaan sistem. */
const WITH_REASON: ReadonlySet<DtAuditAction> = new Set([
	"MEMBERSHIP_REJECTED",
	"PERIOD_EXTENDED",
	"MEMBERSHIP_ENDED",
	"MEMBERSHIP_ARCHIVED",
	"ASSIGNMENT_UPDATED",
]);

async function presentMembers(
	tx: DatabaseTransaction,
	rows: readonly Membership[],
) {
	if (!rows.length) return [];
	const [accounts, buildings, audits] = await Promise.all([
		getDtAccounts(
			tx,
			rows.map((row) => row.userId),
		),
		readBuildingDirectory(tx),
		tx
			.select()
			.from(dtAudits)
			.where(
				inArray(
					dtAudits.membershipId,
					rows.map((row) => row.id),
				),
			)
			.orderBy(desc(dtAudits.createdAt)),
	]);
	const names = await getUserDisplayNames(
		tx,
		audits.map((audit) => audit.actorUserId),
	);
	const history = Map.groupBy(audits, (audit) => audit.membershipId);
	const today = jakartaDate();
	return rows.map((row) => {
		const account = accounts.get(row.userId);
		const building = buildings.get(row.buildingId ?? "");
		// Calon lama bisa belum punya tanggal.
		const registeredOn = jakartaDate(row.createdAt);
		const akhir = row.endsOn ?? registeredOn;
		return {
			id: row.id,
			userId: row.userId,
			nama: account?.name ?? "",
			nim: account?.nim ?? "",
			email: account?.email ?? "",
			gedung: building?.code ?? "",
			gedungNama: building?.name ?? "",
			program: row.workProgram ?? "",
			periode: row.periodName,
			mulai: row.startsOn ?? registeredOn,
			akhir,
			catatan: row.registrationNotes,
			keadaan: dtState(row, today),
			arsip: row.status === "ARCHIVED",
			sisaHari: daysBetween(today, akhir),
			riwayat: (history.get(row.id) ?? []).map((audit) => ({
				apa: historyLabel(audit, buildings),
				oleh: names.get(audit.actorUserId) ?? null,
				waktu: audit.createdAt.toISOString(),
				catatan: WITH_REASON.has(audit.action) ? audit.reason : null,
			})),
		};
	});
}

export function listMembers(db: Database, identity: ActiveIdentity) {
	return dtTransaction(db, identity, async (tx, _live, { buildingId }) => {
		const members = await presentMembers(
			tx,
			await tx
				.select()
				.from(dtMemberships)
				.where(
					buildingId ? eq(dtMemberships.buildingId, buildingId) : undefined,
				),
		);
		return members.sort((a, b) => a.nama.localeCompare(b.nama, "id"));
	});
}

/** Semua gedung, untuk siapa pun yang boleh melihat leaderboard. */
export function listLeaderboardMembers(db: Database, identity: ActiveIdentity) {
	return authorizedTransaction(
		db,
		identity.userId,
		canViewDtLeaderboard,
		async (tx) => presentMembers(tx, await tx.select().from(dtMemberships)),
	);
}

/** Keanggotaan terakhir milik sendiri. */
export function ownMembership(db: Database, identity: ActiveIdentity) {
	return authorizedTransaction(
		db,
		identity.userId,
		() => true,
		async (tx, live) => {
			const rows = await tx
				.select()
				.from(dtMemberships)
				.where(eq(dtMemberships.userId, live.userId))
				.orderBy(desc(dtMemberships.createdAt))
				.limit(1);
			const [member] = await presentMembers(tx, rows);
			if (!member) return null;
			const { catatan: _catatan, email: _email, riwayat, ...own } = member;
			// Alasan dan catatan pengelola tidak ikut dibuka.
			return {
				...own,
				riwayat: riwayat.map(({ apa, waktu }) => ({ apa, waktu })),
			};
		},
	);
}

/** Gedung keanggotaan terakhir tiap akun, untuk daftar akun superadmin. */
export async function readMemberBuildings(
	db: Database | DatabaseTransaction,
	userIds: readonly string[],
) {
	const rows = userIds.length
		? await db
				.selectDistinctOn([dtMemberships.userId], {
					userId: dtMemberships.userId,
					buildingId: dtMemberships.buildingId,
				})
				.from(dtMemberships)
				.where(inArray(dtMemberships.userId, [...userIds]))
				.orderBy(dtMemberships.userId, desc(dtMemberships.createdAt))
		: [];
	return new Map(rows.map((row) => [row.userId, row.buildingId]));
}

// ---------- Menulis ----------

const snapshot = (row: Membership) => ({
	status: row.status,
	endsOn: row.endsOn,
	buildingId: row.buildingId,
	workProgram: row.workProgram,
});

async function requireBuilding(tx: DatabaseTransaction, code: string) {
	const building = await findActiveBuildingByCode(tx, code);
	return building?.id ?? fail("BAD_REQUEST", "GEDUNG_TIDAK_ADA");
}

async function closeAssignment(
	tx: DatabaseTransaction,
	membershipId: string,
	now: Date,
) {
	await tx
		.update(dtAssignmentHistories)
		.set({ effectiveTo: now })
		.where(
			and(
				eq(dtAssignmentHistories.membershipId, membershipId),
				isNull(dtAssignmentHistories.effectiveTo),
			),
		);
}

async function openAssignment(
	tx: DatabaseTransaction,
	row: Membership,
	actorUserId: string,
	reason: string,
	now: Date,
) {
	await tx.insert(dtAssignmentHistories).values({
		membershipId: row.id,
		userId: row.userId,
		buildingId: row.buildingId,
		workProgram: row.workProgram,
		reason,
		assignedByUserId: actorUserId,
		effectiveFrom: now,
	});
}

/** Menyimpan perubahan satu keanggotaan beserta riwayatnya. */
function applier(
	tx: DatabaseTransaction,
	row: Membership,
	actorUserId: string,
	now: Date,
) {
	return async (
		action: DtAuditAction,
		set: Partial<Membership>,
		reason: string,
	) => {
		const [updated] = await tx
			.update(dtMemberships)
			.set(set)
			.where(eq(dtMemberships.id, row.id))
			.returning();
		if (!updated) throw Error("Membership update failed");
		await tx.insert(dtAudits).values({
			membershipId: row.id,
			targetUserId: updated.userId,
			actorUserId,
			action,
			reason,
			beforeState: snapshot(row),
			afterState: snapshot(updated),
			createdAt: now,
		});
		return updated;
	};
}

type MemberContext = {
	tx: DatabaseTransaction;
	actorUserId: string;
	access: Access;
	now: Date;
	row: Membership;
	state: DtState;
	apply: ReturnType<typeof applier>;
};

/** Mengunci satu keanggotaan yang masih dalam salah satu `states`. */
function changeMember<T>(
	db: Database,
	identity: ActiveIdentity,
	id: string,
	action: DtMemberAction,
	states: readonly DtState[],
	run: (context: MemberContext) => Promise<T>,
) {
	return dtTransaction(
		db,
		identity,
		async (tx, live, access) => {
			const [row] = await tx
				.select()
				.from(dtMemberships)
				.where(eq(dtMemberships.id, id))
				.for("update");
			if (!row) fail("NOT_FOUND", "LAPORAN_TIDAK_ADA");
			requireAction(access, action, row.buildingId);
			const state = dtState(row);
			if (row.status === "ARCHIVED" || !states.includes(state))
				fail("CONFLICT", "LAPORAN_BERUBAH");
			const now = await databaseNow(tx);
			return run({
				tx,
				actorUserId: live.userId,
				access,
				now,
				row,
				state,
				apply: applier(tx, row, live.userId, now),
			});
		},
		{ write: true },
	);
}

async function credential(
	tx: DatabaseTransaction,
	userId: string,
	password: string,
) {
	const account = (await getDtAccounts(tx, [userId])).get(userId);
	return { name: account?.name ?? "", nim: account?.nim ?? "", password };
}

export async function saveCandidate(
	db: Database,
	identity: ActiveIdentity,
	authConfig: AuthConfig | undefined,
	{ id, ...input }: z.infer<typeof saveCandidateSchema>,
) {
	const config = requireAuthConfig(authConfig);
	if (input.akhir < input.mulai) fail("BAD_REQUEST", "INVALID_PERIOD_DATES");
	const account = { name: input.nama, nim: input.nim, email: input.email };

	async function values(
		tx: DatabaseTransaction,
		access: Access,
		current?: Membership,
	) {
		const buildingId = await requireBuilding(tx, input.gedung);
		requireAction(access, "save", buildingId);
		const others = current
			? await tx
					.select({ id: dtMemberships.id })
					.from(dtMemberships)
					.where(
						and(
							eq(dtMemberships.userId, current.userId),
							ne(dtMemberships.id, current.id),
						),
					)
					.limit(1)
			: [];
		const userId = await saveDtAccount(
			tx,
			config,
			account,
			current && !others.length ? current.userId : null,
		);
		const open = await tx
			.select({ id: dtMemberships.id })
			.from(dtMemberships)
			.where(
				and(
					eq(dtMemberships.userId, userId),
					inArray(dtMemberships.status, ["CANDIDATE", "ACTIVE"]),
				),
			);
		if (open.some((row) => row.id !== id)) fail("CONFLICT", "DT_SUDAH_ADA");
		return {
			userId,
			buildingId,
			periodName: input.periode,
			startsOn: input.mulai,
			endsOn: input.akhir,
			workProgram: input.program || null,
			registrationNotes: input.catatan,
		};
	}

	if (id)
		return changeMember(
			db,
			identity,
			id,
			"save",
			["CALON"],
			async (context) => {
				await context.apply(
					"CANDIDATE_UPDATED",
					await values(context.tx, context.access, context.row),
					"Data calon diubah",
				);
				return { id };
			},
		);
	return dtTransaction(
		db,
		identity,
		async (tx, live, access) => {
			const [row] = await tx
				.insert(dtMemberships)
				.values({
					...(await values(tx, access)),
					registeredByUserId: live.userId,
				})
				.returning();
			if (!row) throw Error("Membership insert failed");
			await tx.insert(dtAudits).values({
				membershipId: row.id,
				targetUserId: row.userId,
				actorUserId: live.userId,
				action: "CANDIDATE_REGISTERED",
				reason: "Pendaftaran calon anggota DT",
				afterState: snapshot(row),
			});
			return { id: row.id };
		},
		{ write: true },
	);
}

export function activateMember(
	db: Database,
	identity: ActiveIdentity,
	authConfig: AuthConfig | undefined,
	id: string,
) {
	const config = requireAuthConfig(authConfig);
	return changeMember(
		db,
		identity,
		id,
		"activate",
		["CALON"],
		async ({ tx, row, now, actorUserId, apply }) => {
			if (!row.startsOn || !row.endsOn || row.endsOn < jakartaDate(now))
				fail("BAD_REQUEST", "DT_MASA_LEWAT");
			// Gedungnya bisa dinonaktifkan setelah calon didaftarkan.
			const gedung = row.buildingId
				? (await readBuildingDirectory(tx)).get(row.buildingId)?.code
				: undefined;
			if (!gedung || !(await findActiveBuildingByCode(tx, gedung)))
				fail("BAD_REQUEST", "DT_GEDUNG_NONAKTIF");
			const reason = "Aktivasi anggota DT";
			const member = await apply(
				"MEMBERSHIP_ACTIVATED",
				{
					status: "ACTIVE",
					reviewedByUserId: actorUserId,
					reviewedAt: now,
					decisionReason: reason,
				},
				reason,
			);
			await openAssignment(tx, member, actorUserId, reason, now);
			const password = await issueTemporaryPassword(tx, config, row.userId, {
				activate: true,
			});
			return { id, kredensial: await credential(tx, row.userId, password) };
		},
	);
}

export function rejectCandidate(
	db: Database,
	identity: ActiveIdentity,
	{ id, alasan }: z.infer<typeof memberReasonSchema>,
) {
	return changeMember(
		db,
		identity,
		id,
		"reject",
		["CALON"],
		async ({ now, actorUserId, apply }) => {
			await apply(
				"MEMBERSHIP_REJECTED",
				{
					status: "REJECTED",
					reviewedByUserId: actorUserId,
					reviewedAt: now,
					decisionReason: alasan,
				},
				alasan,
			);
			return { id };
		},
	);
}

async function reassign(
	{ tx, row, now, actorUserId, apply }: Omit<MemberContext, "state" | "access">,
	assignment: Pick<Membership, "buildingId" | "workProgram">,
	reason: string,
) {
	const member = await apply("ASSIGNMENT_UPDATED", assignment, reason);
	if (row.status !== "ACTIVE") return;
	await closeAssignment(tx, row.id, now);
	await openAssignment(tx, member, actorUserId, reason, now);
}

export function assignMember(
	db: Database,
	identity: ActiveIdentity,
	{ id, gedung, program, alasan }: z.infer<typeof assignMemberSchema>,
) {
	return changeMember(
		db,
		identity,
		id,
		"assign",
		["AKTIF"],
		async (context) => {
			const buildingId = await requireBuilding(context.tx, gedung);
			if (buildingId !== context.row.buildingId)
				requireAction(context.access, "move", context.row.buildingId);
			await reassign(
				context,
				{ buildingId, workProgram: program || null },
				alasan,
			);
			return { id };
		},
	);
}

export function extendMember(
	db: Database,
	identity: ActiveIdentity,
	authConfig: AuthConfig | undefined,
	{ id, akhir, alasan }: z.infer<typeof extendMemberSchema>,
) {
	const config = requireAuthConfig(authConfig);
	return changeMember(
		db,
		identity,
		id,
		"extend",
		["AKTIF", "HABIS"],
		async ({ tx, row, now, apply }) => {
			if (akhir <= (row.endsOn ?? "") || akhir < jakartaDate(now))
				fail("BAD_REQUEST", "PERIOD_MUST_EXTEND");
			await apply("PERIOD_EXTENDED", { endsOn: akhir }, alasan);
			const account = (await getDtAccounts(tx, [row.userId])).get(row.userId);
			// Akun yang sempat dinonaktifkan butuh sandi baru; yang masih aktif tetap memakai sandinya.
			if (!account || account.isActive) return { id, kredensial: null };
			const password = await issueTemporaryPassword(tx, config, row.userId, {
				activate: true,
			});
			return { id, kredensial: await credential(tx, row.userId, password) };
		},
	);
}

export function resetMemberPassword(
	db: Database,
	identity: ActiveIdentity,
	authConfig: AuthConfig | undefined,
	id: string,
) {
	const config = requireAuthConfig(authConfig);
	return changeMember(
		db,
		identity,
		id,
		"resetPassword",
		["AKTIF"],
		async ({ tx, row, now, apply }) => {
			await apply(
				"PASSWORD_RESET",
				{ updatedAt: now },
				"Reset kata sandi oleh pengelola",
			);
			const password = await issueTemporaryPassword(tx, config, row.userId);
			return { id, kredensial: await credential(tx, row.userId, password) };
		},
	);
}

export function endMember(
	db: Database,
	identity: ActiveIdentity,
	{ id, alasan }: z.infer<typeof memberReasonSchema>,
) {
	return changeMember(
		db,
		identity,
		id,
		"end",
		["AKTIF"],
		async ({ tx, row, now, actorUserId, apply }) => {
			await apply(
				"MEMBERSHIP_ENDED",
				{
					status: "ENDED",
					endedByUserId: actorUserId,
					endedAt: now,
					endedReason: alasan,
				},
				alasan,
			);
			await closeAssignment(tx, id, now);
			await deactivateDtAccount(tx, row.userId);
			return { id };
		},
	);
}

export function archiveMember(
	db: Database,
	identity: ActiveIdentity,
	{ id, alasan }: z.infer<typeof memberReasonSchema>,
) {
	return changeMember(
		db,
		identity,
		id,
		"archive",
		["HABIS", "BERAKHIR", "DITOLAK"],
		async ({ tx, row, state, now, actorUserId, apply }) => {
			const registeredOn = jakartaDate(row.createdAt);
			await apply(
				"MEMBERSHIP_ARCHIVED",
				{
					status: "ARCHIVED",
					archivedByUserId: actorUserId,
					archivedAt: now,
					// Arsip wajib punya tanggal, sedangkan calon lama bisa belum mengisinya.
					startsOn: row.startsOn ?? registeredOn,
					endsOn: row.endsOn ?? registeredOn,
					...(state === "HABIS" && {
						endedByUserId: actorUserId,
						endedAt: now,
						endedReason: alasan,
					}),
				},
				alasan,
			);
			if (state === "HABIS") {
				await closeAssignment(tx, id, now);
				await deactivateDtAccount(tx, row.userId);
			}
			return { id };
		},
	);
}

/** Superadmin mengubah gedung akun DT; penugasannya ikut pindah dalam transaksi yang sama. */
export async function moveMemberBuilding(
	tx: DatabaseTransaction,
	actorUserId: string,
	userId: string,
	buildingId: string,
) {
	const [row] = await tx
		.select()
		.from(dtMemberships)
		.where(
			and(
				eq(dtMemberships.userId, userId),
				// Riwayat yang sudah ditolak, berakhir, atau diarsipkan tidak boleh tertimpa.
				inArray(dtMemberships.status, ["ACTIVE", "CANDIDATE"]),
			),
		)
		.orderBy(desc(dtMemberships.createdAt))
		.limit(1)
		.for("update");
	if (!row || row.buildingId === buildingId) return;
	const now = await databaseNow(tx);
	await reassign(
		{
			tx,
			actorUserId,
			now,
			row,
			apply: applier(tx, row, actorUserId, now),
		},
		{ buildingId, workProgram: row.workProgram },
		"Pembaruan gedung oleh superadmin",
	);
}
