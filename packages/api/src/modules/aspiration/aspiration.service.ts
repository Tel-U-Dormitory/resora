import { createHmac, randomBytes } from "node:crypto";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	aspirationAudits,
	aspirationNotes,
	aspirationSubmissionCounters,
	aspirations,
} from "@resora/db/schema/aspiration";
import { and, desc, eq, inArray, lt, sql } from "drizzle-orm";
import type { z } from "zod";
import { databaseNow } from "../../utils/database";
import { jakartaDate, startOfJakartaDay } from "../../utils/date";
import { fail } from "../../utils/errors";
import {
	authorizedTransaction,
	canManageAspiration,
	canSubmitAspiration,
	findActiveBuildingByCode,
	getUserDisplayNames,
	readBuildingDirectory,
} from "../identity/identity.public";
import {
	ASPIRATION_DAILY_LIMIT,
	ASPIRATION_MIN_INTERVAL_SECONDS,
	type AspirationCategory,
	type AspirationStatus,
	type aspirationDraftSchema,
	type aspirationNoteSchema,
	type aspirationStatusSchema,
	type aspirationWithdrawSchema,
	canChangeAspirationStatus,
	type submitAspirationSchema,
} from "./aspiration.contracts";

type Aspiration = typeof aspirations.$inferSelect;
type Audit = typeof aspirationAudits.$inferSelect;

/** Pengaman; antrean normal jauh di bawah angka ini. */
const MAX_ROWS = 2000;
const WHOLE_DORM = "Seluruh asrama";

// ---------- Mengirim ----------

/**
 * Kunci kuota tanpa nama. ID akun tidak pernah masuk ke tabel penghitung, dan tanpa
 * rahasia server kuncinya tidak bisa dihitung ulang dari daftar akun.
 */
export function aspirationSubjectKey(secret: string, userId: string) {
	return createHmac("sha256", secret)
		.update(`resora:aspiration-quota:v1:${userId}`)
		.digest("hex");
}

function requireSecret(secret: string | undefined) {
	return secret ?? fail("PRECONDITION_FAILED", "ASPIRASI_BELUM_SIAP");
}

function referenceCode() {
	const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
	return `ASP-${Array.from(randomBytes(6), (byte) => alphabet[byte & 31]).join("")}`;
}

async function usedToday(
	tx: DatabaseTransaction,
	subjectKey: string,
	day: string,
) {
	const [row] = await tx
		.select({ used: aspirationSubmissionCounters.submissionCount })
		.from(aspirationSubmissionCounters)
		.where(
			and(
				eq(aspirationSubmissionCounters.subjectKey, subjectKey),
				eq(aspirationSubmissionCounters.windowDate, day),
			),
		);
	return row?.used ?? 0;
}

export function aspirationQuota(
	db: Database,
	secret: string | undefined,
	identity: ActiveIdentity,
) {
	return authorizedTransaction(
		db,
		identity.userId,
		canSubmitAspiration,
		async (tx, live) => {
			const used = await usedToday(
				tx,
				aspirationSubjectKey(requireSecret(secret), live.userId),
				jakartaDate(await databaseNow(tx)),
			);
			return {
				sisa: Math.max(0, ASPIRATION_DAILY_LIMIT - used),
				maksimal: ASPIRATION_DAILY_LIMIT,
			};
		},
	);
}

export function submitAspiration(
	db: Database,
	secret: string | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof submitAspirationSchema>,
) {
	return authorizedTransaction(
		db,
		identity.userId,
		canSubmitAspiration,
		async (tx, live) => {
			const subjectKey = aspirationSubjectKey(
				requireSecret(secret),
				live.userId,
			);
			const building = input.tujuan
				? ((await findActiveBuildingByCode(tx, input.tujuan)) ??
					fail("BAD_REQUEST", "GEDUNG_TIDAK_ADA"))
				: null;
			const now = await databaseNow(tx);
			const day = jakartaDate(now);
			// Penghitung hari sebelumnya tidak diperlukan lagi.
			await tx
				.delete(aspirationSubmissionCounters)
				.where(lt(aspirationSubmissionCounters.windowDate, day));
			// Kuota dipakai dalam satu perintah; tidak ada baris berarti batasnya terlampaui.
			const consumed = await tx
				.insert(aspirationSubmissionCounters)
				.values({
					subjectKey,
					windowDate: day,
					submissionCount: 1,
					lastSubmittedAt: now,
				})
				.onConflictDoUpdate({
					target: [
						aspirationSubmissionCounters.subjectKey,
						aspirationSubmissionCounters.windowDate,
					],
					set: {
						submissionCount: sql`${aspirationSubmissionCounters.submissionCount} + 1`,
						lastSubmittedAt: now,
					},
					setWhere: sql`${aspirationSubmissionCounters.submissionCount} < ${ASPIRATION_DAILY_LIMIT} AND ${aspirationSubmissionCounters.lastSubmittedAt} <= ${new Date(now.getTime() - ASPIRATION_MIN_INTERVAL_SECONDS * 1000)}`,
				})
				.returning({ used: aspirationSubmissionCounters.submissionCount });
			if (!consumed.length)
				fail(
					"TOO_MANY_REQUESTS",
					(await usedToday(tx, subjectKey, day)) >= ASPIRATION_DAILY_LIMIT
						? "ASPIRASI_KUOTA"
						: "ASPIRASI_JEDA",
				);
			// Hanya tanggalnya yang disimpan, supaya jam kirim tidak bisa dicocokkan dengan orang.
			const submittedAt = startOfJakartaDay(day);
			const [created] = await tx
				.insert(aspirations)
				.values({
					referenceCode: referenceCode(),
					category: input.jenis,
					body: input.isi,
					targetBuildingId: building?.id ?? null,
					submittedAt,
					updatedAt: submittedAt,
				})
				.returning({ id: aspirations.id });
			if (!created) throw Error("Aspiration insert failed");
			await tx.insert(aspirationAudits).values({
				aspirationId: created.id,
				actorUserId: null,
				action: "SUBMITTED",
				afterState: { status: "MASUK", category: input.jenis },
				createdAt: submittedAt,
			});
			// ID dan kodenya sengaja tidak dikembalikan kepada pengirim.
			return {};
		},
		{ write: true },
	);
}

// ---------- Membaca ----------

/** Tanggapan yang sedang terbit; satu-satunya yang dilihat pengirim. */
export function listPublishedForMembers(
	db: Database,
	identity: ActiveIdentity,
) {
	return authorizedTransaction(
		db,
		identity.userId,
		(live) => canSubmitAspiration(live) || canManageAspiration(live),
		async (tx) => {
			const [rows, directory] = await Promise.all([
				tx
					.select()
					.from(aspirations)
					.where(eq(aspirations.publicationStatus, "PUBLISHED"))
					.orderBy(desc(aspirations.publishedAt), desc(aspirations.id))
					.limit(MAX_ROWS),
				readBuildingDirectory(tx),
			]);
			return rows.map((row) => ({
				id: row.id,
				jenis: row.category as AspirationCategory,
				tujuanNama:
					directory.get(row.targetBuildingId ?? "")?.name ?? WHOLE_DORM,
				teks: row.publicBody ?? "",
				tanggal: jakartaDate(row.publishedAt ?? row.updatedAt),
				status: row.status as AspirationStatus,
			}));
		},
	);
}

const PUBLICATION = {
	CANDIDATE: "DRAF",
	PUBLISHED: "TERBIT",
	WITHDRAWN: "DITARIK",
} as const;
const STATUS_ENTRY: Record<string, string> = {
	DITINJAU: "Mulai ditinjau",
	DITINDAKLANJUTI: "Ditindaklanjuti",
	SELESAI: "Selesai",
	DITOLAK: "Ditolak",
};

/** Kalimat riwayat; `null` berarti kejadiannya tidak perlu ditampilkan. */
function historyLabel({ action, afterState }: Audit) {
	switch (action) {
		case "STATUS_CHANGED":
			return STATUS_ENTRY[String(afterState?.status)] ?? "Status diubah";
		case "SENSITIVITY_CHANGED":
			return afterState?.isSensitive
				? "Ditandai sensitif"
				: "Tanda sensitif dilepas";
		case "PUBLIC_DRAFT_SAVED":
			return "Teks publik disusun";
		case "PUBLISHED":
			return "Diterbitkan";
		case "WITHDRAWN":
			return "Ditarik dari publikasi";
		default:
			return null;
	}
}

function historyNote({ afterState }: Audit) {
	const value =
		afterState?.note ?? afterState?.reason ?? afterState?.rejectionReason;
	return typeof value === "string" ? value : null;
}

export function listManagedAspirations(db: Database, identity: ActiveIdentity) {
	return authorizedTransaction(
		db,
		identity.userId,
		canManageAspiration,
		async (tx, live) => {
			const rows = await tx
				.select()
				.from(aspirations)
				.orderBy(desc(aspirations.submittedAt), desc(aspirations.id))
				.limit(MAX_ROWS);
			const ids = rows.map((row) => row.id);
			const [directory, notes, audits] = await Promise.all([
				readBuildingDirectory(tx),
				ids.length
					? tx
							.selectDistinctOn([aspirationNotes.aspirationId], {
								id: aspirationNotes.aspirationId,
								body: aspirationNotes.body,
							})
							.from(aspirationNotes)
							.where(inArray(aspirationNotes.aspirationId, ids))
							.orderBy(
								aspirationNotes.aspirationId,
								desc(aspirationNotes.createdAt),
							)
					: [],
				ids.length
					? tx
							.select()
							.from(aspirationAudits)
							.where(inArray(aspirationAudits.aspirationId, ids))
							.orderBy(desc(aspirationAudits.createdAt))
					: [],
			]);
			const names = await getUserDisplayNames(tx, [
				...audits.flatMap(({ actorUserId }) => actorUserId ?? []),
				...rows.flatMap(({ publicDraftByUserId }) => publicDraftByUserId ?? []),
			]);
			const noteOf = new Map(notes.map((row) => [row.id, row.body]));
			const history = Map.groupBy(audits, (entry) => entry.aspirationId);
			return rows.map((row) => {
				const building = directory.get(row.targetBuildingId ?? "");
				const publication =
					PUBLICATION[row.publicationStatus as keyof typeof PUBLICATION];
				return {
					id: row.id,
					kode: row.referenceCode,
					jenis: row.category as AspirationCategory,
					tujuan: building?.code ?? null,
					tujuanNama: building?.name ?? WHOLE_DORM,
					isi: row.body,
					tanggal: jakartaDate(row.submittedAt),
					status: row.status as AspirationStatus,
					sensitif: row.isSensitive,
					// Catatan yang dikosongkan disimpan sebagai penanda satu karakter.
					catatan: readNote(noteOf.get(row.id)),
					publik: publication
						? {
								teks: row.publicBody ?? "",
								status: publication,
								penyusun: names.get(row.publicDraftByUserId ?? "") ?? "",
								susunanku: row.publicDraftByUserId === live.userId,
								tanggal: row.publishedAt ? jakartaDate(row.publishedAt) : null,
							}
						: null,
					riwayat: (history.get(row.id) ?? []).flatMap((entry) => {
						const apa = historyLabel(entry);
						return apa
							? [
									{
										apa,
										oleh: names.get(entry.actorUserId ?? "") ?? null,
										waktu: entry.createdAt.toISOString(),
										catatan: historyNote(entry),
									},
								]
							: [];
					}),
				};
			});
		},
	);
}

/** Tabel catatan menolak isi kosong, jadi catatan yang dihapus ditandai dengan "-". */
const EMPTY_NOTE = "-";
function readNote(body: string | undefined) {
	return !body || body === EMPTY_NOTE ? "" : body;
}

// ---------- Mengelola ----------

type Change = {
	set?: Partial<Aspiration>;
	action: Audit["action"];
	before?: Record<string, unknown>;
	after?: Record<string, unknown>;
};

/** Mengunci satu aspirasi, menerapkan perubahannya, dan mencatat riwayatnya. */
function changeAspiration<T>(
	db: Database,
	identity: ActiveIdentity,
	id: string,
	/** Yang sedang terbit harus ditarik dulu, kecuali aksinya memang untuk itu. */
	{ whilePublished = false },
	decide: (
		row: Aspiration,
		context: { tx: DatabaseTransaction; userId: string; now: Date },
	) => Change | Promise<Change>,
	result: (change: Change) => T,
) {
	return authorizedTransaction(
		db,
		identity.userId,
		canManageAspiration,
		async (tx, live) => {
			const [row] = await tx
				.select()
				.from(aspirations)
				.where(eq(aspirations.id, id))
				.for("update");
			if (!row) fail("NOT_FOUND", "LAPORAN_TIDAK_ADA");
			if (!whilePublished && row.publicationStatus === "PUBLISHED")
				fail("CONFLICT", "ASPIRASI_SEDANG_TERBIT");
			const now = await databaseNow(tx);
			const change = await decide(row, { tx, userId: live.userId, now });
			await tx
				.update(aspirations)
				.set({ ...change.set, version: row.version + 1, updatedAt: now })
				.where(eq(aspirations.id, id));
			await tx.insert(aspirationAudits).values({
				aspirationId: id,
				actorUserId: live.userId,
				action: change.action,
				beforeState: change.before ?? null,
				afterState: change.after ?? null,
				createdAt: now,
			});
			return result(change);
		},
		{ write: true },
	);
}

const NO_PUBLIC_TEXT = {
	publicationStatus: "NONE",
	publicTitle: null,
	publicBody: null,
	publicDraftByUserId: null,
} as const;

export function changeAspirationStatus(
	db: Database,
	identity: ActiveIdentity,
	{ id, status, catatan }: z.infer<typeof aspirationStatusSchema>,
) {
	const rejected = status === "DITOLAK";
	return changeAspiration(
		db,
		identity,
		id,
		{ whilePublished: !rejected },
		(row) => {
			if (!canChangeAspirationStatus(row.status as AspirationStatus, status))
				fail("CONFLICT", "LAPORAN_BERUBAH");
			return {
				set: rejected
					? { status, rejectionReason: catatan, ...NO_PUBLIC_TEXT }
					: { status },
				action: "STATUS_CHANGED",
				before: { status: row.status },
				after: { status, ...(catatan && { note: catatan }) },
			};
		},
		() => ({ id }),
	);
}

export function noteAspiration(
	db: Database,
	identity: ActiveIdentity,
	{ id, catatan }: z.infer<typeof aspirationNoteSchema>,
) {
	return changeAspiration(
		db,
		identity,
		id,
		{ whilePublished: true },
		async (_row, { tx, userId, now }) => {
			await tx.insert(aspirationNotes).values({
				aspirationId: id,
				authorUserId: userId,
				body: catatan || EMPTY_NOTE,
				createdAt: now,
			});
			return { action: "NOTE_ADDED" };
		},
		() => ({ id }),
	);
}

export function toggleAspirationSensitivity(
	db: Database,
	identity: ActiveIdentity,
	id: string,
) {
	return changeAspiration(
		db,
		identity,
		id,
		{},
		(row) => {
			const isSensitive = !row.isSensitive;
			return {
				set: { isSensitive, ...(isSensitive && NO_PUBLIC_TEXT) },
				action: "SENSITIVITY_CHANGED",
				before: { isSensitive: row.isSensitive },
				after: { isSensitive },
			};
		},
		(change) => ({ sensitif: change.after?.isSensitive === true }),
	);
}

export function draftAspirationText(
	db: Database,
	identity: ActiveIdentity,
	{ id, teks }: z.infer<typeof aspirationDraftSchema>,
) {
	return changeAspiration(
		db,
		identity,
		id,
		{},
		(row, { userId }) => {
			if (row.isSensitive || row.status === "DITOLAK")
				fail("CONFLICT", "LAPORAN_BERUBAH");
			return {
				set: {
					publicationStatus: "CANDIDATE",
					publicTitle: null,
					publicBody: teks,
					publicDraftByUserId: userId,
				},
				action: "PUBLIC_DRAFT_SAVED",
				before: { publicationStatus: row.publicationStatus },
				after: { publicationStatus: "CANDIDATE" },
			};
		},
		() => ({ id }),
	);
}

/** Penyusun teks tidak boleh menerbitkan teksnya sendiri. */
export function publishAspiration(
	db: Database,
	identity: ActiveIdentity,
	id: string,
) {
	return changeAspiration(
		db,
		identity,
		id,
		{},
		(row, { userId, now }) => {
			if (row.publicationStatus !== "CANDIDATE")
				fail("CONFLICT", "LAPORAN_BERUBAH");
			if (row.publicDraftByUserId === userId)
				fail("FORBIDDEN", "ASPIRASI_PENYUSUN_SAMA");
			return {
				set: {
					publicationStatus: "PUBLISHED",
					publishedAt: now,
					publishedByUserId: userId,
				},
				action: "PUBLISHED",
				before: { publicationStatus: "CANDIDATE" },
				after: { publicationStatus: "PUBLISHED" },
			};
		},
		() => ({ id }),
	);
}

export function withdrawAspiration(
	db: Database,
	identity: ActiveIdentity,
	{ id, alasan }: z.infer<typeof aspirationWithdrawSchema>,
) {
	return changeAspiration(
		db,
		identity,
		id,
		{ whilePublished: true },
		(row, { now }) => {
			if (row.publicationStatus !== "PUBLISHED")
				fail("CONFLICT", "LAPORAN_BERUBAH");
			return {
				set: {
					publicationStatus: "WITHDRAWN",
					withdrawnAt: now,
					withdrawalReason: alasan,
				},
				action: "WITHDRAWN",
				before: { publicationStatus: "PUBLISHED" },
				after: { publicationStatus: "WITHDRAWN", reason: alasan },
			};
		},
		() => ({ id }),
	);
}
