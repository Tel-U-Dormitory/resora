import {
	type ActiveIdentity,
	getActiveIdentity,
	requiresPasswordChange,
} from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import { countUnreviewedAspirations } from "../modules/aspiration/aspiration.public";
import {
	filterOpenSessionEventIds,
	readSettledAttendance,
} from "../modules/attendance/attendance.public";
import { listFreshBroadcasts } from "../modules/broadcast/broadcast.public";
import { readCleanDormTask } from "../modules/clean-dorm/clean-dorm.public";
import { readHighlights } from "../modules/dashboard/dashboard.public";
import { countCandidates } from "../modules/dt/dt.public";
import { listReminderInvitations } from "../modules/events/events.public";
import {
	canManageAspiration,
	canReadBroadcast,
	readDtMemberScope,
} from "../modules/identity/identity.public";
import {
	findLinks,
	type GalihPose,
	type NotificationMessage,
} from "../modules/notification/notification.contracts";
import {
	claimDeliveries,
	deliver,
	forgetOldDeliveries,
	highlightKey,
	listSubscribers,
	type PushSender,
	releaseDelivery,
} from "../modules/notification/notification.public";
import { readPendingEvaluations } from "../modules/penilaian/penilaian.public";
import { daysBetween, jakartaDate } from "../utils/date";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const SOON = 60 * MINUTE;
/** Berapa orang diproses bersamaan, supaya koneksi database tidak habis. */
const PARALLEL = 4;

/** Pengingat pribadi hanya pukul 08.00 sampai 20.59 WIB. */
const DAY_STARTS = 8;
const DAY_ENDS = 21;
const EVENING = 17;

const clock = new Intl.DateTimeFormat("id-ID", {
	timeZone: "Asia/Jakarta",
	hour: "2-digit",
	minute: "2-digit",
});
const longDay = new Intl.DateTimeFormat("id-ID", {
	timeZone: "Asia/Jakarta",
	weekday: "long",
	day: "numeric",
	month: "long",
});
const time = (date: Date) => `${clock.format(date)} WIB`;
const jakartaHour = (now: Date) =>
	new Date(now.getTime() + 7 * 60 * MINUTE).getUTCHours();
const isMonday = (now: Date) =>
	new Date(now.getTime() + 7 * 60 * MINUTE).getUTCDay() === 1;

/** Satu orang yang gagal tidak menghentikan yang lain. */
async function forEachUser(
	userIds: readonly string[],
	work: (userId: string) => Promise<unknown>,
) {
	const queue = [...userIds];
	await Promise.all(
		Array.from({ length: PARALLEL }, async () => {
			for (let id = queue.shift(); id; id = queue.shift())
				try {
					await work(id);
				} catch (error) {
					console.error("Notifikasi gagal disiapkan", error);
				}
		}),
	);
}

/** Hak dibaca ulang saat mengirim: akun bisa saja sudah nonaktif atau berganti peran. */
async function readyIdentity(db: Database, userId: string) {
	const me = await getActiveIdentity(db, userId);
	return me && !requiresPasswordChange(me) ? me : null;
}

/** Inbox dan pengumuman, termasuk pengingat yang diterbitkan sistem. Dikirim kapan pun terbit. */
export async function notifyBroadcasts(
	db: Database,
	send: PushSender,
	now = new Date(),
) {
	const fresh = await listFreshBroadcasts(
		db,
		new Date(now.getTime() - DAY),
		now,
	);
	for (const row of fresh) {
		const inbox = row.channel === "INBOX";
		const message: NotificationMessage = {
			key: `kabar:${row.id}`,
			topic: "KABAR",
			title: row.title,
			body: row.content,
			href: `${inbox ? "/inbox" : "/pengumuman"}/${row.id}`,
			galih: inbox ? "ajak" : "keren",
			links: findLinks(row.content, row.linkUrl),
		};
		const readers = await listSubscribers(db, "KABAR", {
			since: row.publishedAt,
			except: message.key,
		});
		await forEachUser(
			readers.filter((userId) => userId !== row.createdByUserId),
			async (userId) => {
				const me = await readyIdentity(db, userId);
				if (me && (!inbox || canReadBroadcast(me)))
					await deliver(db, send, userId, message);
			},
		);
	}
}

/** Undangan baru, kegiatan yang segera mulai, dan ajakan scan. */
export async function notifyEvents(
	db: Database,
	send: PushSender,
	now = new Date(),
) {
	const userIds = await listSubscribers(db, "KEGIATAN");
	if (!userIds.length) return;
	const invitations = await listReminderInvitations(db, userIds, {
		now,
		publishedSince: new Date(now.getTime() - DAY),
		startsBefore: new Date(now.getTime() + SOON),
	});
	if (!invitations.length) return;
	const running = [
		...new Set(
			invitations.filter((row) => row.startsAt <= now).map((row) => row.id),
		),
	];
	const [scannable, settled] = await Promise.all([
		filterOpenSessionEventIds(db, running).then((ids) => new Set(ids)),
		readSettledAttendance(db, userIds, running),
	]);
	const byUser = Map.groupBy(invitations, (row) => row.userId);
	await forEachUser([...byUser.keys()], async (userId) => {
		const messages = (byUser.get(userId) ?? []).flatMap((event) => {
			const base = { topic: "KEGIATAN" as const, gambar: true };
			if (event.startsAt <= now)
				return scannable.has(event.id) && !settled.has(`${event.id}:${userId}`)
					? {
							...base,
							key: `scan:${event.id}`,
							title: "Psst, jangan lupa scan hadir!",
							body: `${event.title}, sampai ${time(event.endsAt)}`,
							href: "/scan",
							galih: "ajak" as const,
						}
					: [];
			if (event.startsAt.getTime() - now.getTime() <= SOON)
				return {
					...base,
					// Jadwal yang digeser diingatkan lagi.
					key: `mulai:${event.id}:${event.startsAt.toISOString()}`,
					title: `Sebentar lagi: ${event.title}`,
					body: `Mulai pukul ${time(event.startsAt)}. Siap-siap, yuk!`,
					href: `/kegiatan/${event.id}`,
					galih: "keren" as const,
				};
			return {
				...base,
				key: `undangan:${event.id}`,
				title: `Kamu diundang: ${event.title}`,
				body: `${longDay.format(event.startsAt)}, pukul ${time(event.startsAt)}`,
				href: `/kegiatan/${event.id}`,
				galih: "setuju" as const,
			};
		});
		if (messages.length && (await readyIdentity(db, userId)))
			for (const message of messages) await deliver(db, send, userId, message);
	});
}

type Draft = Pick<NotificationMessage, "title" | "body" | "href" | "galih">;
type DailyRule = {
	name: string;
	build: (db: Database, me: ActiveIdentity, now: Date) => Promise<Draft | null>;
};

/** Diingatkan tiap Senin, lalu H-3, H-1, dan hari terakhir. */
function dueText(deadline: string | null, now: Date) {
	const left = deadline ? daysBetween(jakartaDate(now), deadline) : null;
	if (left === 0) return "Hari ini terakhir";
	if (left === 1) return "Besok terakhir";
	if (left === 3) return "Tinggal 3 hari lagi";
	if (left !== null && left < 0) return null;
	return isMonday(now) ? "Mumpung awal pekan, cicil yuk" : null;
}

/** Tugas yang menumpuk diingatkan bila ada yang baru, atau tiap Senin. */
const worthReminding = (
	{ total, fresh }: { total: number; fresh: number },
	now: Date,
) => total > 0 && (fresh > 0 || isMonday(now));

/** Menambah pengingat tugas berarti menambah satu aturan di sini. */
const DAILY: DailyRule[] = [
	{
		name: "nilai",
		async build(db, me, now) {
			const pending = await readPendingEvaluations(db, me, now);
			const due = pending && dueText(pending.deadline, now);
			return due
				? {
						title: "Teman-temanmu menunggu dinilai",
						body: `${due}. Masih ada ${pending.total} penilaian yang belum kamu isi.`,
						href: "/penilaian?tab=tugas",
						galih: "kikuk",
					}
				: null;
		},
	},
	{
		name: "kamar",
		async build(db, me, now) {
			const task = await readCleanDormTask(db, me);
			const due = task && task.sisa > 0 && dueText(task.selesai, now);
			return due
				? {
						title: `${task.sisa} kamar menunggu ketukan pintumu`,
						body: `${due}. ${task.nama}.`,
						href: "/kebersihan",
						galih: "stop",
					}
				: null;
		},
	},
	{
		name: "aspirasi",
		async build(db, me, now) {
			if (!canManageAspiration(me)) return null;
			const count = await countUnreviewedAspirations(
				db,
				new Date(now.getTime() - DAY),
			);
			return worthReminding(count, now)
				? {
						title: `${count.total} aspirasi belum ditinjau`,
						body: "Ada suara penghuni yang menunggu dibaca.",
						href: "/aspirasi",
						galih: "ajak",
					}
				: null;
		},
	},
	{
		name: "calon-dt",
		async build(db, me, now) {
			if ((await readDtMemberScope(db, me)) !== "ALL") return null;
			const count = await countCandidates(db, new Date(now.getTime() - DAY));
			return worthReminding(count, now)
				? {
						title: `${count.total} calon Dorm Team menunggu`,
						body: "Cek datanya, lalu putuskan, yuk.",
						href: "/dt",
						galih: "ajak",
					}
				: null;
		},
	},
];

/** Tiap aturan diperiksa sekali sehari per orang; tandanya sekaligus mencegah server lain mengulang. */
async function remindTasks(
	db: Database,
	send: PushSender,
	me: ActiveIdentity,
	now: Date,
) {
	const today = jakartaDate(now);
	const checks = new Map(
		DAILY.map((rule) => [`cek:${rule.name}:${today}`, rule]),
	);
	for (const key of await claimDeliveries(db, me.userId, [...checks.keys()])) {
		const rule = checks.get(key);
		if (!rule) continue;
		try {
			const draft = await rule.build(db, me, now);
			if (draft)
				await deliver(db, send, me.userId, {
					...draft,
					key: `tugas:${rule.name}:${today}`,
					topic: "TUGAS",
					gambar: true,
				});
		} catch (error) {
			await releaseDelivery(db, me.userId, key);
			console.error("Pengingat tugas gagal", rule.name, error);
		}
	}
}

/**
 * Ditahan sampai sore dan digabung jadi satu per hari. Feedback bersifat anonim:
 * notifikasi yang langsung datang bisa membocorkan siapa yang baru saja mengisi.
 */
const UNHURRIED = /^(feedback|momen|aspirasi):/;
const POSE: Record<string, GalihPose> = {
	nilai: "keren",
	izin: "setuju",
	masa: "stop",
	feedback: "tawa",
	panitia: "setuju",
	aspirasi: "setuju",
	momen: "tawa",
};

async function announceHighlights(
	db: Database,
	send: PushSender,
	me: ActiveIdentity,
	now: Date,
) {
	// Info aplikasi sudah dikirim sebagai kabar.
	const cards = (await readHighlights(db, me)).filter((card) => !card.kabar);
	const toMessage = (card: (typeof cards)[number]): NotificationMessage => ({
		key: highlightKey(card.id),
		topic: "SOROTAN",
		title: card.judul,
		body: card.isi ?? card.aksi,
		href: card.href,
		galih: POSE[card.id.split(":")[0] ?? ""] ?? "ajak",
	});
	for (const card of cards)
		if (!UNHURRIED.test(card.id))
			await deliver(db, send, me.userId, toMessage(card));
	const calm = cards.filter((card) => UNHURRIED.test(card.id));
	if (!calm.length || jakartaHour(now) < EVENING) return;
	const evening = `sore:${jakartaDate(now)}`;
	const [first] = await claimDeliveries(db, me.userId, [evening]);
	if (!first) return;
	for (const card of calm)
		if (await deliver(db, send, me.userId, toMessage(card))) return;
}

/** Pengingat tugas dan sorotan yang belum dilihat, di luar jam istirahat. */
export async function notifyPersonal(
	db: Database,
	send: PushSender,
	now = new Date(),
) {
	await forgetOldDeliveries(db, now);
	const hour = jakartaHour(now);
	if (hour < DAY_STARTS || hour >= DAY_ENDS) return;
	const [tasks, highlights] = await Promise.all([
		listSubscribers(db, "TUGAS"),
		listSubscribers(db, "SOROTAN"),
	]);
	await forEachUser([...new Set([...tasks, ...highlights])], async (userId) => {
		const me = await readyIdentity(db, userId);
		if (!me) return;
		if (tasks.includes(userId)) await remindTasks(db, send, me, now);
		if (highlights.includes(userId))
			await announceHighlights(db, send, me, now);
	});
}
