import type { Database, DatabaseTransaction } from "@resora/db";
import {
	cleanDormFloors,
	cleanDormInspections,
	cleanDormPeriods,
	cleanDormRooms,
	cleanDormRoomTargets,
} from "@resora/db/schema/clean-dorm";
import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, exists, inArray, sql } from "drizzle-orm";
import type { z } from "zod";
import {
	type ActiveIdentity,
	getActiveBuilding,
	getActiveBuildings,
	getDormitoryClassification,
	getLiveOperationalIdentity,
	getUserDisplayNames,
	hasCleanDormPeriodGrant,
	hasSuperadminPrivilege,
	readOperationalIdentity,
} from "../identity/identity.public";
import type {
	createPeriodInput,
	createRoomInput,
	updatePeriodInput,
	updateRoomInput,
} from "./clean-dorm.contracts";
import { isKadepAdaptif, requireInspector } from "./clean-dorm.policy";
import { compareRoomPlacement } from "./room-order";

export const periodFields = {
	id: cleanDormPeriods.id,
	name: cleanDormPeriods.name,
	startsAt: cleanDormPeriods.startsAt,
	endsAt: cleanDormPeriods.endsAt,
	version: cleanDormPeriods.version,
	status: sql<"UPCOMING" | "OPEN" | "ENDED">`case
		when statement_timestamp() < ${cleanDormPeriods.startsAt} then 'UPCOMING'
		when statement_timestamp() < ${cleanDormPeriods.endsAt} then 'OPEN'
		else 'ENDED' end`,
};

async function canManagePeriods(
	tx: DatabaseTransaction,
	identity: ActiveIdentity,
	lock = false,
) {
	return (
		isKadepAdaptif(identity) ||
		hasSuperadminPrivilege(identity) ||
		hasCleanDormPeriodGrant(tx, identity.userId, lock)
	);
}

async function requirePeriodManager(tx: DatabaseTransaction, userId: string) {
	const identity = await getLiveOperationalIdentity(tx, userId);
	if (!identity || !(await canManagePeriods(tx, identity, true))) {
		throw new TRPCError({
			code: "FORBIDDEN",
			message: "Akses kelola periode diperlukan.",
		});
	}
}

export function workspace(db: Database, userId: string) {
	return db.transaction(
		async (tx) => {
			const identity = requireInspector(
				await readOperationalIdentity(tx, userId),
			);
			const { buildingId } = identity;
			const building = await getActiveBuilding(tx, buildingId);
			const inventory = await tx
				.select({
					floorId: cleanDormFloors.id,
					floorLabel: cleanDormFloors.label,
					roomId: cleanDormRooms.id,
					roomLabel: cleanDormRooms.label,
					isActive: cleanDormRooms.isActive,
					inactiveReason: cleanDormRooms.inactiveReason,
				})
				.from(cleanDormFloors)
				.leftJoin(
					cleanDormRooms,
					eq(cleanDormRooms.floorId, cleanDormFloors.id),
				)
				.where(eq(cleanDormFloors.buildingId, buildingId));
			const periods = await tx
				.select(periodFields)
				.from(cleanDormPeriods)
				.where(
					exists(
						tx
							.select({ id: cleanDormRoomTargets.roomId })
							.from(cleanDormRoomTargets)
							.where(
								and(
									eq(cleanDormRoomTargets.periodId, cleanDormPeriods.id),
									eq(cleanDormRoomTargets.buildingId, buildingId),
								),
							),
					),
				)
				.orderBy(desc(cleanDormPeriods.startsAt), asc(cleanDormPeriods.id));
			const canManage = await canManagePeriods(tx, identity);
			const names = await getUserDisplayNames(tx, [userId]);
			return {
				inspector: {
					userId,
					name: names.get(userId) ?? "Senior Resident",
				},
				building,
				inventory: inventory.sort(compareRoomPlacement),
				periods,
				canManage,
			};
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export function periodTargets(
	db: Database,
	userId: string,
	periodId: string,
	buildingId: string,
) {
	return db.transaction(
		async (tx) => {
			requireInspector(await readOperationalIdentity(tx, userId), buildingId);
			const targets = await tx
				.select({
					roomId: cleanDormRoomTargets.roomId,
					roomLabel: cleanDormRoomTargets.roomLabel,
					floorId: cleanDormRoomTargets.floorId,
					floorLabel: cleanDormRoomTargets.floorLabel,
					buildingName: cleanDormRoomTargets.buildingName,
				})
				.from(cleanDormRoomTargets)
				.where(
					and(
						eq(cleanDormRoomTargets.periodId, periodId),
						eq(cleanDormRoomTargets.buildingId, buildingId),
					),
				);
			if (targets.length === 0) {
				throw new TRPCError({
					code: "NOT_FOUND",
					message: "Periode tidak tersedia untuk gedung ini.",
				});
			}
			const inspections = await tx
				.select({
					roomId: cleanDormInspections.roomId,
					finalizedAt: cleanDormInspections.finalizedAt,
				})
				.from(cleanDormInspections)
				.where(
					and(
						eq(cleanDormInspections.periodId, periodId),
						eq(cleanDormInspections.inspectorUserId, userId),
					),
				);
			const statusByRoom = new Map<string, "DRAFT" | "FINALIZED">();
			for (const row of inspections) {
				statusByRoom.set(row.roomId, row.finalizedAt ? "FINALIZED" : "DRAFT");
			}
			const enriched = targets.sort(compareRoomPlacement).map((target) => ({
				...target,
				inspectionStatus: statusByRoom.get(target.roomId) ?? ("NONE" as const),
			}));
			const finalizedCount = enriched.filter(
				(item) => item.inspectionStatus === "FINALIZED",
			).length;
			const draftCount = enriched.filter(
				(item) => item.inspectionStatus === "DRAFT",
			).length;
			const inspectedCount = finalizedCount + draftCount;
			return {
				targetCount: enriched.length,
				inspectedCount,
				finalizedCount,
				draftCount,
				remainingCount: Math.max(0, enriched.length - inspectedCount),
				targets: enriched,
			};
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export function management(db: Database, userId: string) {
	return db.transaction(
		async (tx) => {
			const identity = await readOperationalIdentity(tx, userId);
			if (!identity || !(await canManagePeriods(tx, identity))) return null;
			const buildings = (await getActiveBuildings(tx)).map((building) => ({
				...building,
				classification: getDormitoryClassification(building.code),
			}));
			const periods = await tx
				.select(periodFields)
				.from(cleanDormPeriods)
				.orderBy(desc(cleanDormPeriods.startsAt), asc(cleanDormPeriods.id));
			return { buildings, periods };
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export function createPeriod(
	db: Database,
	userId: string,
	input: z.infer<typeof createPeriodInput>,
) {
	return db.transaction(
		async (tx) => {
			await requirePeriodManager(tx, userId);
			const buildings = new Map(
				(await getActiveBuildings(tx)).map((building) => [
					building.id,
					building.name,
				]),
			);
			const rooms = await tx
				.select({
					roomId: cleanDormRooms.id,
					roomLabel: cleanDormRooms.label,
					floorId: cleanDormFloors.id,
					floorLabel: cleanDormFloors.label,
					buildingId: cleanDormFloors.buildingId,
				})
				.from(cleanDormRooms)
				.innerJoin(
					cleanDormFloors,
					eq(cleanDormRooms.floorId, cleanDormFloors.id),
				)
				.where(
					and(
						inArray(cleanDormFloors.buildingId, input.buildingIds),
						eq(cleanDormRooms.isActive, true),
					),
				);
			const covered = new Set(rooms.map((room) => room.buildingId));
			for (const id of input.buildingIds) {
				if (!buildings.has(id) || !covered.has(id)) {
					throw new TRPCError({
						code: "BAD_REQUEST",
						message: "Setiap gedung harus aktif dan memiliki daftar kamar.",
					});
				}
			}
			const [period] = await tx
				.insert(cleanDormPeriods)
				.values({
					name: input.name,
					startsAt: new Date(input.startsAt),
					endsAt: new Date(input.endsAt),
				})
				.returning({ id: cleanDormPeriods.id });
			if (!period) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
			await tx.insert(cleanDormRoomTargets).values(
				rooms.map((room) => ({
					...room,
					periodId: period.id,
					buildingName: buildings.get(room.buildingId) ?? "",
				})),
			);
			return period;
		},
		{ isolationLevel: "repeatable read" },
	);
}

export function updatePeriod(
	db: Database,
	userId: string,
	input: z.infer<typeof updatePeriodInput>,
) {
	return db.transaction(async (tx) => {
		await requirePeriodManager(tx, userId);
		const [updated] = await tx
			.update(cleanDormPeriods)
			.set({
				name: input.name,
				startsAt: new Date(input.startsAt),
				endsAt: new Date(input.endsAt),
				version: sql`${cleanDormPeriods.version} + 1`,
			})
			.where(
				and(
					eq(cleanDormPeriods.id, input.periodId),
					eq(cleanDormPeriods.version, input.version),
				),
			)
			.returning({ id: cleanDormPeriods.id });
		if (updated) return updated;

		const [period] = await tx
			.select({ id: cleanDormPeriods.id })
			.from(cleanDormPeriods)
			.where(eq(cleanDormPeriods.id, input.periodId));
		if (!period)
			throw new TRPCError({
				code: "NOT_FOUND",
				message: "Periode tidak ditemukan.",
			});
		throw new TRPCError({
			code: "CONFLICT",
			message: "Periode sudah berubah. Muat ulang sebelum menyimpan.",
		});
	});
}

const DEFAULT_FLOORS = [
	{ label: "Lantai 1", floorNum: 1, roomCount: 22 },
	{ label: "Lantai 2", floorNum: 2, roomCount: 24 },
	{ label: "Lantai 3", floorNum: 3, roomCount: 24 },
	{ label: "Lantai 4", floorNum: 4, roomCount: 24 },
] as const;

export function initDefaultRooms(db: Database, userId: string) {
	return db.transaction(async (tx) => {
		const identity = requireInspector(
			await getLiveOperationalIdentity(tx, userId),
		);
		const { buildingId } = identity;
		await getActiveBuilding(tx, buildingId);

		await tx
			.insert(cleanDormFloors)
			.values(DEFAULT_FLOORS.map((f) => ({ buildingId, label: f.label })))
			.onConflictDoNothing();

		const floors = await tx
			.select({ id: cleanDormFloors.id, label: cleanDormFloors.label })
			.from(cleanDormFloors)
			.where(eq(cleanDormFloors.buildingId, buildingId));
		const floorByLabel = new Map(floors.map((f) => [f.label, f.id]));

		const roomsToInsert: Array<{
			floorId: string;
			label: string;
			isActive: boolean;
		}> = [];
		for (const def of DEFAULT_FLOORS) {
			const floorId = floorByLabel.get(def.label);
			if (!floorId) continue;
			for (let n = 1; n <= def.roomCount; n++) {
				roomsToInsert.push({
					floorId,
					label: String(def.floorNum * 100 + n),
					isActive: true,
				});
			}
		}
		if (roomsToInsert.length > 0) {
			await tx
				.insert(cleanDormRooms)
				.values(roomsToInsert)
				.onConflictDoNothing();
		}
		return { created: roomsToInsert.length };
	});
}

export function createRoom(
	db: Database,
	userId: string,
	input: z.infer<typeof createRoomInput>,
) {
	return db.transaction(async (tx) => {
		const identity = requireInspector(
			await getLiveOperationalIdentity(tx, userId),
		);
		const [floor] = await tx
			.select({
				id: cleanDormFloors.id,
				buildingId: cleanDormFloors.buildingId,
			})
			.from(cleanDormFloors)
			.where(eq(cleanDormFloors.id, input.floorId));
		if (!floor || floor.buildingId !== identity.buildingId) {
			throw new TRPCError({
				code: "FORBIDDEN",
				message: "Lantai tidak berada di gedung Anda.",
			});
		}
		const [existing] = await tx
			.select({ id: cleanDormRooms.id })
			.from(cleanDormRooms)
			.where(
				and(
					eq(cleanDormRooms.floorId, input.floorId),
					eq(cleanDormRooms.label, input.label),
				),
			);
		if (existing) {
			throw new TRPCError({
				code: "CONFLICT",
				message: "Nama kamar sudah ada di lantai ini.",
			});
		}
		const [created] = await tx
			.insert(cleanDormRooms)
			.values({ floorId: input.floorId, label: input.label, isActive: true })
			.returning({
				id: cleanDormRooms.id,
				label: cleanDormRooms.label,
				isActive: cleanDormRooms.isActive,
			});
		return created;
	});
}

export function updateRoom(
	db: Database,
	userId: string,
	input: z.infer<typeof updateRoomInput>,
) {
	return db.transaction(async (tx) => {
		const identity = requireInspector(
			await getLiveOperationalIdentity(tx, userId),
		);
		const [room] = await tx
			.select({
				id: cleanDormRooms.id,
				floorId: cleanDormRooms.floorId,
				buildingId: cleanDormFloors.buildingId,
			})
			.from(cleanDormRooms)
			.innerJoin(
				cleanDormFloors,
				eq(cleanDormFloors.id, cleanDormRooms.floorId),
			)
			.where(eq(cleanDormRooms.id, input.roomId));
		if (!room || room.buildingId !== identity.buildingId) {
			throw new TRPCError({
				code: "FORBIDDEN",
				message: "Kamar tidak berada di gedung Anda.",
			});
		}
		if (input.label !== undefined) {
			const [dup] = await tx
				.select({ id: cleanDormRooms.id })
				.from(cleanDormRooms)
				.where(
					and(
						eq(cleanDormRooms.floorId, room.floorId),
						eq(cleanDormRooms.label, input.label),
					),
				);
			if (dup && dup.id !== room.id) {
				throw new TRPCError({
					code: "CONFLICT",
					message: "Nama kamar sudah ada di lantai ini.",
				});
			}
		}
		const nextReason =
			input.isActive === true
				? null
				: input.isActive === false
					? (input.inactiveReason ?? "Staf")
					: input.inactiveReason;
		const [updated] = await tx
			.update(cleanDormRooms)
			.set({
				...(input.label !== undefined ? { label: input.label } : {}),
				...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
				...(nextReason !== undefined ? { inactiveReason: nextReason } : {}),
			})
			.where(eq(cleanDormRooms.id, input.roomId))
			.returning({
				id: cleanDormRooms.id,
				label: cleanDormRooms.label,
				isActive: cleanDormRooms.isActive,
				inactiveReason: cleanDormRooms.inactiveReason,
			});
		return updated;
	});
}
