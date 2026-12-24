import { randomBytes, randomInt, randomUUID } from "node:crypto";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	guestEvents,
	guestParticipantAudits,
	guestParticipants,
} from "@resora/db/schema/guest-event";
import type { ObjectStorage } from "@resora/storage";
import { and, asc, count, desc, eq, isNull, or, sql } from "drizzle-orm";
import type { z } from "zod";
import { databaseNow } from "../../utils/database";
import { fail } from "../../utils/errors";
import {
	deletePhotos,
	readPhotos,
	storeInlinePhoto,
} from "../../utils/inline-photo";
import {
	authorizedTransaction,
	canAccessDormOperations,
	canAccessPersonalSr,
	getUserDisplayNames,
} from "../identity/identity.public";
import type {
	AttendanceMethod,
	addGuestSchema,
	correctAttendanceSchema,
	GuestInput,
	guestReasonSchema,
	publicEventSchema,
	registerGuestSchema,
	saveGuestEventSchema,
	scanGuestSchema,
	setRegistrationSchema,
} from "./guest-event.contracts";
import {
	canCancelTicket,
	canCreateGuestEvent,
	canManageGuestEvent,
	type Guest,
	type GuestEvent,
	isEventDay,
	isPastEvent,
	readTicketQuery,
	registrationStatus,
} from "./guest-event.policy";

type Reader = Database | DatabaseTransaction;

const posterOf = (storage: ObjectStorage | undefined, event: GuestEvent) =>
	readPhotos(
		storage,
		event.posterObjectKey
			? [
					{
						id: event.id,
						key: event.posterObjectKey,
						width: event.posterWidth ?? 1,
						height: event.posterHeight ?? 1,
					},
				]
			: [],
	);

async function presentEvent(
	storage: ObjectStorage | undefined,
	event: GuestEvent,
) {
	return {
		judul: event.title,
		keterangan: event.description,
		lokasi: event.location,
		poster: await posterOf(storage, event),
		mulai: event.startsAt.toISOString(),
		selesai: event.endsAt.toISOString(),
	};
}

async function countRegistered(db: Reader, eventId: string) {
	const [row] = await db
		.select({ total: count() })
		.from(guestParticipants)
		.where(
			and(
				eq(guestParticipants.eventId, eventId),
				isNull(guestParticipants.cancelledAt),
			),
		);
	return row?.total ?? 0;
}

async function writeAudit(
	tx: DatabaseTransaction,
	participantId: string,
	actorUserId: string | null,
	action: string,
	createdAt: Date,
	note: string | null = null,
) {
	await tx
		.insert(guestParticipantAudits)
		.values({ participantId, actorUserId, action, note, createdAt });
}

// ---------- Panitia ----------

export function listGuestEvents(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
) {
	return authorizedTransaction(
		db,
		identity.userId,
		canAccessDormOperations,
		async (tx, live) => {
			const now = new Date();
			const [events, guests, audits] = await Promise.all([
				tx.select().from(guestEvents),
				tx
					.select()
					.from(guestParticipants)
					.orderBy(asc(guestParticipants.name)),
				tx
					.select()
					.from(guestParticipantAudits)
					.orderBy(desc(guestParticipantAudits.createdAt)),
			]);
			const names = await getUserDisplayNames(tx, [
				...guests.flatMap((guest) => guest.attendedByUserId ?? []),
				...audits.flatMap((audit) => audit.actorUserId ?? []),
			]);
			const nameOf = (userId: string | null) => names.get(userId ?? "") ?? null;
			const guestsOf = Map.groupBy(guests, (guest) => guest.eventId);
			const auditsOf = Map.groupBy(audits, (audit) => audit.participantId);
			const listed = await Promise.all(
				events.map(async (event) => {
					const people = guestsOf.get(event.id) ?? [];
					const active = people.filter((guest) => !guest.cancelledAt);
					const canManage = canManageGuestEvent(live, event);
					return {
						...(await presentEvent(storage, event)),
						id: event.id,
						token: event.token,
						buka: event.opensAt.toISOString(),
						tutup: event.closesAt.toISOString(),
						kuota: event.capacity,
						aktif: event.registrationEnabled,
						batal: event.cancelledAt && {
							waktu: event.cancelledAt.toISOString(),
							alasan: event.cancelReason ?? "",
						},
						status: registrationStatus(event, active.length, now),
						berlangsung: isEventDay(event, now),
						lewat: isPastEvent(event, now),
						bolehKelola: canManage,
						jumlah: active.length,
						jumlahHadir: people.filter((guest) => guest.attendedAt).length,
						peserta: people.map((guest) => ({
							id: guest.id,
							nama: guest.name,
							waktu: guest.registeredAt.toISOString(),
							batal: guest.cancelledAt?.toISOString() ?? null,
							hadir: guest.attendedAt && {
								waktu: guest.attendedAt.toISOString(),
								oleh: nameOf(guest.attendedByUserId),
								cara: guest.attendanceMethod as AttendanceMethod,
							},
							// Data diri hanya untuk panitia yang mengelola kegiatannya.
							...(canManage && {
								nim: guest.identityNumber,
								email: guest.email,
								wa: guest.phone,
								kode: guest.ticketCode,
								riwayat: (auditsOf.get(guest.id) ?? []).map((audit) => ({
									apa: audit.action,
									oleh: nameOf(audit.actorUserId),
									waktu: audit.createdAt.toISOString(),
									catatan: audit.note,
								})),
							}),
						})),
					};
				}),
			);
			// Yang akan datang dari yang terdekat, lalu yang sudah lewat dari yang terbaru.
			return listed.sort(
				(a, b) =>
					Number(a.lewat) - Number(b.lewat) ||
					(a.lewat ? -1 : 1) * a.mulai.localeCompare(b.mulai),
			);
		},
	);
}

export async function readGuestEventAccess(
	db: Database,
	identity: ActiveIdentity,
) {
	return authorizedTransaction(
		db,
		identity.userId,
		canAccessDormOperations,
		async (_tx, live) => ({ bolehBuat: canCreateGuestEvent(live) }),
	);
}

/** Mengunci kegiatannya, jadi kuota dan statusnya tidak berubah selama transaksi. */
async function lockEvent(
	tx: DatabaseTransaction,
	where: { id: string } | { token: string },
) {
	const [event] = await tx
		.select()
		.from(guestEvents)
		.where(
			"id" in where
				? eq(guestEvents.id, where.id)
				: eq(guestEvents.token, where.token),
		)
		.for("update");
	return event ?? fail("NOT_FOUND", "LAPORAN_TIDAK_ADA");
}

type ManagedEvent = {
	tx: DatabaseTransaction;
	live: ActiveIdentity;
	event: GuestEvent;
	now: Date;
};

function manageEvent<T>(
	db: Database,
	identity: ActiveIdentity,
	id: string,
	run: (context: ManagedEvent) => Promise<T>,
) {
	return authorizedTransaction(
		db,
		identity.userId,
		canCreateGuestEvent,
		async (tx, live) => {
			const event = await lockEvent(tx, { id });
			if (!canManageGuestEvent(live, event))
				fail("FORBIDDEN", "LAPORAN_BUKAN_HAK");
			return run({ tx, live, event, now: await databaseNow(tx) });
		},
		{ write: true },
	);
}

/** Kegiatan yang sudah lewat atau batal tidak bisa diatur lagi. */
function manageUpcomingEvent<T>(
	db: Database,
	identity: ActiveIdentity,
	id: string,
	run: (context: ManagedEvent) => Promise<T>,
) {
	return manageEvent(db, identity, id, async (context) => {
		if (isPastEvent(context.event, context.now))
			fail("CONFLICT", "LAPORAN_BERUBAH");
		return run(context);
	});
}

export async function saveGuestEvent(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	{ id, poster, ...input }: z.infer<typeof saveGuestEventSchema>,
) {
	// Ditolak sebelum posternya disimpan.
	if (!canCreateGuestEvent(identity)) fail("FORBIDDEN", "LAPORAN_BUKAN_HAK");
	const [photo] = poster;
	const uploaded =
		photo && !photo.id
			? await storeInlinePhoto(
					storage,
					`guest-events/posters/${randomUUID()}`,
					photo.url,
				)
			: null;
	const values = {
		title: input.judul,
		description: input.keterangan,
		location: input.lokasi,
		startsAt: new Date(input.mulai),
		endsAt: new Date(input.selesai),
		opensAt: new Date(input.buka),
		closesAt: new Date(input.tutup),
		capacity: input.kuota,
		...((uploaded || !photo) && {
			posterObjectKey: uploaded?.key ?? null,
			posterWidth: uploaded?.width ?? null,
			posterHeight: uploaded?.height ?? null,
		}),
	};
	try {
		if (!id)
			return await authorizedTransaction(
				db,
				identity.userId,
				canCreateGuestEvent,
				async (tx, live) => {
					const [event] = await tx
						.insert(guestEvents)
						.values({
							...values,
							token: randomBytes(9).toString("base64url"),
							departmentCode:
								live.actor === "SR" ? live.departmentCode : "INTI",
							createdByUserId: live.userId,
						})
						.returning({ id: guestEvents.id });
					if (!event) throw Error("Guest event insert failed");
					return { id: event.id };
				},
				{ write: true },
			);
		const previous = await manageUpcomingEvent(
			db,
			identity,
			id,
			async ({ tx, event, now }) => {
				if (input.kuota && input.kuota < (await countRegistered(tx, id)))
					fail("BAD_REQUEST", "KUOTA_KURANG");
				await tx
					.update(guestEvents)
					.set({ ...values, updatedAt: now })
					.where(eq(guestEvents.id, id));
				return event.posterObjectKey;
			},
		);
		if (previous && (uploaded || !photo))
			await deletePhotos(storage, [previous]);
		return { id };
	} catch (error) {
		if (uploaded) await deletePhotos(storage, [uploaded.key]);
		throw error;
	}
}

export function setRegistration(
	db: Database,
	identity: ActiveIdentity,
	{ id, aktif }: z.infer<typeof setRegistrationSchema>,
) {
	return manageUpcomingEvent(db, identity, id, async ({ tx, event, now }) => {
		await tx
			.update(guestEvents)
			.set({
				registrationEnabled: aktif,
				updatedAt: now,
				// Dibuka lagi setelah batas waktunya: terima sampai kegiatan selesai.
				...(aktif && event.closesAt <= now && { closesAt: event.endsAt }),
			})
			.where(eq(guestEvents.id, id));
		return {};
	});
}

export function cancelGuestEvent(
	db: Database,
	identity: ActiveIdentity,
	{ id, alasan }: z.infer<typeof guestReasonSchema>,
) {
	return manageUpcomingEvent(db, identity, id, async ({ tx, live, now }) => {
		await tx
			.update(guestEvents)
			.set({
				cancelledAt: now,
				cancelledByUserId: live.userId,
				cancelReason: alasan,
				updatedAt: now,
			})
			.where(eq(guestEvents.id, id));
		return {};
	});
}

// Tanpa huruf dan angka yang mirip satu sama lain.
const CODE_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const codePart = () =>
	Array.from(
		{ length: 4 },
		() => CODE_LETTERS[randomInt(CODE_LETTERS.length)],
	).join("");

async function findDuplicates(
	tx: DatabaseTransaction,
	eventId: string,
	input: GuestInput,
	deviceKey: string | null,
) {
	const rows = await tx
		.select()
		.from(guestParticipants)
		.where(
			and(
				eq(guestParticipants.eventId, eventId),
				isNull(guestParticipants.cancelledAt),
				or(
					eq(sql`lower(${guestParticipants.email})`, input.email.toLowerCase()),
					eq(
						sql`lower(${guestParticipants.identityNumber})`,
						input.nim.toLowerCase(),
					),
					deviceKey ? eq(guestParticipants.deviceKey, deviceKey) : undefined,
				),
			),
		);
	return {
		device: rows.some((row) => deviceKey && row.deviceKey === deviceKey),
		email: rows.some(
			(row) => row.email.toLowerCase() === input.email.toLowerCase(),
		),
		identity: rows.some(
			(row) => row.identityNumber.toLowerCase() === input.nim.toLowerCase(),
		),
	};
}

async function insertGuest(
	tx: DatabaseTransaction,
	eventId: string,
	input: GuestInput,
	deviceKey: string | null,
	now: Date,
) {
	const [guest] = await tx
		.insert(guestParticipants)
		.values({
			eventId,
			name: input.nama,
			identityNumber: input.nim,
			email: input.email,
			phone: input.wa,
			deviceKey,
			ticketCode: `${codePart()}-${codePart()}`,
			registeredAt: now,
		})
		.returning();
	if (!guest) throw Error("Guest insert failed");
	return guest;
}

async function setAttendance(
	tx: DatabaseTransaction,
	guestId: string,
	attendance: { userId: string; method: AttendanceMethod; at: Date } | null,
) {
	await tx
		.update(guestParticipants)
		.set({
			attendedAt: attendance?.at ?? null,
			attendedByUserId: attendance?.userId ?? null,
			attendanceMethod: attendance?.method ?? null,
		})
		.where(eq(guestParticipants.id, guestId));
}

/** Untuk yang tidak bisa mendaftar dari perangkatnya sendiri. Tetap bisa setelah pendaftaran ditutup. */
export function addGuest(
	db: Database,
	identity: ActiveIdentity,
	{ id, hadir, ...input }: z.infer<typeof addGuestSchema>,
) {
	return manageUpcomingEvent(
		db,
		identity,
		id,
		async ({ tx, live, event, now }) => {
			const duplicates = await findDuplicates(tx, id, input, null);
			if (duplicates.email || duplicates.identity)
				fail("CONFLICT", "PESERTA_DI_DAFTAR");
			if (event.capacity && (await countRegistered(tx, id)) >= event.capacity)
				fail("CONFLICT", "PENDAFTARAN_PENUH");
			const guest = await insertGuest(tx, id, input, null, now);
			await writeAudit(tx, guest.id, live.userId, "Ditambahkan panitia", now);
			if (hadir && isEventDay(event, now)) {
				await setAttendance(tx, guest.id, {
					userId: live.userId,
					method: "MANUAL",
					at: now,
				});
				await writeAudit(tx, guest.id, live.userId, "Dicatat hadir", now);
			}
			return { id: guest.id };
		},
	);
}

const SCAN_LABELS = {
	QR: "Hadir lewat QR",
	KODE: "Hadir lewat kode",
	EMAIL: "Hadir lewat email",
};

/** Semua SR aktif boleh memindai tiket pada hari kegiatan. */
export function scanGuest(
	db: Database,
	identity: ActiveIdentity,
	{ acaraId, isi, cara }: z.infer<typeof scanGuestSchema>,
) {
	return authorizedTransaction(
		db,
		identity.userId,
		canAccessPersonalSr,
		async (tx, live) => {
			const event = await lockEvent(tx, { id: acaraId });
			const now = await databaseNow(tx);
			if (!isEventDay(event, now)) fail("CONFLICT", "SCAN_BUKAN_HARINYA");
			const query = readTicketQuery(isi);
			const [guest] = await tx
				.select()
				.from(guestParticipants)
				.where(
					and(
						eq(guestParticipants.eventId, acaraId),
						query.by === "id"
							? eq(sql`${guestParticipants.id}::text`, query.value)
							: query.by === "email"
								? eq(sql`lower(${guestParticipants.email})`, query.value)
								: eq(guestParticipants.ticketCode, query.value),
					),
				)
				// Email yang pernah batal bisa mendaftar lagi; pakai pendaftaran yang berlaku.
				.orderBy(sql`${guestParticipants.cancelledAt} IS NOT NULL`)
				.limit(1);
			if (!guest) return { hasil: "BUKAN" as const };
			if (guest.cancelledAt)
				return { hasil: "BATAL" as const, nama: guest.name };
			if (guest.attendedAt)
				return {
					hasil: "SUDAH" as const,
					nama: guest.name,
					waktu: guest.attendedAt.toISOString(),
				};
			await setAttendance(tx, guest.id, {
				userId: live.userId,
				method: cara,
				at: now,
			});
			await writeAudit(tx, guest.id, live.userId, SCAN_LABELS[cara], now);
			return {
				hasil: "HADIR" as const,
				nama: guest.name,
				waktu: now.toISOString(),
			};
		},
		{ write: true },
	);
}

function manageGuest<T>(
	db: Database,
	identity: ActiveIdentity,
	id: string,
	run: (context: ManagedEvent & { guest: Guest }) => Promise<T>,
) {
	return authorizedTransaction(
		db,
		identity.userId,
		canCreateGuestEvent,
		async (tx, live) => {
			const { event, guest } = await lockGuest(tx, id);
			if (!canManageGuestEvent(live, event))
				fail("FORBIDDEN", "LAPORAN_BUKAN_HAK");
			return run({ tx, live, event, guest, now: await databaseNow(tx) });
		},
		{ write: true },
	);
}

/** Kegiatannya dikunci lebih dulu, sama seperti saat mendaftar, supaya tidak saling menunggu. */
async function lockGuest(tx: DatabaseTransaction, id: string) {
	const [found] = await tx
		.select({ eventId: guestParticipants.eventId })
		.from(guestParticipants)
		.where(eq(guestParticipants.id, id));
	if (!found) fail("NOT_FOUND", "LAPORAN_TIDAK_ADA");
	const event = await lockEvent(tx, { id: found.eventId });
	const [guest] = await tx
		.select()
		.from(guestParticipants)
		.where(eq(guestParticipants.id, id));
	return { event, guest: guest ?? fail("NOT_FOUND", "LAPORAN_TIDAK_ADA") };
}

export function correctAttendance(
	db: Database,
	identity: ActiveIdentity,
	{ id, hadir, alasan }: z.infer<typeof correctAttendanceSchema>,
) {
	return manageGuest(db, identity, id, async ({ tx, live, guest, now }) => {
		if (guest.cancelledAt || Boolean(guest.attendedAt) === hadir)
			fail("CONFLICT", "LAPORAN_BERUBAH");
		await setAttendance(
			tx,
			id,
			hadir ? { userId: live.userId, method: "MANUAL", at: now } : null,
		);
		await writeAudit(
			tx,
			id,
			live.userId,
			hadir ? "Dicatat hadir" : "Kehadiran dibatalkan",
			now,
			alasan,
		);
		return {};
	});
}

export function removeGuest(
	db: Database,
	identity: ActiveIdentity,
	{ id, alasan }: z.infer<typeof guestReasonSchema>,
) {
	return manageGuest(db, identity, id, async ({ tx, live, guest, now }) => {
		if (guest.cancelledAt || guest.attendedAt)
			fail("CONFLICT", "LAPORAN_BERUBAH");
		await tx
			.update(guestParticipants)
			.set({ cancelledAt: now })
			.where(eq(guestParticipants.id, id));
		await writeAudit(
			tx,
			id,
			live.userId,
			"Pendaftaran dibatalkan",
			now,
			alasan,
		);
		return {};
	});
}

// ---------- Tanpa login ----------

export async function readPublicEvent(
	db: Database,
	storage: ObjectStorage | undefined,
	{ token, perangkat }: z.infer<typeof publicEventSchema>,
) {
	const [event] = await db
		.select()
		.from(guestEvents)
		.where(eq(guestEvents.token, token));
	if (!event) return null;
	const registered = await countRegistered(db, event.id);
	const [mine] = perangkat
		? await db
				.select({ id: guestParticipants.id })
				.from(guestParticipants)
				.where(
					and(
						eq(guestParticipants.eventId, event.id),
						eq(guestParticipants.deviceKey, perangkat),
						isNull(guestParticipants.cancelledAt),
					),
				)
		: [];
	return {
		...(await presentEvent(storage, event)),
		buka: event.opensAt.toISOString(),
		tutup: event.closesAt.toISOString(),
		status: registrationStatus(event, registered, new Date()),
		sisa:
			event.capacity === null ? null : Math.max(0, event.capacity - registered),
		tiketku: mine?.id ?? null,
	};
}

/** ID tiket acak dan hanya ada di tautan milik pesertanya. */
export async function readTicket(
	db: Database,
	storage: ObjectStorage | undefined,
	id: string,
) {
	const [row] = await db
		.select({ guest: guestParticipants, event: guestEvents })
		.from(guestParticipants)
		.innerJoin(guestEvents, eq(guestEvents.id, guestParticipants.eventId))
		.where(eq(guestParticipants.id, id));
	if (!row) return null;
	const { guest, event } = row;
	const status = registrationStatus(
		event,
		await countRegistered(db, event.id),
		new Date(),
	);
	return {
		...(await presentEvent(storage, event)),
		id,
		nama: guest.name,
		kode: guest.ticketCode,
		batal: Boolean(guest.cancelledAt),
		acaraBatal: Boolean(event.cancelledAt),
		hadir: guest.attendedAt?.toISOString() ?? null,
		token: event.token,
		bolehBatal: canCancelTicket(guest, status),
	};
}

/** Satu kegiatan: satu email, satu NIM atau nomor identitas, dan satu perangkat. */
export function registerGuest(
	db: Database,
	{ token, perangkat, ...input }: z.infer<typeof registerGuestSchema>,
) {
	return db.transaction(async (tx) => {
		const event = await lockEvent(tx, { token });
		const now = await databaseNow(tx);
		const status = registrationStatus(
			event,
			await countRegistered(tx, event.id),
			now,
		);
		if (status !== "BUKA" && status !== "PENUH")
			fail("CONFLICT", "PENDAFTARAN_TUTUP");
		const duplicates = await findDuplicates(tx, event.id, input, perangkat);
		if (duplicates.device) fail("CONFLICT", "PERANGKAT_SUDAH_DAFTAR");
		if (duplicates.email) fail("CONFLICT", "EMAIL_SUDAH_ADA");
		if (duplicates.identity) fail("CONFLICT", "PESERTA_SUDAH_ADA");
		if (status === "PENUH") fail("CONFLICT", "PENDAFTARAN_PENUH");
		const guest = await insertGuest(tx, event.id, input, perangkat, now);
		return { id: guest.id };
	});
}

export function cancelTicket(db: Database, id: string) {
	return db.transaction(async (tx) => {
		const { event, guest } = await lockGuest(tx, id);
		const now = await databaseNow(tx);
		const status = registrationStatus(
			event,
			await countRegistered(tx, event.id),
			now,
		);
		if (!canCancelTicket(guest, status)) fail("CONFLICT", "PENDAFTARAN_TUTUP");
		await tx
			.update(guestParticipants)
			.set({ cancelledAt: now })
			.where(eq(guestParticipants.id, id));
		await writeAudit(tx, id, null, "Dibatalkan peserta", now);
		return {};
	});
}
