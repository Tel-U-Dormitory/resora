import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import { compareBuildingCodes } from "@resora/db/organization";
import {
	cleanDormFloors,
	cleanDormInspections,
	cleanDormPeriods,
	cleanDormRooms,
	cleanDormRoomTargets,
} from "@resora/db/schema/clean-dorm";
import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import { jakartaDate } from "../../utils/date";
import { readBuildingDirectory } from "../identity/identity.public";

type Reader = Database | DatabaseTransaction;
export type PeriodStatus = "NANTI" | "BUKA" | "SELESAI";

export type Period = {
	id: string;
	nama: string;
	/** Tanggal pertama dan terakhir, keduanya ikut dihitung. */
	mulai: string;
	selesai: string;
	gedung: string[];
	status: PeriodStatus;
	createdByUserId: string | null;
};

export type PeriodProgress = Period & {
	kemajuan: {
		gedung: string;
		nama: string;
		jumlah: number;
		terkirim: number;
	}[];
};

/** Semua periode beserta kode gedungnya, terbaru dulu. */
export async function readPeriods(
	db: Reader,
	now = new Date(),
): Promise<Period[]> {
	const [periods, covered, buildings] = await Promise.all([
		db
			.select()
			.from(cleanDormPeriods)
			.orderBy(desc(cleanDormPeriods.startsAt), desc(cleanDormPeriods.id)),
		db
			.selectDistinct({
				periodId: cleanDormRoomTargets.periodId,
				buildingId: cleanDormRoomTargets.buildingId,
			})
			.from(cleanDormRoomTargets),
		readBuildingDirectory(db),
	]);
	const buildingsOf = Map.groupBy(covered, (row) => row.periodId);
	return periods.map((period) => ({
		id: period.id,
		nama: period.name,
		mulai: jakartaDate(period.startsAt),
		// Batas akhirnya tengah malam sesudah hari terakhir.
		selesai: jakartaDate(new Date(period.endsAt.getTime() - 1)),
		gedung: (buildingsOf.get(period.id) ?? [])
			.flatMap(({ buildingId }) => buildings.get(buildingId)?.code ?? [])
			.sort(compareBuildingCodes),
		status:
			now < period.startsAt
				? "NANTI"
				: now < period.endsAt
					? "BUKA"
					: "SELESAI",
		createdByUserId: period.createdByUserId,
	}));
}

/** Kamar nonaktif hanya ikut dihitung bila laporannya sudah terkirim. */
export async function withProgress(
	db: Reader,
	periods: readonly Period[],
): Promise<PeriodProgress[]> {
	const [rooms, reports, buildings] = await Promise.all([
		db
			.select({
				id: cleanDormRooms.id,
				isActive: cleanDormRooms.isActive,
				buildingId: cleanDormFloors.buildingId,
			})
			.from(cleanDormRooms)
			.innerJoin(
				cleanDormFloors,
				eq(cleanDormFloors.id, cleanDormRooms.floorId),
			),
		db
			.selectDistinct({
				periodId: cleanDormInspections.periodId,
				roomId: cleanDormInspections.roomId,
			})
			.from(cleanDormInspections)
			.where(isNotNull(cleanDormInspections.finalizedAt)),
		readBuildingDirectory(db),
	]);
	const roomsOf = Map.groupBy(
		rooms,
		(room) => buildings.get(room.buildingId)?.code,
	);
	const nameOf = new Map(
		[...buildings.values()].map(({ code, name }) => [code, name]),
	);
	const sentOf = Map.groupBy(reports, (report) => report.periodId);
	return periods.map((period) => {
		const sent = new Set(
			(sentOf.get(period.id) ?? []).map((report) => report.roomId),
		);
		return {
			...period,
			kemajuan: period.gedung.map((code) => {
				const inBuilding = roomsOf.get(code) ?? [];
				return {
					gedung: code,
					nama: nameOf.get(code) ?? code,
					jumlah: inBuilding.filter(
						(room) => room.isActive || sent.has(room.id),
					).length,
					terkirim: inBuilding.filter((room) => sent.has(room.id)).length,
				};
			}),
		};
	});
}

/** Kemajuan tiap gedung dan rata-rata nilainya, tanpa nomor kamar maupun nama pemeriksa. */
export async function readPeriodScores(db: Reader, period: Period) {
	const [[progress], scores, buildings] = await Promise.all([
		withProgress(db, [period]),
		db
			.select({
				buildingId: cleanDormFloors.buildingId,
				reports: sql<number>`count(*)::int`,
				average: sql<number>`avg((${cleanDormInspections.bathroom} + ${cleanDormInspections.room} + ${cleanDormInspections.odor}) / 3.0)::float8`,
			})
			.from(cleanDormInspections)
			.innerJoin(
				cleanDormRooms,
				eq(cleanDormRooms.id, cleanDormInspections.roomId),
			)
			.innerJoin(
				cleanDormFloors,
				eq(cleanDormFloors.id, cleanDormRooms.floorId),
			)
			.where(
				and(
					eq(cleanDormInspections.periodId, period.id),
					isNotNull(cleanDormInspections.finalizedAt),
				),
			)
			.groupBy(cleanDormFloors.buildingId),
		readBuildingDirectory(db),
	]);
	const averageOf = new Map(
		scores.map((row) => [buildings.get(row.buildingId)?.code, row.average]),
	);
	const reports = scores.reduce((sum, row) => sum + row.reports, 0);
	return {
		rataRata: reports
			? scores.reduce((sum, row) => sum + row.average * row.reports, 0) /
				reports
			: null,
		perGedung: (progress?.kemajuan ?? []).map((item) => ({
			...item,
			rataRata: averageOf.get(item.gedung) ?? null,
		})),
	};
}

/** Kamar di gedung sendiri yang masih menunggu laporan pada periode yang sedang buka. */
export async function readCleanDormTask(db: Reader, identity: ActiveIdentity) {
	if (identity.actor !== "SR" || !identity.buildingId) return null;
	const code = (await readBuildingDirectory(db)).get(identity.buildingId)?.code;
	const open = (await readPeriods(db)).find(
		(period) =>
			period.status === "BUKA" && code && period.gedung.includes(code),
	);
	if (!open) return null;
	const [period] = await withProgress(db, [open]);
	const own = period?.kemajuan.find((item) => item.gedung === code);
	return {
		nama: open.nama,
		selesai: open.selesai,
		sisa: (own?.jumlah ?? 0) - (own?.terkirim ?? 0),
	};
}
