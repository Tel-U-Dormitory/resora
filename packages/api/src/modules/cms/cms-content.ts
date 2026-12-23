import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	cmsActivityVideos,
	cmsAudits,
	cmsContentMedia,
	cmsContents,
	cmsMedia,
} from "@resora/db/schema/cms";
import type { ObjectStorage } from "@resora/storage";
import { asc, desc, eq, like, or, sql } from "drizzle-orm";
import type { z } from "zod";
import { databaseNow } from "../../utils/database";
import { fail } from "../../utils/errors";
import { getUserDisplayNames } from "../identity/identity.public";
import type {
	CmsCategory,
	ContentType,
	contentIdSchema,
	SaveContent,
	setContentStatusSchema,
} from "./cms.contracts";
import {
	editCms,
	publicationChange,
	readCms,
	requirePublicStorage,
	STATUS_ON_SCREEN,
	syncAfterCommit,
} from "./cms-editor";
import { assertMediaExists, presentMedia } from "./cms-media";

const HISTORY: Record<string, string> = {
	CREATED: "Membuat draf",
	UPDATED: "Mengubah konten",
	PUBLISHED: "Menerbitkan",
	UNPUBLISHED: "Menarik dari website",
};

const typeOf = (row: { section: string; category: string | null }) =>
	(row.section === "EVENT"
		? "KEGIATAN"
		: (row.category ?? "PRESTASI")) as ContentType;

function sectionOf(type: ContentType) {
	if (type === "KEGIATAN") return { section: "EVENT", category: null };
	if (type === "PRESTASI") return { section: "PRESTASI", category: null };
	return { section: "ARTIKEL", category: type satisfies CmsCategory };
}

export async function listContents(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
) {
	const { contents, photos, videos, audits, names } = await readCms(
		db,
		identity,
		async (tx) => {
			const [contents, photos, videos, audits] = await Promise.all([
				tx
					.select()
					.from(cmsContents)
					.orderBy(desc(cmsContents.updatedAt), desc(cmsContents.id)),
				tx
					.select({ item: cmsContentMedia, media: cmsMedia })
					.from(cmsContentMedia)
					.innerJoin(cmsMedia, eq(cmsMedia.id, cmsContentMedia.mediaId))
					.orderBy(asc(cmsContentMedia.position)),
				tx
					.select({ item: cmsActivityVideos, media: cmsMedia })
					.from(cmsActivityVideos)
					.leftJoin(cmsMedia, eq(cmsMedia.id, cmsActivityVideos.mediaId))
					.orderBy(asc(cmsActivityVideos.position)),
				tx
					.select({
						contentId: cmsAudits.contentId,
						action: cmsAudits.action,
						actorUserId: cmsAudits.actorUserId,
						createdAt: cmsAudits.createdAt,
					})
					.from(cmsAudits)
					.orderBy(desc(cmsAudits.createdAt)),
			]);
			return {
				contents,
				photos: Map.groupBy(photos, (row) => row.item.contentId),
				videos: Map.groupBy(videos, (row) => row.item.contentId),
				audits: Map.groupBy(audits, (row) => row.contentId),
				names: await getUserDisplayNames(tx, [
					...contents.map((row) => row.updatedByUserId),
					...audits.map((row) => row.actorUserId),
				]),
			};
		},
	);
	return Promise.all(
		contents.map(async (row) => ({
			id: row.id,
			jenis: typeOf(row),
			slug: row.slug,
			judul: row.title,
			ringkasan: row.summary ?? "",
			isi: row.body,
			mulai: row.startsAt?.toISOString() ?? null,
			status: STATUS_ON_SCREEN[row.status],
			terbitPada: row.firstPublishedAt?.toISOString() ?? null,
			foto: await Promise.all(
				(photos.get(row.id) ?? []).map(async ({ item, media }) => ({
					media: await presentMedia(storage, media),
					alt: item.altText,
				})),
			),
			video: await Promise.all(
				(videos.get(row.id) ?? []).map(async ({ item, media }) => ({
					kode: item.youtubeId,
					media: media && (await presentMedia(storage, media)),
					judul: item.title ?? "",
					ket: item.caption ?? "",
				})),
			),
			diubah: {
				oleh: names.get(row.updatedByUserId) ?? null,
				waktu: row.updatedAt.toISOString(),
			},
			riwayat: (audits.get(row.id) ?? []).map((audit) => ({
				apa: HISTORY[audit.action] ?? audit.action,
				oleh: names.get(audit.actorUserId) ?? null,
				waktu: audit.createdAt.toISOString(),
			})),
		})),
	);
}

export function slugFromTitle(title: string) {
	return (
		title
			.normalize("NFKD")
			.replace(/\p{M}/gu, "")
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.slice(0, 80)
			.replace(/^-+|-+$/g, "") || "konten"
	);
}

async function uniqueSlug(
	tx: DatabaseTransaction,
	title: string,
	contentId: string | undefined,
) {
	await tx.execute(
		sql`SELECT pg_advisory_xact_lock(hashtextextended('cms_content_slug', 0))`,
	);
	const base = slugFromTitle(title);
	const rows = await tx
		.select({ id: cmsContents.id, slug: cmsContents.slug })
		.from(cmsContents)
		.where(or(eq(cmsContents.slug, base), like(cmsContents.slug, `${base}-%`)));
	const taken = new Set(
		rows.filter((row) => row.id !== contentId).map((row) => row.slug),
	);
	let slug = base;
	for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
	return slug;
}

async function lockContent(tx: DatabaseTransaction, id: string) {
	const [content] = await tx
		.select()
		.from(cmsContents)
		.where(eq(cmsContents.id, id))
		.for("update");
	return content ?? fail("NOT_FOUND", "LAPORAN_TIDAK_ADA");
}

async function replaceMedia(
	tx: DatabaseTransaction,
	contentId: string,
	{ foto, video }: Pick<SaveContent, "foto" | "video">,
) {
	await assertMediaExists(
		tx,
		foto.map((item) => item.media),
		"IMAGE",
	);
	await assertMediaExists(
		tx,
		video.flatMap((item) => item.media ?? []),
		"VIDEO",
	);
	await tx
		.delete(cmsContentMedia)
		.where(eq(cmsContentMedia.contentId, contentId));
	await tx
		.delete(cmsActivityVideos)
		.where(eq(cmsActivityVideos.contentId, contentId));
	if (foto.length)
		await tx.insert(cmsContentMedia).values(
			foto.map((item, position) => ({
				contentId,
				mediaId: item.media,
				altText: item.alt,
				position,
			})),
		);
	if (video.length)
		await tx.insert(cmsActivityVideos).values(
			video.map((item, position) => ({
				contentId,
				sourceKind: item.kode ? "YOUTUBE_VIDEO" : "UPLOADED_VIDEO",
				youtubeId: item.kode,
				mediaId: item.media,
				title: item.judul || null,
				caption: item.ket || null,
				position,
			})),
		);
}

export async function saveContent(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	{ id, terbit, ...input }: SaveContent,
) {
	const isEvent = input.jenis === "KEGIATAN";
	const saved = await editCms(db, identity, async (tx, live) => {
		const before = id ? await lockContent(tx, id) : undefined;
		const now = await databaseNow(tx);
		const { action, ...change } = {
			action: undefined,
			...publicationChange(
				before,
				terbit ? "TERBIT" : undefined,
				live.userId,
				now,
			),
		};
		const status = change.status ?? before?.status ?? "DRAFT";
		if (status === "PUBLISHED" && input.foto.length)
			requirePublicStorage(storage);
		const values = {
			...sectionOf(input.jenis),
			...change,
			// Alamat dikunci sejak pertama terbit supaya tautan yang sudah dibagikan tidak putus.
			slug: before?.firstPublishedAt
				? before.slug
				: await uniqueSlug(tx, input.judul, id),
			title: input.judul,
			summary: input.ringkasan || null,
			body: input.isi,
			startsAt: isEvent && input.mulai ? new Date(input.mulai) : null,
			version: (before?.version ?? 0) + 1,
			updatedByUserId: live.userId,
			updatedAt: now,
		};
		const [content] = before
			? await tx
					.update(cmsContents)
					.set(values)
					.where(eq(cmsContents.id, before.id))
					.returning({ id: cmsContents.id })
			: await tx
					.insert(cmsContents)
					.values({ ...values, createdByUserId: live.userId, createdAt: now })
					.returning({ id: cmsContents.id });
		if (!content) throw Error("CMS content save failed");
		await replaceMedia(tx, content.id, {
			foto: input.foto,
			video: isEvent ? input.video : [],
		});
		const audit = {
			contentId: content.id,
			actorUserId: live.userId,
			beforeState: before
				? { status: before.status, title: before.title }
				: null,
			afterState: { status, title: input.judul },
		};
		await tx.insert(cmsAudits).values([
			{ ...audit, action: before ? "UPDATED" : "CREATED", createdAt: now },
			// Satu milidetik kemudian supaya riwayatnya selalu berurutan.
			...(action
				? [{ ...audit, action, createdAt: new Date(now.getTime() + 1) }]
				: []),
		]);
		return { id: content.id, isPublic: status === "PUBLISHED" };
	});
	if (saved.isPublic) await syncAfterCommit(db, storage);
	return { id: saved.id };
}

export async function setContentStatus(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	{ id, status }: z.infer<typeof setContentStatusSchema>,
) {
	if (status === "TERBIT") requirePublicStorage(storage);
	await editCms(db, identity, async (tx, live) => {
		const content = await lockContent(tx, id);
		const now = await databaseNow(tx);
		const change = publicationChange(content, status, live.userId, now);
		if (!change.action) fail("CONFLICT", "LAPORAN_BERUBAH");
		const { action, ...values } = change;
		await tx
			.update(cmsContents)
			.set({
				...values,
				version: content.version + 1,
				updatedByUserId: live.userId,
				updatedAt: now,
			})
			.where(eq(cmsContents.id, id));
		await tx.insert(cmsAudits).values({
			contentId: id,
			actorUserId: live.userId,
			action,
			beforeState: { status: content.status },
			afterState: { status: values.status },
			createdAt: now,
		});
	});
	await syncAfterCommit(db, storage);
	return {};
}

/** Riwayatnya ikut terhapus; foto dan videonya tetap ada di galeri. */
export async function deleteContent(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	{ id }: z.infer<typeof contentIdSchema>,
) {
	await editCms(db, identity, async (tx) => {
		await lockContent(tx, id);
		await tx.delete(cmsContentMedia).where(eq(cmsContentMedia.contentId, id));
		await tx
			.delete(cmsActivityVideos)
			.where(eq(cmsActivityVideos.contentId, id));
		await tx.delete(cmsAudits).where(eq(cmsAudits.contentId, id));
		await tx.delete(cmsContents).where(eq(cmsContents.id, id));
	});
	await syncAfterCommit(db, storage);
	return {};
}
