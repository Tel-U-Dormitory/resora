import type { Database } from "@resora/db";
import type { ObjectStorage } from "@resora/storage";
import type { z } from "zod";
import { addDays, jakartaDate, startOfJakartaDay } from "../../utils/date";
import {
	countAttendanceByEvent,
	readAttendanceAggregate,
} from "../attendance/attendance.public";
import { readPeriodScores, readPeriods } from "../clean-dorm/clean-dorm.public";
import { readRecentPosts } from "../daily-log/daily-log.public";
import { getActiveDtDirectory } from "../dt/dt.public";
import { readEventOversight } from "../events/events.public";
import { readGuestAggregate } from "../guest-event/guest-event.public";
import {
	getActiveDepartments,
	readPeriodOrganization,
	readScoringPeriods,
} from "../identity/identity.public";
import {
	readFinalEvaluationAggregate,
	readSidakMaximum,
} from "../penilaian/penilaian.public";
import { readViolationAggregate } from "../violations/violations.public";
import type { ditmawaSummarySchema } from "./dashboard.contracts";

const RECENT_POSTS = 4;

type SrPeriod = Awaited<ReturnType<typeof readScoringPeriods>>[number];
type Range = { from: Date; until: Date };

const percent = (part: number, whole: number) =>
	whole ? (100 * part) / whole : null;

/** Pilihan pengguna, lalu masa yang memuat hari ini, lalu yang terbaru. */
export function choosePeriod(
	periods: readonly SrPeriod[],
	today: string,
	chosenId?: string,
) {
	return (
		periods.find((period) => period.periodId === chosenId) ??
		periods.find(
			({ startsOn, endsOn }) => startsOn <= today && today <= endsOn,
		) ??
		periods[0]
	);
}

export function eventState(
	event: { status: string; startsAt: Date; endsAt: Date },
	now: Date,
) {
	if (event.status === "CLOSED" || event.endsAt < now) return "SELESAI";
	return event.startsAt <= now ? "BERJALAN" : "TERJADWAL";
}

async function organization(db: Database, period: SrPeriod, today: string) {
	const isCurrent = period.startsOn <= today && today <= period.endsOn;
	const [members, dt] = await Promise.all([
		readPeriodOrganization(db, period.periodId),
		// Data DT hanya menggambarkan keadaan hari ini, jadi tidak dipakai untuk masa lalu.
		isCurrent ? getActiveDtDirectory(db) : null,
	]);
	return {
		jumlah: members.total,
		perDepartemen: members.departments.map((department) => ({
			nama: department.name,
			nilai: department.members,
			ketua: department.leaders,
		})),
		dt: dt?.length ?? null,
	};
}

async function activities(db: Database, range: Range, now: Date) {
	const [events, guests] = await Promise.all([
		readEventOversight(db, range),
		readGuestAggregate(db, range),
	]);
	const attended = await countAttendanceByEvent(
		db,
		events.map((event) => event.eventId),
	);
	const daftar = events.map((event) => {
		const keadaan = eventState(event, now);
		const hadir = attended.get(event.eventId) ?? 0;
		return {
			id: event.eventId,
			judul: event.title,
			panitia: event.organizerName,
			mulai: event.startsAt.toISOString(),
			keadaan,
			diundang: event.invited,
			hadir,
			rasio: keadaan === "SELESAI" ? percent(hadir, event.invited) : null,
		};
	});
	const total = (state: ReturnType<typeof eventState>) =>
		daftar.filter((event) => event.keadaan === state).length;
	return {
		total: daftar.length,
		selesai: total("SELESAI"),
		berjalan: total("BERJALAN"),
		terjadwal: total("TERJADWAL"),
		umum: guests.events,
		pesertaUmum: guests.attended,
		daftar,
	};
}

async function attendance(db: Database, period: SrPeriod) {
	const [recap, departments] = await Promise.all([
		readAttendanceAggregate(db, period.periodId, readSidakMaximum),
		getActiveDepartments(db),
	]);
	const present = (
		row = { attended: 0, invited: 0, points: 0, maximum: 0 },
	) => ({
		hadir: row.attended,
		undangan: row.invited,
		dapat: row.points,
		maks: row.maximum,
		rasio: percent(row.attended, row.invited),
		poin: percent(row.points, row.maximum),
	});
	return {
		...present(recap),
		perDepartemen: departments.map(({ code, name }) => ({
			nama: name,
			...present(recap.byDepartment.get(code)),
		})),
	};
}

async function evaluation(db: Database, period: SrPeriod) {
	const [results, departments] = await Promise.all([
		readFinalEvaluationAggregate(db, period.periodId),
		getActiveDepartments(db),
	]);
	return results.map((result) =>
		result.final
			? {
					id: result.id,
					nama: result.name,
					final: true as const,
					rata: result.average,
					dinilai: result.assessed,
					memenuhi: result.meetsThreshold,
					perDepartemen: departments.map(({ code, name }) => ({
						nama: name,
						nilai: result.byDepartment.get(code)?.average ?? null,
						dinilai: result.byDepartment.get(code)?.assessed ?? 0,
					})),
				}
			: { id: result.id, nama: result.name, final: false as const },
	);
}

async function cleanliness(
	db: Database,
	period: SrPeriod,
	today: string,
	chosenId?: string,
) {
	const started = (await readPeriods(db)).filter(
		({ mulai }) =>
			mulai <= today && period.startsOn <= mulai && mulai <= period.endsOn,
	);
	const shown = started.find(({ id }) => id === chosenId) ?? started[0];
	if (!shown) return { nama: null, perGedung: [], pilihan: [] };
	const scores = await readPeriodScores(db, shown);
	const kamar = scores.perGedung.reduce((sum, row) => sum + row.jumlah, 0);
	const diperiksa = scores.perGedung.reduce(
		(sum, row) => sum + row.terkirim,
		0,
	);
	return {
		id: shown.id,
		pilihan: started.map(({ id, nama }) => ({ value: id, label: nama })),
		nama: shown.nama,
		mulai: shown.mulai,
		selesai: shown.selesai,
		kamar,
		diperiksa,
		cakupan: percent(diperiksa, kamar),
		nilai: scores.rataRata,
		perGedung: scores.perGedung.map((row) => ({
			gedung: row.gedung,
			kamar: row.jumlah,
			diperiksa: row.terkirim,
			cakupan: percent(row.terkirim, row.jumlah),
			nilai: row.rataRata,
		})),
	};
}

async function dailyLog(
	db: Database,
	storage: ObjectStorage | undefined,
	range: Range,
) {
	const recent = await readRecentPosts(db, storage, {
		...range,
		limit: RECENT_POSTS,
	});
	return {
		jumlah: recent.total,
		terbaru: recent.posts.map((post) => ({
			id: post.id,
			teks: post.body,
			foto: post.photo,
			penulis: post.author,
			waktu: post.createdAt.toISOString(),
		})),
	};
}

/**
 * Angka gabungan tanpa nama, NIM, kronologi, atau nomor kamar. Cuplikan inDorm
 * dikecualikan karena Ditmawa memang boleh membacanya. Bagian yang gagal menjadi
 * null supaya bagian lain tetap tampil.
 */
export async function readDitmawaSummary(
	db: Database,
	storage: ObjectStorage | undefined,
	input: z.infer<typeof ditmawaSummarySchema>,
) {
	const now = new Date();
	const today = jakartaDate(now);
	const periods = (await readScoringPeriods(db)).toReversed();
	const period = choosePeriod(periods, today, input.periodeId);
	if (!period) return null;
	const range = {
		from: startOfJakartaDay(period.startsOn),
		until: startOfJakartaDay(addDays(period.endsOn, 1)),
	};
	const attempt = async <T>(name: string, read: () => Promise<T>) => {
		try {
			return await read();
		} catch (error) {
			console.error("Ringkasan Ditmawa gagal dimuat", name, error);
			return null;
		}
	};
	const [
		organisasi,
		kegiatan,
		kehadiran,
		penilaian,
		pelanggaran,
		kebersihan,
		beritaAcara,
	] = await Promise.all([
		attempt("organisasi", () => organization(db, period, today)),
		attempt("kegiatan", () => activities(db, range, now)),
		attempt("kehadiran", () => attendance(db, period)),
		attempt("penilaian", () => evaluation(db, period)),
		attempt("pelanggaran", () =>
			readViolationAggregate(db, {
				dateFrom: period.startsOn,
				dateTo: period.endsOn,
			}),
		),
		attempt("kebersihan", () =>
			cleanliness(db, period, today, input.kebersihanId),
		),
		attempt("beritaAcara", () => dailyLog(db, storage, range)),
	]);
	return {
		periode: {
			id: period.periodId,
			name: period.name,
			startsOn: period.startsOn,
			endsOn: period.endsOn,
		},
		pilihan: periods.map(({ periodId, name }) => ({
			value: periodId,
			label: name,
		})),
		organisasi,
		kegiatan,
		kehadiran,
		penilaian,
		pelanggaran,
		kebersihan,
		beritaAcara,
	};
}
