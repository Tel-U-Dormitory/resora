import type { Database } from "@resora/db";

import * as attendanceOperations from "../../modules/attendance/attendance.public";
import * as eventOperations from "../../modules/events/events.public";

/** Sesi ditutup otomatis 24 jam setelah jam selesai kegiatan. */
export const AUTO_CLOSE_AFTER_MS = 24 * 60 * 60_000;

/**
 * Jalankan berkala (tiap menit) oleh server: sesi kehadiran dimulai otomatis
 * saat kegiatan mulai (QR diterbitkan ulang bila kedaluwarsa, kecuali dijeda
 * panitia) dan ditutup otomatis 24 jam setelah jam selesai; kegiatan jadi
 * Selesai. Aman dipanggil berulang dan dari beberapa instans (baris dikunci).
 */
export async function reconcileEventSessions(
	db: Database,
	now = new Date(),
): Promise<{ activated: number; closed: number; reissued: number }> {
	const result = { activated: 0, closed: 0, reissued: 0 };
	const publishedDue = await eventOperations.listDuePublishedEvents(db, now);
	const dueIds = await attendanceOperations.filterOpenSessionEventIds(
		db,
		publishedDue.map((row) => row.id),
	);
	for (const id of dueIds) {
		await db.transaction(async (tx) => {
			const [event] = await eventOperations.lockEventForManagement(tx, id);
			if (event?.status !== "PUBLISHED") return;
			const [session] = await attendanceOperations.lockInternalSession(tx, id);
			if (!session || session.status === "CLOSED") return;
			if (now.getTime() >= event.endsAt.getTime() + AUTO_CLOSE_AFTER_MS) {
				await attendanceOperations.invalidateSessionChallenges(
					tx,
					session.id,
					now,
				);
				await attendanceOperations.closeInternalSession(tx, session.id, now);
				await eventOperations.closePublishedEvent(tx, event.id, now);
				result.closed++;
				return;
			}
			if (session.status === "INACTIVE") {
				await attendanceOperations.activateInternalSession(tx, session.id, now);
				await attendanceOperations.issueSessionChallenge(
					tx,
					session,
					now,
					event.createdByUserId,
				);
				result.activated++;
				return;
			}
			// ACTIVE: terbitkan QR baru hanya bila yang lama habis masa berlaku
			// secara alami (bukan dijeda manual oleh panitia).
			const [current] = await attendanceOperations.currentChallenge(
				tx,
				session.id,
			);
			if (current && !current.revokedAt && current.expiresAt <= now) {
				await attendanceOperations.retireSessionChallenge(tx, current.id);
				await attendanceOperations.issueSessionChallenge(
					tx,
					session,
					now,
					event.createdByUserId,
				);
				result.reissued++;
			}
		});
	}
	return result;
}
