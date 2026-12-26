import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import type { z } from "zod";
import { readAttendanceRecordsForUsers } from "../../modules/attendance/attendance.public";
import type { setEventScoreSchema } from "../../modules/dt/dt.contracts";
import {
	listMembers,
	ownMembership,
	rankScores,
	scoreAttendance,
} from "../../modules/dt/dt.public";
import {
	appendEventAudit,
	eventHasDtParticipants,
	isCancelledEvent,
	listInvitedEventsForUsers,
	lockEventForManagement,
	setEventDtScore,
} from "../../modules/events/events.public";
import {
	canOperateDtAttendance,
	getLiveOperationalIdentity,
	readActiveSrPeriod,
} from "../../modules/identity/identity.public";
import { splitSrPeriodIntoQuarters } from "../../modules/penilaian/penilaian.public";
import { jakartaDate } from "../../utils/date";
import { fail } from "../../utils/errors";

type Quarter = { nomor: number; mulai: string; akhir: string };

/** Triwulan yang sama dengan Penilaian SR; `null` bila tidak ada masa jabatan aktif. */
async function readQuarter(
	db: Database,
	nomor?: number,
): Promise<Quarter | null> {
	const period = await readActiveSrPeriod(db);
	if (!period) return null;
	const today = jakartaDate();
	const quarter = splitSrPeriodIntoQuarters(
		period.startsOn,
		period.endsOn,
		period.name,
	).find((row) =>
		nomor
			? row.quarterNumber === nomor
			: row.startsOn <= today && today <= row.endsOn,
	);
	return quarter
		? {
				nomor: quarter.quarterNumber,
				mulai: quarter.startsOn,
				akhir: quarter.endsOn,
			}
		: null;
}

async function readScores(
	db: Database,
	userIds: readonly string[],
	quarter: Quarter | null,
) {
	const events = quarter
		? (await listInvitedEventsForUsers(db, userIds)).filter((event) => {
				const day = jakartaDate(event.startsAt);
				return (
					event.dtAsas !== null &&
					quarter.mulai <= day &&
					day <= quarter.akhir &&
					!isCancelledEvent(event)
				);
			})
		: [];
	const records = await readAttendanceRecordsForUsers(
		db,
		userIds,
		events.map((event) => event.eventId),
	);
	const attended = new Set(
		records.map((record) => `${record.userId}:${record.eventId}`),
	);
	const invitations = Map.groupBy(events, (event) => event.userId);
	return (userId: string) =>
		scoreAttendance(
			(invitations.get(userId) ?? [])
				.map((event) => ({
					eventId: event.eventId,
					judul: event.title,
					asas: event.dtAsas,
					poin: event.dtPoints,
					peran: event.committeePosition
						? ("PANITIA" as const)
						: ("PESERTA" as const),
					hadir: attended.has(`${userId}:${event.eventId}`),
					selesai: event.status === "CLOSED",
				}))
				// Yang belum selesai masih bisa dihadiri, jadi belum ditulis 0.
				.filter((event) => event.hadir || event.selesai)
				.map(({ selesai: _selesai, ...event }) => event),
		);
}

/** Peringkat dihitung di antara DT yang boleh dilihat: semua, atau gedung sendiri. */
export async function listMemberScores(
	db: Database,
	identity: ActiveIdentity,
	triwulan?: number,
) {
	const members = await listMembers(db, identity);
	const quarter = await readQuarter(db, triwulan);
	if (!quarter) return { triwulan: null, anggota: [] };
	// DT yang masanya sudah habis tetap ikut di triwulan saat ia masih bertugas.
	const serving = new Map(
		members
			.filter(
				(member) =>
					member.keadaan !== "CALON" &&
					member.keadaan !== "DITOLAK" &&
					member.mulai <= quarter.akhir &&
					member.akhir >= quarter.mulai,
			)
			.toSorted((a, b) => a.akhir.localeCompare(b.akhir))
			.map((member) => [member.userId, member] as const),
	);
	const score = await readScores(db, [...serving.keys()], quarter);
	return {
		triwulan: quarter,
		anggota: rankScores(
			[...serving.values()].map(({ userId, id, nama, gedung }) => ({
				userId,
				id,
				nama,
				gedung,
				...score(userId),
			})),
		),
	};
}

export async function ownScore(
	db: Database,
	identity: ActiveIdentity,
	triwulan?: number,
) {
	const member = await ownMembership(db, identity);
	if (!member) fail("FORBIDDEN", "LAPORAN_BUKAN_HAK");
	const quarter = await readQuarter(db, triwulan);
	const score = await readScores(db, [member.userId], quarter);
	return { triwulan: quarter, ...score(member.userId) };
}

export async function setEventScore(
	db: Database,
	identity: ActiveIdentity,
	input: z.output<typeof setEventScoreSchema>,
) {
	if (!(await canOperateDtAttendance(db, identity)))
		fail("FORBIDDEN", "LAPORAN_BUKAN_HAK");
	return db.transaction(async (tx) => {
		const [event] = await lockEventForManagement(tx, input.eventId);
		if (!event) fail("NOT_FOUND", "Event unavailable");
		// Haknya diperiksa ulang: bisa dicabut selagi menunggu kunci.
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		if (!live || !(await canOperateDtAttendance(tx, live, true)))
			fail("FORBIDDEN", "LAPORAN_BUKAN_HAK");
		// Undangan draf baru tersimpan saat terbit, jadi belum bisa diperiksa.
		if (
			event.status !== "DRAFT" &&
			!(await eventHasDtParticipants(tx, event.id))
		)
			fail("BAD_REQUEST", "DT_SKOR_TANPA_DT");
		const before = {
			dtAsas: event.dtAsas ?? null,
			dtPoints: event.dtPoints ?? null,
		};
		const after = { dtAsas: input.asas, dtPoints: input.poin };
		if (before.dtAsas === after.dtAsas && before.dtPoints === after.dtPoints)
			return { changed: false };
		await setEventDtScore(tx, event.id, after);
		// Draf yang punya catatan audit tidak bisa dihapus lagi.
		if (event.status === "DRAFT") return { changed: true };
		await appendEventAudit(tx, {
			eventId: event.id,
			actorUserId: live.userId,
			action: "DT_SCORE_CHANGED",
			reason: input.asas
				? `Skor Dorm Team diatur: ${input.asas}, ${input.poin} poin.`
				: "Skor Dorm Team dikosongkan.",
			beforeState: before,
			afterState: after,
		});
		return { changed: true };
	});
}
