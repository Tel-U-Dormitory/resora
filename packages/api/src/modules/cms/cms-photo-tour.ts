import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import {
	cmsMedia,
	cmsPhotoTourAudits,
	cmsPhotoTourItems,
	cmsPhotoTours,
	cmsPublicRenditions,
} from "@resora/db/schema/cms";
import type { ObjectStorage } from "@resora/storage";
import { and, asc, eq, isNull } from "drizzle-orm";
import { databaseNow } from "../../utils/database";
import { fail } from "../../utils/errors";
import {
	CMS_PHOTO_TOUR_MIN_AERIAL,
	CMS_PHOTO_TOUR_MIN_CLOSE_UPS,
	type SavePhotoTour,
} from "./cms.contracts";
import {
	editCms,
	editorStamp,
	publicationChange,
	readCms,
	requirePublicStorage,
	STATUS_ON_SCREEN,
	syncAfterCommit,
} from "./cms-editor";
import { assertMediaExists, presentMedia } from "./cms-media";

export const ASRAMA_PHOTO_TOUR_SLUG = "asrama" as const;

export type PublicPhotoTourItemDto = {
	image: {
		url: string;
		alt: string;
		width: number;
		height: number;
	};
	title: string;
	narrative: string;
	focus: string;
	sortOrder: number;
};

export type PublicPhotoTourDto = {
	slug: typeof ASRAMA_PHOTO_TOUR_SLUG;
	aerial: PublicPhotoTourItemDto[];
	closeUps: PublicPhotoTourItemDto[];
};

export function validatePhotoTourPublishReadiness(
	aerialCount: number,
	closeUpsCount: number,
) {
	const missingAerial = Math.max(0, CMS_PHOTO_TOUR_MIN_AERIAL - aerialCount);
	const missingCloseUps = Math.max(
		0,
		CMS_PHOTO_TOUR_MIN_CLOSE_UPS - closeUpsCount,
	);
	return {
		ready: missingAerial === 0 && missingCloseUps === 0,
		missingAerial,
		missingCloseUps,
	};
}

export function projectPublicPhotoTour(
	rows: ReadonlyArray<{
		groupKey: string;
		url: string;
		altText: string;
		width: number;
		height: number;
		title: string;
		narrative: string;
		focus: string;
		sortOrder: number;
	}>,
): PublicPhotoTourDto | null {
	const aerial: PublicPhotoTourItemDto[] = [];
	const closeUps: PublicPhotoTourItemDto[] = [];
	for (const row of rows) {
		const item: PublicPhotoTourItemDto = {
			image: {
				url: row.url,
				alt: row.altText,
				width: row.width,
				height: row.height,
			},
			title: row.title,
			narrative: row.narrative,
			focus: row.focus,
			sortOrder: row.sortOrder,
		};
		if (row.groupKey === "aerial") aerial.push(item);
		else if (row.groupKey === "closeUps") closeUps.push(item);
	}
	aerial.sort((a, b) => a.sortOrder - b.sortOrder);
	closeUps.sort((a, b) => a.sortOrder - b.sortOrder);
	if (
		!validatePhotoTourPublishReadiness(aerial.length, closeUps.length).ready
	) {
		return null;
	}
	return { slug: ASRAMA_PHOTO_TOUR_SLUG, aerial, closeUps };
}

const GROUPS = { udara: "aerial", dekat: "closeUps" } as const;

/** "58% 45%" menjadi [58, 45]. */
const readFocus = (focus: string) =>
	focus.split(" ").map(Number.parseFloat) as [number, number];

export async function readPhotoTour(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
) {
	const { tour, items, stamp } = await readCms(db, identity, async (tx) => {
		const [[tour], items] = await Promise.all([
			tx
				.select()
				.from(cmsPhotoTours)
				.where(eq(cmsPhotoTours.slug, ASRAMA_PHOTO_TOUR_SLUG)),
			tx
				.select({ item: cmsPhotoTourItems, media: cmsMedia })
				.from(cmsPhotoTourItems)
				.innerJoin(cmsMedia, eq(cmsMedia.id, cmsPhotoTourItems.mediaId))
				.where(eq(cmsPhotoTourItems.tourSlug, ASRAMA_PHOTO_TOUR_SLUG))
				.orderBy(asc(cmsPhotoTourItems.sortOrder)),
		]);
		return { tour, items, stamp: await editorStamp(tx, tour ? [tour] : []) };
	});
	const group = (key: (typeof GROUPS)[keyof typeof GROUPS]) =>
		Promise.all(
			items
				.filter(({ item }) => item.groupKey === key)
				.map(async ({ item, media }) => ({
					media: await presentMedia(storage, media),
					alt: item.altText,
					fokus: readFocus(item.focus),
					judul: item.title,
					narasi: item.narrative,
				})),
		);
	return {
		udara: await group(GROUPS.udara),
		dekat: await group(GROUPS.dekat),
		status: STATUS_ON_SCREEN[tour?.status ?? "DRAFT"],
		diubah: tour ? stamp(tour) : null,
	};
}

export async function savePhotoTour(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	{ isi, status }: SavePhotoTour,
) {
	const all = [...isi.udara, ...isi.dekat];
	const published = await editCms(db, identity, async (tx, live) => {
		await assertMediaExists(
			tx,
			all.map((item) => item.media),
			"IMAGE",
		);
		const [tour] = await tx
			.select()
			.from(cmsPhotoTours)
			.where(eq(cmsPhotoTours.slug, ASRAMA_PHOTO_TOUR_SLUG))
			.for("update");
		const now = await databaseNow(tx);
		const change = publicationChange(tour, status, live.userId, now);
		const nextStatus = change.status ?? tour?.status ?? "DRAFT";
		if (nextStatus === "PUBLISHED") {
			requirePublicStorage(storage);
			if (
				!validatePhotoTourPublishReadiness(isi.udara.length, isi.dekat.length)
					.ready ||
				all.some((item) => !item.judul || !item.alt)
			)
				fail("BAD_REQUEST", "TUR_BELUM_LENGKAP");
		}
		const values = {
			...change,
			version: (tour?.version ?? 0) + 1,
			updatedByUserId: live.userId,
			updatedAt: now,
		};
		await tx
			.insert(cmsPhotoTours)
			.values({ slug: ASRAMA_PHOTO_TOUR_SLUG, createdAt: now, ...values })
			.onConflictDoUpdate({ target: cmsPhotoTours.slug, set: values });
		await tx
			.delete(cmsPhotoTourItems)
			.where(eq(cmsPhotoTourItems.tourSlug, ASRAMA_PHOTO_TOUR_SLUG));
		if (all.length)
			await tx.insert(cmsPhotoTourItems).values(
				(["udara", "dekat"] as const).flatMap((group) =>
					isi[group].map((item, sortOrder) => ({
						tourSlug: ASRAMA_PHOTO_TOUR_SLUG,
						groupKey: GROUPS[group],
						mediaId: item.media,
						title: item.judul,
						narrative: item.narasi,
						focus: item.fokus.map((n) => `${n}%`).join(" "),
						altText: item.alt,
						sortOrder,
					})),
				),
			);
		await tx.insert(cmsPhotoTourAudits).values({
			tourSlug: ASRAMA_PHOTO_TOUR_SLUG,
			actorUserId: live.userId,
			action: change.action ?? (tour ? "UPDATED" : "CREATED"),
			beforeState: tour ? { status: tour.status } : null,
			afterState: {
				status: nextStatus,
				aerialCount: isi.udara.length,
				closeUpsCount: isi.dekat.length,
			},
			createdAt: now,
		});
		return nextStatus === "PUBLISHED" || tour?.status === "PUBLISHED";
	});
	if (published) await syncAfterCommit(db, storage);
	return {};
}

export async function getPublishedAsramaPhotoTour(
	db: Database,
	storage: ObjectStorage | undefined,
): Promise<PublicPhotoTourDto | null> {
	if (!storage) return null;
	const [tour] = await db
		.select({ slug: cmsPhotoTours.slug })
		.from(cmsPhotoTours)
		.where(
			and(
				eq(cmsPhotoTours.slug, ASRAMA_PHOTO_TOUR_SLUG),
				eq(cmsPhotoTours.status, "PUBLISHED"),
			),
		);
	if (!tour) return null;
	const rows = await db
		.select({
			groupKey: cmsPhotoTourItems.groupKey,
			altText: cmsPhotoTourItems.altText,
			title: cmsPhotoTourItems.title,
			narrative: cmsPhotoTourItems.narrative,
			focus: cmsPhotoTourItems.focus,
			sortOrder: cmsPhotoTourItems.sortOrder,
			publicObjectKey: cmsPublicRenditions.publicObjectKey,
			width: cmsMedia.width,
			height: cmsMedia.height,
		})
		.from(cmsPhotoTourItems)
		.innerJoin(cmsMedia, eq(cmsMedia.id, cmsPhotoTourItems.mediaId))
		.innerJoin(
			cmsPublicRenditions,
			and(
				eq(cmsPublicRenditions.mediaId, cmsPhotoTourItems.mediaId),
				isNull(cmsPublicRenditions.retiredAt),
			),
		)
		.where(eq(cmsPhotoTourItems.tourSlug, ASRAMA_PHOTO_TOUR_SLUG))
		.orderBy(asc(cmsPhotoTourItems.sortOrder));

	return projectPublicPhotoTour(
		rows.map((row) => ({
			groupKey: row.groupKey,
			url: storage.getPublicObjectUrl(row.publicObjectKey),
			altText: row.altText,
			width: row.width,
			height: row.height,
			title: row.title,
			narrative: row.narrative,
			focus: row.focus,
			sortOrder: row.sortOrder,
		})),
	);
}
