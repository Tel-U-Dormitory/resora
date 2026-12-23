import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	cleanDormFloors,
	cleanDormInspections,
	cleanDormMedia,
	cleanDormPeriods,
	cleanDormRooms,
	cleanDormRoomTargets,
} from "@resora/db/schema/clean-dorm";
import type { ObjectStorage } from "@resora/storage";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { z } from "zod";
import { addDays, startOfJakartaDay } from "../../utils/date";
import { fail } from "../../utils/errors";
import { readPhotos } from "../../utils/inline-photo";
import {
	authorizedTransaction,
	canAccessDormOperations,
	canAccessPersonalSr,
	canManageCleanDormPeriods,
	getActiveBuildings,
	getUserDisplayNames,
	readBuildingDirectory,
} from "../identity/identity.public";
import {
	roomAddress,
	type savePeriodSchema,
	type saveRoomSchema,
	type setRoomActiveSchema,
	type viewRoomsSchema,
} from "./clean-dorm.contracts";
import { type Period, readPeriods, withProgress } from "./clean-dorm-progress";

type Inspection = typeof cleanDormInspections.$inferSelect;

const floorNumber = (label: string) => Number(/\d+/.exec(label)?.[0] ?? 1);
const byRoomNumber = new Intl.Collator("id-ID", { numeric: true });

function readRooms(tx: DatabaseTransaction, buildingId: string) {
	return tx
		.select({
			id: cleanDormRooms.id,
			number: cleanDormRooms.label,
			floorId: cleanDormFloors.id,
			floor: cleanDormFloors.label,
			isActive: cleanDormRooms.isActive,
			inactiveReason: cleanDormRooms.inactiveReason,
		})
		.from(cleanDormRooms)
		.innerJoin(cleanDormFloors, eq(cleanDormFloors.id, cleanDormRooms.floorId))
		.where(eq(cleanDormFloors.buildingId, buildingId));
}

/** Satu laporan per kamar: yang sudah terkirim, kalau belum ada draf terbarunya. */
function currentReports(rows: readonly Inspection[]) {
	const reports = new Map<string, Inspection>();
	for (const row of rows) {
		const other = reports.get(row.roomId);
		if (
			!other ||
			(row.finalizedAt && !other.finalizedAt) ||
			(Boolean(row.finalizedAt) === Boolean(other.finalizedAt) &&
				row.updatedAt > other.updatedAt)
		)
			reports.set(row.roomId, row);
	}
	return reports;
}

async function presentReports(
	tx: DatabaseTransaction,
	storage: ObjectStorage | undefined,
	rows: readonly Inspection[],
) {
	const reports = currentReports(rows);
	const ids = [...reports.values()].map((report) => report.id);
	const [media, names] = await Promise.all([
		ids.length
			? tx
					.select()
					.from(cleanDormMedia)
					.where(
						and(
							inArray(cleanDormMedia.inspectionId, ids),
							eq(cleanDormMedia.mediaKind, "IMAGE"),
						),
					)
					.orderBy(asc(cleanDormMedia.position))
			: [],
		getUserDisplayNames(
			tx,
			rows.map((row) => row.updatedByUserId ?? row.inspectorUserId),
		),
	]);
	const presented = await Promise.all(
		[...reports].map(async ([roomId, row]) => {
			const photos = (section: string) =>
				readPhotos(
					storage,
					media
						.filter(
							(item) =>
								item.inspectionId === row.id && item.section === section,
						)
						.map(({ id, privateObjectKey, width, height }) => ({
							id,
							key: privateObjectKey,
							width: width ?? 1,
							height: height ?? 1,
						})),
				);
			const [fotoToilet, fotoTidur] = await Promise.all([
				photos("BATHROOM"),
				photos("BEDROOM"),
			]);
			const report = {
				toilet: row.bathroom ?? 0,
				tidur: row.room ?? 0,
				aroma: row.odor ?? 0,
				// Laporan versi lama menyimpan catatan per bagian.
				catatan:
					row.notes ??
					[row.bathroomDescription, row.roomDescription, row.odorDescription]
						.filter((text) => text?.trim())
						.join("\n"),
				konflik: row.hasResidentConflict ?? false,
				penjelasan: row.conflictDescription ?? "",
				fotoToilet,
				fotoTidur,
				status: row.finalizedAt ? ("TERKIRIM" as const) : ("DRAF" as const),
				oleh: names.get(row.updatedByUserId ?? row.inspectorUserId) ?? "",
				waktu: (row.finalizedAt ?? row.updatedAt).toISOString(),
			};
			return [roomId, report] as const;
		}),
	);
	return new Map(presented);
}

const publicPeriod = ({ createdByUserId: _createdBy, ...period }: Period) =>
	period;

export function viewRooms(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	{ gedung, periodeId }: z.infer<typeof viewRoomsSchema>,
) {
	return authorizedTransaction(
		db,
		identity.userId,
		canAccessDormOperations,
		async (tx, live) => {
			const [buildings, canManage] = await Promise.all([
				getActiveBuildings(tx),
				canManageCleanDormPeriods(tx, live),
			]);
			const ownId = live.actor === "SR" ? live.buildingId : null;
			const building =
				(canManage && buildings.find((item) => item.code === gedung)) ||
				buildings.find((item) => item.id === ownId) ||
				buildings[0] ||
				fail("NOT_FOUND", "GEDUNG_TIDAK_ADA");
			const periods = (await readPeriods(tx)).filter((period) =>
				period.gedung.includes(building.code),
			);
			const selected =
				periods.find((period) => period.id === periodeId) ??
				periods.find((period) => period.status === "BUKA") ??
				periods.find((period) => period.status === "SELESAI") ??
				periods.at(-1) ??
				null;
			const previous = selected
				? periods.find((period) => period.selesai < selected.mulai)
				: undefined;
			const rooms = await readRooms(tx, building.id);
			const reportsIn = async (period: Period | null | undefined) =>
				presentReports(
					tx,
					storage,
					period && rooms.length
						? await tx
								.select()
								.from(cleanDormInspections)
								.where(
									and(
										eq(cleanDormInspections.periodId, period.id),
										inArray(
											cleanDormInspections.roomId,
											rooms.map((room) => room.id),
										),
									),
								)
						: [],
				);
			const current = await reportsIn(selected);
			const before = await reportsIn(previous);
			return {
				gedung: building.code,
				gedungNama: building.name,
				gedungku: canAccessPersonalSr(live) && live.buildingId === building.id,
				pilihanPeriode: periods.map(publicPeriod),
				periode: selected && publicPeriod(selected),
				kamar: rooms
					.map((room) => ({
						id: roomAddress(building.code, room.id),
						nomor: room.number,
						lantai: floorNumber(room.floor),
						aktif: room.isActive,
						alasanNonaktif: room.isActive ? null : room.inactiveReason,
						laporan: current.get(room.id) ?? null,
						lalu: before.get(room.id) ?? null,
					}))
					.sort((a, b) => byRoomNumber.compare(a.nomor, b.nomor)),
			};
		},
	);
}

export function listPeriods(db: Database, identity: ActiveIdentity) {
	return authorizedTransaction(
		db,
		identity.userId,
		canAccessDormOperations,
		async (tx, live) => {
			if (!(await canManageCleanDormPeriods(tx, live)))
				fail("FORBIDDEN", "LAPORAN_BUKAN_HAK");
			const periods = await withProgress(tx, await readPeriods(tx));
			const names = await getUserDisplayNames(
				tx,
				periods.flatMap((period) => period.createdByUserId ?? []),
			);
			return periods.map(({ createdByUserId, ...period }) => ({
				...period,
				oleh: names.get(createdByUserId ?? "") ?? null,
			}));
		},
	);
}

// ---------- Kamar ----------

/** Kamar hanya diatur SR yang tinggal di gedungnya. */
export async function lockOwnRoom(
	tx: DatabaseTransaction,
	live: ActiveIdentity,
	roomId: string,
) {
	const [room] = await tx
		.select({
			id: cleanDormRooms.id,
			number: cleanDormRooms.label,
			isActive: cleanDormRooms.isActive,
			floorId: cleanDormFloors.id,
			floor: cleanDormFloors.label,
			buildingId: cleanDormFloors.buildingId,
		})
		.from(cleanDormRooms)
		.innerJoin(cleanDormFloors, eq(cleanDormFloors.id, cleanDormRooms.floorId))
		.where(eq(cleanDormRooms.id, roomId))
		.for("update", { of: cleanDormRooms });
	if (!room) fail("NOT_FOUND", "LAPORAN_TIDAK_ADA");
	if (!canAccessPersonalSr(live) || live.buildingId !== room.buildingId)
		fail("FORBIDDEN", "KAMAR_GEDUNG_LAIN");
	return room;
}

export function saveRoom(
	db: Database,
	identity: ActiveIdentity,
	{ id, nomor, lantai }: z.infer<typeof saveRoomSchema>,
) {
	return authorizedTransaction(
		db,
		identity.userId,
		canAccessPersonalSr,
		async (tx, live) => {
			if (live.actor !== "SR") fail("FORBIDDEN", "LAPORAN_BUKAN_HAK");
			const { buildingId } = live;
			await tx.execute(
				sql`SELECT pg_advisory_xact_lock(hashtext(${`clean-dorm-rooms:${buildingId}`}))`,
			);
			if (id) await lockOwnRoom(tx, live, id);
			const rooms = await readRooms(tx, buildingId);
			if (rooms.some((room) => room.number === nomor && room.id !== id))
				fail("CONFLICT", "KAMAR_SUDAH_ADA");
			const label = `Lantai ${lantai}`;
			await tx
				.insert(cleanDormFloors)
				.values({ buildingId, label })
				.onConflictDoNothing();
			const [floor] = await tx
				.select({ id: cleanDormFloors.id })
				.from(cleanDormFloors)
				.where(
					and(
						eq(cleanDormFloors.buildingId, buildingId),
						eq(cleanDormFloors.label, label),
					),
				);
			if (!floor) throw Error("Floor insert failed");
			const values = { floorId: floor.id, label: nomor };
			const [room] = id
				? await tx
						.update(cleanDormRooms)
						.set(values)
						.where(eq(cleanDormRooms.id, id))
						.returning({ id: cleanDormRooms.id })
				: await tx
						.insert(cleanDormRooms)
						.values(values)
						.returning({ id: cleanDormRooms.id });
			if (!room) throw Error("Room save failed");
			const code = (await readBuildingDirectory(tx)).get(buildingId)?.code;
			return { id: roomAddress(code ?? "", room.id) };
		},
		{ write: true },
	);
}

export function setRoomActive(
	db: Database,
	identity: ActiveIdentity,
	{ id, aktif, alasan }: z.infer<typeof setRoomActiveSchema>,
) {
	return authorizedTransaction(
		db,
		identity.userId,
		canAccessPersonalSr,
		async (tx, live) => {
			await lockOwnRoom(tx, live, id);
			await tx
				.update(cleanDormRooms)
				.set({ isActive: aktif, inactiveReason: aktif ? null : alasan })
				.where(eq(cleanDormRooms.id, id));
			return {};
		},
		{ write: true },
	);
}

// ---------- Periode ----------

export function savePeriod(
	db: Database,
	identity: ActiveIdentity,
	{ id, nama, mulai, selesai, gedung }: z.infer<typeof savePeriodSchema>,
) {
	return authorizedTransaction(
		db,
		identity.userId,
		canAccessDormOperations,
		async (tx, live) => {
			if (!(await canManageCleanDormPeriods(tx, live, true)))
				fail("FORBIDDEN", "LAPORAN_BUKAN_HAK");
			await tx.execute(
				sql`SELECT pg_advisory_xact_lock(hashtext('clean-dorm-periods'))`,
			);
			const periods = await readPeriods(tx);
			const current = id && periods.find((period) => period.id === id);
			if (id && !current) fail("NOT_FOUND", "LAPORAN_TIDAK_ADA");
			// Gedung periode yang sudah dibuka tidak bisa diganti.
			const codes = current ? current.gedung : [...new Set(gedung)];
			if (
				periods.some(
					(period) =>
						period.id !== id &&
						period.mulai <= selesai &&
						mulai <= period.selesai &&
						period.gedung.some((code) => codes.includes(code)),
				)
			)
				fail("CONFLICT", "PERIODE_BENTROK");
			const values = {
				name: nama,
				startsAt: startOfJakartaDay(mulai),
				endsAt: startOfJakartaDay(addDays(selesai, 1)),
			};
			if (id) {
				await tx
					.update(cleanDormPeriods)
					.set({ ...values, version: sql`${cleanDormPeriods.version} + 1` })
					.where(eq(cleanDormPeriods.id, id));
				return { id };
			}
			const buildings = (await getActiveBuildings(tx)).filter((building) =>
				codes.includes(building.code),
			);
			const [period] = await tx
				.insert(cleanDormPeriods)
				.values({ ...values, createdByUserId: live.userId })
				.returning({ id: cleanDormPeriods.id });
			if (!period) throw Error("Period insert failed");
			// Daftar sasaran menandai gedung yang ikut periode ini.
			for (const building of buildings) {
				const rooms = await readRooms(tx, building.id);
				if (!rooms.length) fail("BAD_REQUEST", "GEDUNG_BELUM_ADA_KAMAR");
				await tx.insert(cleanDormRoomTargets).values(
					rooms.map((room) => ({
						periodId: period.id,
						roomId: room.id,
						buildingId: building.id,
						buildingName: building.name,
						floorId: room.floorId,
						floorLabel: room.floor,
						roomLabel: room.number,
					})),
				);
			}
			if (buildings.length !== codes.length)
				fail("BAD_REQUEST", "GEDUNG_TIDAK_ADA");
			return { id: period.id };
		},
		{ write: true },
	);
}
