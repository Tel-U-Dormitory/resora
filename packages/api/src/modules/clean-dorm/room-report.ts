import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	cleanDormInspections,
	cleanDormMedia,
	cleanDormPeriods,
	cleanDormRoomTargets,
} from "@resora/db/schema/clean-dorm";
import type { ObjectStorage } from "@resora/storage";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { databaseNow } from "../../utils/database";
import { fail } from "../../utils/errors";
import {
	deletePhotos,
	photoDigest,
	type StoredPhoto,
	storeInlinePhoto,
} from "../../utils/inline-photo";
import type { InlinePhoto } from "../../utils/inline-photo.schema";
import {
	authorizedTransaction,
	canAccessPersonalSr,
	getActiveBuilding,
} from "../identity/identity.public";
import type { RoomReport } from "./clean-dorm.contracts";
import { lockOwnRoom } from "./clean-dorm.service";

const SECTIONS = [
	["BATHROOM", "fotoToilet"],
	["BEDROOM", "fotoTidur"],
] as const;
type Section = (typeof SECTIONS)[number][0];
type Media = typeof cleanDormMedia.$inferSelect;

/** Kunci dari isi fotonya, jadi draf yang tersimpan berulang kali tidak menggandakan foto. */
function photoKey(report: RoomReport, section: Section, photo: InlinePhoto) {
	return `clean-dorm/${report.periodeId}/${report.kamarId}/${section.toLowerCase()}/${photoDigest(photo.url)}`;
}

/** Kamar, periode, dan laporannya yang siap ditulis. */
async function openReport(
	tx: DatabaseTransaction,
	live: ActiveIdentity,
	{ periodeId, kamarId }: RoomReport,
	now: Date,
) {
	const room = await lockOwnRoom(tx, live, kamarId);
	const [period] = await tx
		.select()
		.from(cleanDormPeriods)
		.where(eq(cleanDormPeriods.id, periodeId))
		.for("share");
	const [covered] = await tx
		.select({ periodId: cleanDormRoomTargets.periodId })
		.from(cleanDormRoomTargets)
		.where(
			and(
				eq(cleanDormRoomTargets.periodId, periodeId),
				eq(cleanDormRoomTargets.buildingId, room.buildingId),
			),
		)
		.limit(1);
	if (!period || !covered || now < period.startsAt || now >= period.endsAt)
		fail("CONFLICT", "PERIODE_TIDAK_BUKA");
	if (!room.isActive) fail("CONFLICT", "LAPORAN_BERUBAH");
	// Kamar yang ditambahkan setelah periodenya dibuka ikut disasar.
	const building = await getActiveBuilding(tx, room.buildingId);
	await tx
		.insert(cleanDormRoomTargets)
		.values({
			periodId: periodeId,
			roomId: kamarId,
			buildingId: room.buildingId,
			buildingName: building?.name ?? "",
			floorId: room.floorId,
			floorLabel: room.floor,
			roomLabel: room.number,
		})
		.onConflictDoNothing();
	const reports = await tx
		.select()
		.from(cleanDormInspections)
		.where(
			and(
				eq(cleanDormInspections.periodId, periodeId),
				eq(cleanDormInspections.roomId, kamarId),
			),
		)
		.orderBy(desc(cleanDormInspections.updatedAt));
	if (reports.some((report) => report.finalizedAt))
		fail("CONFLICT", "KAMAR_SUDAH_TERKIRIM");
	return reports[0] ?? null;
}

async function syncPhotos(
	tx: DatabaseTransaction,
	reportId: string,
	uploaderUserId: string,
	report: RoomReport,
	uploaded: ReadonlyMap<string, StoredPhoto>,
) {
	const current = await tx
		.select()
		.from(cleanDormMedia)
		.where(eq(cleanDormMedia.inspectionId, reportId));
	const wanted = SECTIONS.map(([section, field]) => {
		const photos: (Media | StoredPhoto)[] = [];
		for (const photo of report[field]) {
			const key = photo.id ? null : photoKey(report, section, photo);
			const match =
				current.find((media) =>
					photo.id
						? media.id === photo.id && media.section === section
						: media.privateObjectKey === key,
				) ??
				uploaded.get(key ?? "") ??
				fail("CONFLICT", "LAPORAN_BERUBAH");
			if (!photos.includes(match)) photos.push(match);
		}
		return [section, field, photos] as const;
	});
	const kept = new Set(wanted.flatMap(([, , photos]) => photos));
	const removed = current.filter(
		(media) => media.section !== "ODOR" && !kept.has(media),
	);
	if (removed.length)
		await tx.delete(cleanDormMedia).where(
			inArray(
				cleanDormMedia.id,
				removed.map((media) => media.id),
			),
		);
	const foto = { fotoToilet: [] as string[], fotoTidur: [] as string[] };
	for (const [section, field, photos] of wanted)
		for (const [position, photo] of photos.entries()) {
			if ("id" in photo) {
				if (photo.position !== position)
					await tx
						.update(cleanDormMedia)
						.set({ position })
						.where(eq(cleanDormMedia.id, photo.id));
				foto[field].push(photo.id);
				continue;
			}
			const [media] = await tx
				.insert(cleanDormMedia)
				.values({
					uploaderUserId,
					inspectionId: reportId,
					section,
					position,
					mediaKind: "IMAGE",
					privateObjectKey: photo.key,
					contentType: photo.contentType,
					sizeBytes: photo.sizeBytes,
					width: photo.width,
					height: photo.height,
				})
				.returning({ id: cleanDormMedia.id });
			if (!media) throw Error("Media insert failed");
			foto[field].push(media.id);
		}
	return { foto, removed: removed.map((media) => media.privateObjectKey) };
}

/** Menyimpan draf atau mengirim laporan. SR segedung boleh meneruskan draf rekannya. */
export async function saveReport(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	report: RoomReport,
	final: boolean,
) {
	// Ditolak sebelum fotonya disimpan.
	await authorizedTransaction(
		db,
		identity.userId,
		canAccessPersonalSr,
		async (tx, live) => openReport(tx, live, report, await databaseNow(tx)),
		{ write: true },
	);
	const uploaded = new Map<string, StoredPhoto>();
	for (const [section, field] of SECTIONS)
		for (const photo of report[field]) {
			const key = photoKey(report, section, photo);
			if (!photo.id && !uploaded.has(key))
				uploaded.set(key, await storeInlinePhoto(storage, key, photo.url));
		}
	const saved = await authorizedTransaction(
		db,
		identity.userId,
		canAccessPersonalSr,
		async (tx, live) => {
			const now = await databaseNow(tx);
			const existing = await openReport(tx, live, report, now);
			const values = {
				bathroom: report.toilet || null,
				room: report.tidur || null,
				odor: report.aroma || null,
				hasResidentConflict: report.konflik,
				conflictDescription: report.konflik ? report.penjelasan : null,
				notes: report.catatan,
				updatedByUserId: live.userId,
				updatedAt: now,
			};
			const [row] = existing
				? await tx
						.update(cleanDormInspections)
						.set({
							...values,
							version: sql`${cleanDormInspections.version} + 1`,
						})
						.where(eq(cleanDormInspections.id, existing.id))
						.returning({ id: cleanDormInspections.id })
				: await tx
						.insert(cleanDormInspections)
						.values({
							...values,
							periodId: report.periodeId,
							roomId: report.kamarId,
							inspectorUserId: live.userId,
						})
						.returning({ id: cleanDormInspections.id });
			if (!row) throw Error("Inspection save failed");
			const photos = await syncPhotos(
				tx,
				row.id,
				live.userId,
				report,
				uploaded,
			);
			// Laporan terkirim tidak bisa diubah lagi, jadi ditandai paling akhir.
			if (final)
				await tx
					.update(cleanDormInspections)
					.set({ finalizedAt: now })
					.where(eq(cleanDormInspections.id, row.id));
			return photos;
		},
		{ write: true },
	);
	await deletePhotos(
		storage,
		saved.removed.filter((key) => !uploaded.has(key)),
	);
	return { foto: saved.foto };
}
