import {
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	test,
} from "bun:test";
import {
	attendanceExcuseRequests,
	attendanceSessions,
} from "@resora/db/schema/attendance";
import { session } from "@resora/db/schema/auth";
import { broadcasts } from "@resora/db/schema/broadcast";
import { eventParticipants, events } from "@resora/db/schema/events";
import {
	pushDeliveries,
	pushSubscriptions,
} from "@resora/db/schema/notification";
import { eq } from "drizzle-orm";
import {
	notifyBroadcasts,
	notifyEvents,
	notifyPersonal,
} from "../../../../application/notifications";
import {
	openScenario,
	type Role,
	type Scenario,
	TEST_DB_URL,
} from "../../../../tests/scenario.fixture";
import type { NotificationMessage } from "../../notification.contracts";
import { subscribe } from "../../notification.service";
import type { PushResult } from "../../push-sender";

describe.skipIf(!TEST_DB_URL)("notifikasi di database uji", () => {
	let s: Scenario;
	let kirim: { ke: string; pesan: NotificationMessage }[] = [];
	let jawaban: PushResult = "SENT";
	const send = async (
		{ endpoint }: { endpoint: string },
		pesan: NotificationMessage,
	) => {
		kirim.push({ ke: endpoint.split("/").at(-1) ?? "", pesan });
		return jawaban;
	};
	const langganan = async (role: Role, muted: "KABAR"[] = []) => {
		const sessionId = `sesi-${role}`;
		await s.db
			.insert(session)
			.values({
				id: sessionId,
				token: sessionId,
				userId: s.ids[role],
				expiresAt: new Date("2099-01-01"),
				updatedAt: new Date(),
			})
			.onConflictDoNothing();
		await subscribe(
			s.db,
			{ userId: s.ids[role], sessionId },
			{
				endpoint: `https://fcm.googleapis.com/fcm/send/${role}`,
				p256dh: "B".repeat(87),
				auth: "a".repeat(22),
				muted,
			},
		);
		return sessionId;
	};
	const penerima = () => kirim.map((k) => k.ke).sort();

	beforeAll(async () => {
		s = await openScenario("notification");
	});
	afterAll(() => s?.close());
	beforeEach(async () => {
		await s.db.delete(pushSubscriptions);
		await s.db.delete(pushDeliveries);
		await s.db.delete(broadcasts);
		kirim = [];
		jawaban = "SENT";
	});

	const isi = {
		jenis: "INBOX" as const,
		title: "Rekap piket",
		content: "Isi di https://docs.google.com/spreadsheets/d/abc ya",
		linkUrl: null,
		hari: 1,
	};

	test("broadcast sampai ke SR yang berlangganan, sekali saja, tanpa pengirim dan DT", async () => {
		for (const role of ["kadepHco", "anggota", "dt"] as const)
			await langganan(role);
		await langganan("anggotaB", ["KABAR"]);
		await s.as("kadepHco").broadcast.create(isi);
		await Promise.all([
			notifyBroadcasts(s.db, send),
			notifyBroadcasts(s.db, send),
		]);
		await notifyBroadcasts(s.db, send);
		expect(penerima()).toEqual(["anggota"]);
		expect(kirim[0]?.pesan).toMatchObject({
			title: isi.title,
			links: [{ label: "Buka Spreadsheet" }],
		});
	});

	test("pengumuman sampai ke semua peran, tetapi bukan yang terbit sebelum berlangganan", async () => {
		await s.as("superadmin").broadcast.create({ ...isi, jenis: "SISTEM" });
		await langganan("anggota");
		await notifyBroadcasts(s.db, send);
		expect(kirim).toHaveLength(0);
		await langganan("dt");
		await langganan("ditmawa");
		await s.as("superadmin").broadcast.create({ ...isi, jenis: "SISTEM" });
		await notifyBroadcasts(s.db, send);
		expect(penerima()).toEqual(["anggota", "ditmawa", "dt"]);
	});

	test("gangguan sementara dicoba lagi, perangkat mati dihapus", async () => {
		await langganan("anggota");
		await s.as("kadepHco").broadcast.create(isi);
		jawaban = "RETRY";
		await notifyBroadcasts(s.db, send);
		jawaban = "GONE";
		await notifyBroadcasts(s.db, send);
		expect(kirim).toHaveLength(2);
		expect(await s.db.select().from(pushSubscriptions)).toHaveLength(0);
	});

	test("keluar akun menghentikan perangkatnya; perangkat pindah tangan ikut pemilik baru", async () => {
		const sesi = await langganan("anggota");
		await s.db.delete(session).where(eq(session.id, sesi));
		expect(await s.db.select().from(pushSubscriptions)).toHaveLength(0);

		await langganan("anggota");
		const sesiB = await langganan("anggotaB");
		await subscribe(
			s.db,
			{ userId: s.ids.anggotaB, sessionId: sesiB },
			{
				endpoint: "https://fcm.googleapis.com/fcm/send/anggota",
				p256dh: "B".repeat(87),
				auth: "a".repeat(22),
				muted: [],
			},
		);
		const pemilik = await s.db.select().from(pushSubscriptions);
		expect(new Set(pemilik.map((p) => p.userId))).toEqual(
			new Set([s.ids.anggotaB]),
		);
	});

	test("kegiatan: undangan, sebentar lagi, lalu scan kecuali yang izin", async () => {
		await langganan("anggota");
		await langganan("anggotaB");
		const kini = new Date("2026-06-03T05:00:00Z");
		const jam = (n: number) => new Date(kini.getTime() + n * 3_600_000);
		const id = await s.db.transaction(async (tx) => {
			const [event] = await tx
				.insert(events)
				.values({
					title: "Rapat besar",
					createdByUserId: s.ids.kadepHco,
					status: "PUBLISHED",
					startsAt: jam(5),
					endsAt: jam(7),
					publishedAt: kini,
					rosterCriteria: {} as never,
				})
				.returning();
			const eventId = event?.id ?? "";
			await tx.insert(eventParticipants).values(
				(["anggota", "anggotaB"] as const).map((role) => ({
					eventId,
					userId: s.ids[role],
					nim: "1",
					name: role,
					departmentCode: "RND",
					positionCode: "ANGGOTA",
					buildingCode: "A",
					buildingName: "Gedung A",
				})),
			);
			await tx.insert(attendanceSessions).values({
				internalEventId: eventId,
				status: "ACTIVE",
				activatedAt: jam(5),
				centerLat: -6.97,
				centerLng: 107.63,
			});
			return eventId;
		});
		await s.db.insert(attendanceExcuseRequests).values({
			eventId: id,
			userId: s.ids.anggotaB,
			excuseKind: "ABSENT_NON_5K",
			reason: "Sakit",
		});
		const judul = async (waktu: Date) => {
			kirim = [];
			await notifyEvents(s.db, send, waktu);
			await notifyEvents(s.db, send, waktu);
			return kirim.map((k) => `${k.ke}: ${k.pesan.key.split(":")[0]}`).sort();
		};
		expect(await judul(jam(0.1))).toEqual([
			"anggota: undangan",
			"anggotaB: undangan",
		]);
		expect(await judul(jam(4.5))).toEqual([
			"anggota: mulai",
			"anggotaB: mulai",
		]);
		expect(await judul(jam(5.1))).toEqual(["anggota: scan"]);
		expect(await judul(jam(8))).toEqual([]);
	});

	test("pengingat pribadi berjalan di siang hari saja dan sekali sehari", async () => {
		await langganan("kadepHco");
		await langganan("anggota");
		await s.as("anggota").aspiration.submit({
			jenis: "SARAN",
			isi: "Tambah lampu di lorong lantai dua supaya terang.",
			tujuan: null,
		});
		const hariIni = new Date().toISOString().slice(0, 10);
		await notifyPersonal(s.db, send, new Date(`${hariIni}T16:00:00Z`)); // 23.00 WIB
		expect(kirim).toHaveLength(0);
		const siang = new Date(`${hariIni}T05:00:00Z`);
		await notifyPersonal(s.db, send, siang);
		await notifyPersonal(s.db, send, siang);
		expect(
			kirim.filter((k) => k.pesan.topic === "TUGAS").map((k) => k.ke),
		).toEqual(["kadepHco"]);
	});
});
