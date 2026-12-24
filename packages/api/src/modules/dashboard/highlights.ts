import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import { jakartaDate } from "../../utils/date";
import { readLatestPublishedAspiration } from "../aspiration/aspiration.public";
import { readLatestExcuseDecision } from "../attendance/attendance.public";
import { readLatestSystemNotice } from "../broadcast/broadcast.public";
import { readLatestMembership } from "../committee/committee.public";
import { readTrendingPost } from "../daily-log/daily-log.public";
import { ownMembership } from "../dt/dt.public";
import {
	canAccessDailyLog,
	canAccessPersonalSr,
	canSubmitAspiration,
} from "../identity/identity.public";
import {
	readLatestOwnResult,
	readOwnFeedbackCount,
} from "../penilaian/penilaian.public";
import type { Highlight } from "./dashboard.contracts";

type Rule = (
	db: Database,
	me: ActiveIdentity,
) => Promise<Highlight | null | undefined>;

const TRENDING_LIKES = 5;
const LAST_DAYS_ON_DUTY = 14;

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);

/** Tiap aturan memeriksa satu kabar di luar tugas. Menambah sorotan berarti menambah satu aturan di sini. */
const RULES: Rule[] = [
	async function resultPublished(db, me) {
		if (!canAccessPersonalSr(me)) return null;
		const period = await readLatestOwnResult(db, me.userId, daysAgo(90));
		return (
			period && {
				id: `nilai:${period.id}:${period.finalizedAt.toISOString()}`,
				bobot: 100,
				nada: "gold",
				gambar: "/assets/tile-penilaian.svg",
				judul: "Jeng jeng! Nilaimu keluar",
				isi: `Hasil ${period.name} sudah final. Tarik napas, lalu intip nilainya.`,
				aksi: "Lihat nilai",
				href: `/penilaian?tab=saya&periode=${period.id}`,
			}
		);
	},
	async function excuseDecided(db, me) {
		const excuse = await readLatestExcuseDecision(db, me.userId, daysAgo(7));
		return (
			excuse && {
				id: `izin:${excuse.id}:${excuse.reviewedAt.toISOString()}`,
				bobot: excuse.rejected ? 90 : 70,
				nada: excuse.rejected ? "dark" : "mint",
				gambar: "/assets/tile-dokumen.svg",
				judul: excuse.rejected ? "Izinmu ditolak" : "Izinmu disetujui",
				isi: excuse.eventTitle,
				aksi: "Lihat riwayat",
				href: "/kegiatan?segmen=riwayat",
			}
		);
	},
	async function dutyEnding(db, me) {
		if (me.actor !== "DT") return null;
		const member = await ownMembership(db, me);
		if (member?.keadaan !== "AKTIF" || member.sisaHari > LAST_DAYS_ON_DUTY)
			return null;
		return {
			id: `masa:${member.akhir}`,
			bobot: 85,
			nada: "dark",
			gambar: "/assets/tile-jadwal.svg",
			judul: member.sisaHari
				? `Masa tugasmu tinggal ${member.sisaHari} hari`
				: "Hari terakhirmu bertugas",
			isi: "Setelah itu akunmu nggak bisa masuk lagi. Makasih sudah menjaga asrama!",
			aksi: "Lihat keanggotaan",
			href: "/dt",
		};
	},
	async function newFeedback(db, me) {
		if (!canAccessPersonalSr(me)) return null;
		// Yang sudah final dikabarkan lewat kartu nilai.
		const feedback = await readOwnFeedbackCount(db, me.userId, daysAgo(60));
		return (
			feedback && {
				id: `feedback:${feedback.id}:${feedback.total}`,
				bobot: 80,
				nada: "mint",
				gambar: "/assets/tile-formulir.svg",
				judul: `${feedback.total} feedback untukmu`,
				isi: `Ada pesan dari rekanmu di ${feedback.name}. Tanpa nama, jangan ditebak-tebak, ya.`,
				aksi: "Baca feedback",
				href: `/penilaian?tab=saya&periode=${feedback.id}`,
			}
		);
	},
	async function joinedCommittee(db, me) {
		const committee = await readLatestMembership(db, me.userId, daysAgo(14));
		return (
			committee && {
				id: `panitia:${committee.id}`,
				bobot: 75,
				nada: "mint",
				gambar: "/assets/tile-jabatan.svg",
				judul: "Selamat, kamu jadi panitia!",
				isi: committee.name,
				aksi: "Lihat kegiatan",
				href: "/kegiatan",
			}
		);
	},
	async function systemNotice(db) {
		const notice = await readLatestSystemNotice(db, daysAgo(7));
		return (
			notice && {
				id: `kabar:${notice.id}`,
				kabar: notice.id,
				bobot: 60,
				nada: "dark",
				gambar: "/assets/tile-spotlight.svg",
				judul: "Info aplikasi",
				isi: notice.title,
				aksi: "Baca",
				href: `/pengumuman/${notice.id}`,
			}
		);
	},
	async function aspirationAnswered(db, me) {
		if (!canSubmitAspiration(me)) return null;
		const answer = await readLatestPublishedAspiration(db, daysAgo(14));
		return (
			answer && {
				id: `aspirasi:${answer.id}:${jakartaDate(answer.publishedAt)}`,
				bobot: 45,
				nada: "mint",
				gambar: "/assets/tile-tugas.svg",
				judul: "Aspirasi penghuni ditanggapi",
				isi: answer.body,
				aksi: "Baca tanggapan",
				href: `/aspirasi/${answer.id}`,
			}
		);
	},
	async function trendingPost(db, me) {
		if (!canAccessDailyLog(me)) return null;
		const post = await readTrendingPost(
			db,
			me.userId,
			daysAgo(3),
			TRENDING_LIKES,
		);
		return (
			post && {
				id: `momen:${post.id}`,
				bobot: 35,
				nada: "mint",
				gambar: "/assets/tile-galeri.svg",
				judul: "Lagi ramai di inDorm",
				isi: `${post.likes} orang suka postingan ${post.author}. Kamu sudah lihat?`,
				aksi: "Lihat momen",
				href: `/berita-acara/${post.id}`,
			}
		);
	},
];

/** Satu aturan yang gagal tidak menjatuhkan kartu lain. */
export async function readHighlights(db: Database, me: ActiveIdentity) {
	const cards = await Promise.all(
		RULES.map(async (rule) => {
			try {
				return await rule(db, me);
			} catch (error) {
				console.error("Sorotan gagal dimuat", rule.name, error);
				return null;
			}
		}),
	);
	return cards
		.filter((card) => card != null)
		.sort((left, right) => right.bobot - left.bobot);
}
