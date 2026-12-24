import { randomBytes, randomUUID } from "node:crypto";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	violationsAudits,
	violationsOffenders,
	violationsReports,
} from "@resora/db/schema/violations";
import type { ObjectStorage } from "@resora/storage";
import { count, desc, eq, isNull } from "drizzle-orm";
import type { z } from "zod";
import { databaseNow } from "../../utils/database";
import { fail } from "../../utils/errors";
import {
	deletePhotos,
	photoUrl,
	storeInlinePhoto,
} from "../../utils/inline-photo";
import {
	authorizedTransaction,
	findActiveBuildingByCode,
	getUserDisplayNames,
	hasSuperadminPrivilege,
	readBuildingDirectory,
} from "../identity/identity.public";
import {
	type createViolationSchema,
	normalizeStudentNim,
	type removeViolationSchema,
	type updateViolationSchema,
	type ViolationType,
} from "./violations.contracts";
import {
	canCreateViolation,
	canMutateViolation,
	canReadViolations,
} from "./violations-policy";

/** Pengaman; satu masa jabatan jauh di bawah angka ini. */
const MAX_REPORTS = 5000;
const CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const ACTIONS: Record<string, string> = {
	CREATED: "Dilaporkan",
	UPDATED: "Diubah",
	DELETED: "Dihapus",
};

function newCode(prefix: "PLG" | "PLR") {
	return `${prefix}-${Array.from(randomBytes(10), (byte) => CODE_ALPHABET[byte & 31]).join("")}`;
}

/** Satu pelanggar per NIM, supaya laporan berulang terhubung ke orang yang sama. */
async function resolveOffenderId(tx: DatabaseTransaction, nim: string) {
	const nimKey = normalizeStudentNim(nim);
	await tx
		.insert(violationsOffenders)
		.values({ code: newCode("PLR"), nimKey })
		.onConflictDoNothing({ target: violationsOffenders.nimKey });
	const [offender] = await tx
		.select({ id: violationsOffenders.id })
		.from(violationsOffenders)
		.where(eq(violationsOffenders.nimKey, nimKey));
	if (!offender) throw Error("Violation offender resolution failed");
	return offender.id;
}

export function listViolations(db: Database, identity: ActiveIdentity) {
	return authorizedTransaction(
		db,
		identity.userId,
		canReadViolations,
		async (tx, live) => {
			const [rows, counts, directory] = await Promise.all([
				tx
					.select()
					.from(violationsReports)
					.orderBy(
						desc(violationsReports.incidentDate),
						desc(violationsReports.recordedAt),
					)
					.limit(MAX_REPORTS),
				tx
					.select({ id: violationsReports.offenderId, total: count() })
					.from(violationsReports)
					.where(isNull(violationsReports.deletedAt))
					.groupBy(violationsReports.offenderId),
				readBuildingDirectory(tx),
			]);
			const names = await getUserDisplayNames(
				tx,
				rows.flatMap((row) => [
					row.reporterUserId,
					...(row.deletedByUserId ? [row.deletedByUserId] : []),
				]),
			);
			const reported = new Map(counts.map((row) => [row.id, row.total]));
			const superadmin = hasSuperadminPrivilege(live);
			return rows.map((row) => {
				const dihapus = row.deletedAt && {
					oleh: names.get(row.deletedByUserId ?? "") ?? "",
					waktu: row.deletedAt.toISOString(),
					alasan: row.deleteReason ?? "",
				};
				const base = { id: row.id, kode: row.publicCode, dihapus };
				// Selain superadmin hanya melihat siapa, kapan, dan alasannya.
				if (dihapus && !superadmin) return { ...base, isi: null };
				return {
					...base,
					isi: {
						jenis: row.violationType as ViolationType,
						nim: row.studentNim,
						nama: row.studentName,
						gedung: directory.get(row.recordedBuildingId)?.code ?? "",
						gedungNama: row.recordedBuildingName,
						tanggal: row.incidentDate,
						kronologi: row.description,
						pelapor: names.get(row.reporterUserId) ?? "",
						milikku: row.reporterUserId === live.userId,
						tercatat: reported.get(row.offenderId) ?? 0,
						bolehUbah:
							!row.deletedAt && canMutateViolation(live, row.reporterUserId),
					},
				};
			});
		},
	);
}

/** Foto KTM dan riwayat hanya dibuka untuk laporan yang sedang dibaca. */
export function violationDetail(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	id: string,
) {
	return authorizedTransaction(
		db,
		identity.userId,
		canReadViolations,
		async (tx, live) => {
			const [report] = await tx
				.select({
					key: violationsReports.ktmObjectKey,
					deletedAt: violationsReports.deletedAt,
				})
				.from(violationsReports)
				.where(eq(violationsReports.id, id));
			if (!report) fail("NOT_FOUND", "LAPORAN_TIDAK_ADA");
			if (report.deletedAt && !hasSuperadminPrivilege(live))
				fail("FORBIDDEN", "LAPORAN_BUKAN_HAK");
			const entries = await tx
				.select()
				.from(violationsAudits)
				.where(eq(violationsAudits.reportId, id))
				.orderBy(desc(violationsAudits.createdAt));
			const names = await getUserDisplayNames(
				tx,
				entries.map((entry) => entry.actorUserId),
			);
			return {
				ktm: await photoUrl(storage, report.key),
				riwayat: entries.map((entry) => ({
					apa: ACTIONS[entry.action] ?? entry.action,
					oleh: names.get(entry.actorUserId) ?? null,
					waktu: entry.createdAt.toISOString(),
					catatan: entry.reason,
				})),
			};
		},
	);
}

type ReportInput = Pick<
	z.infer<typeof createViolationSchema>,
	"jenis" | "nim" | "nama" | "gedung" | "tanggal" | "kronologi"
>;

async function reportValues(tx: DatabaseTransaction, input: ReportInput) {
	const building = await findActiveBuildingByCode(tx, input.gedung);
	if (!building) fail("BAD_REQUEST", "GEDUNG_TIDAK_ADA");
	return {
		studentName: input.nama,
		studentNim: input.nim,
		offenderId: await resolveOffenderId(tx, input.nim),
		violationType: input.jenis,
		incidentDate: input.tanggal,
		description: input.kronologi,
		recordedBuildingId: building.id,
		recordedBuildingName: building.name,
	};
}

async function storeKtm(storage: ObjectStorage | undefined, dataUrl: string) {
	const stored = await storeInlinePhoto(
		storage,
		`violations/ktm/${randomUUID()}`,
		dataUrl,
	);
	return {
		ktmObjectKey: stored.key,
		ktmContentType: stored.contentType,
		ktmSizeBytes: stored.sizeBytes,
	};
}

export async function createViolation(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	{ ktm, ...input }: z.infer<typeof createViolationSchema>,
) {
	// Ditolak sebelum fotonya disimpan.
	if (!canCreateViolation(identity)) fail("FORBIDDEN", "LAPORAN_BUKAN_HAK");
	const photo = await storeKtm(storage, ktm);
	try {
		return await authorizedTransaction(
			db,
			identity.userId,
			canCreateViolation,
			async (tx, live) => {
				const values = await reportValues(tx, input);
				const recordedAt = await databaseNow(tx);
				const [report] = await tx
					.insert(violationsReports)
					.values({
						...values,
						...photo,
						publicCode: newCode("PLG"),
						reporterUserId: live.userId,
						idempotencyKey: randomUUID(),
						recordedAt,
						updatedAt: recordedAt,
					})
					.returning({ id: violationsReports.id });
				if (!report) throw Error("Violation report insert failed");
				await tx.insert(violationsAudits).values({
					reportId: report.id,
					actorUserId: live.userId,
					action: "CREATED",
					afterState: values,
				});
				return report;
			},
			{ write: true },
		);
	} catch (error) {
		await deletePhotos(storage, [photo.ktmObjectKey]);
		throw error;
	}
}

async function lockMutableReport(
	tx: DatabaseTransaction,
	live: ActiveIdentity,
	id: string,
) {
	const [report] = await tx
		.select()
		.from(violationsReports)
		.where(eq(violationsReports.id, id))
		.for("update");
	if (!report) fail("NOT_FOUND", "LAPORAN_TIDAK_ADA");
	if (report.deletedAt || !canMutateViolation(live, report.reporterUserId))
		fail("FORBIDDEN", "LAPORAN_BUKAN_HAK");
	return report;
}

export async function updateViolation(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	{ id, ktm, alasan, ...input }: z.infer<typeof updateViolationSchema>,
) {
	if (!canReadViolations(identity)) fail("FORBIDDEN", "LAPORAN_BUKAN_HAK");
	const photo = ktm ? await storeKtm(storage, ktm) : undefined;
	try {
		const replaced = await authorizedTransaction(
			db,
			identity.userId,
			canReadViolations,
			async (tx, live) => {
				const report = await lockMutableReport(tx, live, id);
				const values = await reportValues(tx, input);
				await tx
					.update(violationsReports)
					.set({
						...values,
						...photo,
						version: report.version + 1,
						updatedAt: await databaseNow(tx),
					})
					.where(eq(violationsReports.id, id));
				await tx.insert(violationsAudits).values({
					reportId: id,
					actorUserId: live.userId,
					action: "UPDATED",
					reason: alasan,
					beforeState: {
						studentName: report.studentName,
						studentNim: report.studentNim,
						offenderId: report.offenderId,
						violationType: report.violationType,
						incidentDate: report.incidentDate,
						description: report.description,
						recordedBuildingId: report.recordedBuildingId,
						recordedBuildingName: report.recordedBuildingName,
					},
					afterState: { ...values, ktmChanged: photo !== undefined },
				});
				return report.ktmObjectKey;
			},
			{ write: true },
		);
		if (photo) await deletePhotos(storage, [replaced]);
		return { id };
	} catch (error) {
		if (photo) await deletePhotos(storage, [photo.ktmObjectKey]);
		throw error;
	}
}

export function removeViolation(
	db: Database,
	identity: ActiveIdentity,
	{ id, alasan }: z.infer<typeof removeViolationSchema>,
) {
	return authorizedTransaction(
		db,
		identity.userId,
		canReadViolations,
		async (tx, live) => {
			const report = await lockMutableReport(tx, live, id);
			const deletedAt = await databaseNow(tx);
			await tx
				.update(violationsReports)
				.set({
					deletedAt,
					deletedByUserId: live.userId,
					deleteReason: alasan,
					updatedAt: deletedAt,
					version: report.version + 1,
				})
				.where(eq(violationsReports.id, id));
			await tx.insert(violationsAudits).values({
				reportId: id,
				actorUserId: live.userId,
				action: "DELETED",
				reason: alasan,
			});
			return { id };
		},
		{ write: true },
	);
}
