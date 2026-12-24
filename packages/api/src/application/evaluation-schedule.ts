import type { Database } from "@resora/db";
import { createSystemBroadcast } from "../modules/broadcast/broadcast.public";
import {
	listScheduledPeriodIds,
	reconcileActivePeriod,
	reconcileScheduledPeriod,
} from "../modules/penilaian/penilaian.public";

const longDate = new Intl.DateTimeFormat("id-ID", {
	timeZone: "UTC",
	dateStyle: "long",
});

/**
 * Jalankan berkala oleh server: mengingatkan penilai, mengunci periode sesuai
 * jadwalnya, lalu mengaktifkan triwulan berikutnya (Pedoman §10.3). Aman
 * dipanggil berulang dan dari beberapa instans (baris periode dikunci).
 */
export async function reconcileEvaluationPeriods(
	db: Database,
	options: { now?: Date; appUrl?: string } = {},
) {
	const now = options.now ?? new Date();
	const result = { locked: 0, reminded: 0, errors: [] as unknown[] };
	for (const id of await listScheduledPeriodIds(db, now)) {
		try {
			const done = await reconcileScheduledPeriod(db, id, {
				now,
				announce: (tx, reminder) =>
					createSystemBroadcast(tx, {
						title: "Segera selesaikan penilaian SR",
						content: `${reminder.periodName} dikunci otomatis setelah ${longDate.format(new Date(`${reminder.lastDay}T00:00:00Z`))} pukul 23.59 WIB. Masih ada ${reminder.pendingEvaluators} penilai yang belum selesai mengisi. Buka menu Penilaian untuk memeriksa tugasmu.`,
						linkUrl: options.appUrl
							? new URL("/penilaian", options.appUrl).toString()
							: null,
						// Hilang sendiri saat periode terkunci (00.00 WIB esok harinya).
						expiresAt: new Date(`${reminder.lastDay}T23:59:59+07:00`),
						now: reminder.now,
					}),
			});
			if (done === "LOCKED") result.locked++;
			if (done === "REMINDED") result.reminded++;
		} catch (error) {
			// One broken period must not stop the others.
			result.errors.push(error);
		}
	}
	await reconcileActivePeriod(db, now);
	return result;
}
