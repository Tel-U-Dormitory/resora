import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	cmsMedia,
	cmsPhotoTourAudits,
	cmsPhotoTourItems,
	cmsPhotoTours,
	cmsPublicRenditions,
} from "@resora/db/schema/cms";
import type { ObjectStorage } from "@resora/storage";
import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import type { z } from "zod";
import { databaseNow } from "../../utils/database";
import { privateDownloadUrl } from "../../utils/uploaded-image";
import {
	canManageCms,
	getLiveOperationalIdentity,
	getUserDisplayNames,
} from "../identity/identity.public";
import {
	CMS_PHOTO_TOUR_MIN_AERIAL,
	CMS_PHOTO_TOUR_MIN_CLOSE_UPS,
	type CmsStatus,
	type cmsPhotoTourTransitionSchema,
	type cmsSavePhotoTourSchema,
} from "./cms.contracts";
import {
	CMS_PREVIEW_URL,
	pendingMediaSyncCount,
	syncPublicMedia,
} from "./cms-media-sync";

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

// Exact 8 approved local photo tour assets from landing-page-asrama/src/features/site-content/story.ts.
// Unused dekat-1.jpeg and dekat-4.jpeg are intentionally excluded.
export const DEFAULT_ASRAMA_PHOTO_TOUR_BOOTSTRAP: ReadonlyArray<{
	groupKey: "aerial" | "closeUps";
	filename: string;
	sha256Prefix: string;
	altText: string;
	focus: string;
	title: string;
	narrative: string;
	sortOrder: number;
}> = [
	{
		groupKey: "aerial",
		filename: "udara-1.jpg",
		sha256Prefix: "d89eb312ec57b97b",
		altText:
			"Foto udara deretan gedung hunian merah putih Telkom University Dormitory di antara pepohonan dan lapangan",
		focus: "58% 45%",
		title: "Asrama dari udara",
		narrative:
			"Dari atas, kamu bisa melihat deretan gedung merah putih, lapangan, dan pepohonan di sekelilingnya.",
		sortOrder: 0,
	},
	{
		groupKey: "aerial",
		filename: "udara-4.jpg",
		sha256Prefix: "8b47bb9bfc00dbff",
		altText: "Foto udara gedung hunian dan jalan yang dinaungi pohon rindang",
		focus: "40% 50%",
		title: "Jalan di bawah pepohonan",
		narrative:
			"Di sela gedung, jalan dan area parkir berada di bawah naungan pohon-pohon besar.",
		sortOrder: 1,
	},
	{
		groupKey: "aerial",
		filename: "udara-2.jpg",
		sha256Prefix: "4b4ae33bbe5bb4b9",
		altText: "Foto udara deretan gedung hunian dengan menara kaca di kejauhan",
		focus: "62% 50%",
		title: "Dari satu blok ke blok lain",
		narrative:
			"Ikuti jalur di antara gedung-gedung hunian. Dari sudut ini, kelihatan bagaimana blok-bloknya terhubung.",
		sortOrder: 2,
	},
	{
		groupKey: "aerial",
		filename: "udara-3.jpg",
		sha256Prefix: "f613dd3bc5523d68",
		altText:
			"Foto udara kawasan asrama dengan menara kaca di tengah kabut tipis",
		focus: "52% 50%",
		title: "Menara di balik kabut",
		narrative:
			"Di balik atap-atap asrama, menara kaca masih terlihat meski kabut tipis menutupi kawasan.",
		sortOrder: 3,
	},
	{
		groupKey: "closeUps",
		filename: "dekat-1.jpg",
		sha256Prefix: "5cac0fbaf58efee5",
		altText: "Jalur pejalan kaki berpaving di antara gedung hunian saat senja",
		focus: "50% 60%",
		title: "Jalur pejalan kaki",
		narrative: "",
		sortOrder: 0,
	},
	{
		groupKey: "closeUps",
		filename: "dekat-2.jpg",
		sha256Prefix: "e5b44946f4ec17d0",
		altText: "Pohon berbunga ungu di depan gedung hunian dengan tangga merah",
		focus: "50% 40%",
		title: "Pohon berbunga di depan hunian",
		narrative: "",
		sortOrder: 1,
	},
	{
		groupKey: "closeUps",
		filename: "dekat-3.jpg",
		sha256Prefix: "17d512d54a13f053",
		altText:
			"Jalan sepanjang gedung hunian dengan langit biru dan menara di kejauhan",
		focus: "50% 58%",
		title: "Jalan di sepanjang gedung",
		narrative: "",
		sortOrder: 2,
	},
	{
		groupKey: "closeUps",
		filename: "dekat-4.jpg",
		sha256Prefix: "2c5b6ebe99033b86",
		altText:
			"Pemandangan senja dari lantai atas ke arah gedung hunian dan pepohonan",
		focus: "50% 40%",
		title: "Senja dari lantai atas",
		narrative: "",
		sortOrder: 3,
	},
];

export function bootstrapPrivateObjectKey(
	sha256Prefix: string,
	filename: string,
) {
	return `cms/bootstrap/asrama/${sha256Prefix}-${filename}`;
}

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

function precheck(identity: ActiveIdentity) {
	if (!canManageCms(identity)) {
		throw new TRPCError({ code: "FORBIDDEN", message: "CMS_ACCESS_DENIED" });
	}
}

async function requireLiveEditor(
	tx: DatabaseTransaction,
	identity: ActiveIdentity,
) {
	const live = await getLiveOperationalIdentity(tx, identity.userId);
	if (!live || !canManageCms(live)) {
		throw new TRPCError({ code: "FORBIDDEN", message: "CMS_ACCESS_DENIED" });
	}
	return live;
}

async function assertAllMediaExist(
	tx: DatabaseTransaction,
	mediaIds: readonly string[],
) {
	const unique = [...new Set(mediaIds)];
	if (!unique.length) return;
	const rows = await tx
		.select({ id: cmsMedia.id })
		.from(cmsMedia)
		.where(inArray(cmsMedia.id, unique));
	const found = new Set(rows.map((row) => row.id));
	for (const id of unique) {
		if (!found.has(id)) {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "CMS_MEDIA_NOT_ATTACHABLE",
			});
		}
	}
}

async function syncAfterCommit(
	db: Database,
	storage: ObjectStorage | undefined,
) {
	try {
		return await syncPublicMedia(db, storage);
	} catch {
		return { pendingPublish: -1, pendingWithdrawal: -1, failed: true };
	}
}

export async function getCmsPhotoTourDetail(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
) {
	precheck(identity);
	const data = await db.transaction(async (tx) => {
		await requireLiveEditor(tx, identity);
		const [tour] = await tx
			.select()
			.from(cmsPhotoTours)
			.where(eq(cmsPhotoTours.slug, ASRAMA_PHOTO_TOUR_SLUG));
		const itemRows = tour
			? await tx
					.select({
						id: cmsPhotoTourItems.id,
						groupKey: cmsPhotoTourItems.groupKey,
						mediaId: cmsPhotoTourItems.mediaId,
						title: cmsPhotoTourItems.title,
						narrative: cmsPhotoTourItems.narrative,
						focus: cmsPhotoTourItems.focus,
						altText: cmsPhotoTourItems.altText,
						sortOrder: cmsPhotoTourItems.sortOrder,
						privateObjectKey: cmsMedia.privateObjectKey,
						width: cmsMedia.width,
						height: cmsMedia.height,
					})
					.from(cmsPhotoTourItems)
					.innerJoin(cmsMedia, eq(cmsMedia.id, cmsPhotoTourItems.mediaId))
					.where(eq(cmsPhotoTourItems.tourSlug, ASRAMA_PHOTO_TOUR_SLUG))
					.orderBy(asc(cmsPhotoTourItems.sortOrder))
			: [];
		const audits = tour
			? await tx
					.select({
						id: cmsPhotoTourAudits.id,
						action: cmsPhotoTourAudits.action,
						actorUserId: cmsPhotoTourAudits.actorUserId,
						createdAt: cmsPhotoTourAudits.createdAt,
					})
					.from(cmsPhotoTourAudits)
					.where(eq(cmsPhotoTourAudits.tourSlug, ASRAMA_PHOTO_TOUR_SLUG))
					.orderBy(desc(cmsPhotoTourAudits.createdAt))
					.limit(20)
			: [];
		const userIds = [
			...(tour ? [tour.updatedByUserId] : []),
			...(tour?.publishedByUserId ? [tour.publishedByUserId] : []),
			...audits.map((a) => a.actorUserId),
		];
		const names = userIds.length
			? await getUserDisplayNames(tx, userIds)
			: new Map<string, string>();
		const pendingMediaSync = await pendingMediaSyncCount(tx);
		return { tour, itemRows, audits, names, pendingMediaSync };
	});

	const itemsWithPreview = await Promise.all(
		data.itemRows.map(async ({ privateObjectKey, ...item }) => ({
			...item,
			previewUrl: await privateDownloadUrl(
				storage,
				privateObjectKey,
				CMS_PREVIEW_URL,
			),
		})),
	);
	const aerial = itemsWithPreview.filter((item) => item.groupKey === "aerial");
	const closeUps = itemsWithPreview.filter(
		(item) => item.groupKey === "closeUps",
	);
	return {
		slug: ASRAMA_PHOTO_TOUR_SLUG,
		status: (data.tour?.status ?? "DRAFT") as CmsStatus,
		version: data.tour?.version ?? 0,
		updatedAt: data.tour?.updatedAt ?? null,
		publishedAt: data.tour?.publishedAt ?? null,
		unpublishedAt: data.tour?.unpublishedAt ?? null,
		updatedByName: data.tour
			? (data.names.get(data.tour.updatedByUserId) ?? null)
			: null,
		aerial,
		closeUps,
		readiness: validatePhotoTourPublishReadiness(
			aerial.length,
			closeUps.length,
		),
		pendingMediaSync: data.pendingMediaSync,
		storageAvailable: Boolean(storage),
		audits: data.audits.map((audit) => ({
			id: audit.id,
			action: audit.action,
			actorName: data.names.get(audit.actorUserId) ?? null,
			createdAt: audit.createdAt,
		})),
	};
}

export async function saveCmsPhotoTour(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsSavePhotoTourSchema>,
) {
	precheck(identity);
	const result = await db.transaction(async (tx) => {
		const live = await requireLiveEditor(tx, identity);
		const allMediaIds = [
			...input.aerial.map((item) => item.mediaId),
			...input.closeUps.map((item) => item.mediaId),
		];
		await assertAllMediaExist(tx, allMediaIds);
		const [existing] = await tx
			.select()
			.from(cmsPhotoTours)
			.where(eq(cmsPhotoTours.slug, ASRAMA_PHOTO_TOUR_SLUG))
			.for("update");
		const now = await databaseNow(tx);

		if (existing?.status === "PUBLISHED") {
			if (
				!validatePhotoTourPublishReadiness(
					input.aerial.length,
					input.closeUps.length,
				).ready
			) {
				throw new TRPCError({
					code: "BAD_REQUEST",
					message: "CMS_PHOTO_TOUR_MINIMUM_REQUIRED",
				});
			}
			if (!storage) {
				throw new TRPCError({
					code: "PRECONDITION_FAILED",
					message: "CMS_STORAGE_UNAVAILABLE",
				});
			}
		}

		let nextVersion = 1;
		let action: "CREATED" | "UPDATED" = "CREATED";
		let status: CmsStatus = "DRAFT";
		if (!existing) {
			if (input.expectedVersion !== 0) {
				throw new TRPCError({
					code: "CONFLICT",
					message: "CMS_VERSION_CONFLICT",
				});
			}
			await tx.insert(cmsPhotoTours).values({
				slug: ASRAMA_PHOTO_TOUR_SLUG,
				status: "DRAFT",
				version: 1,
				updatedByUserId: live.userId,
				createdAt: now,
				updatedAt: now,
			});
		} else {
			if (existing.version !== input.expectedVersion) {
				throw new TRPCError({
					code: "CONFLICT",
					message: "CMS_VERSION_CONFLICT",
				});
			}
			nextVersion = existing.version + 1;
			action = "UPDATED";
			status = existing.status as CmsStatus;
			await tx
				.update(cmsPhotoTours)
				.set({
					version: nextVersion,
					updatedByUserId: live.userId,
					updatedAt: now,
				})
				.where(eq(cmsPhotoTours.slug, ASRAMA_PHOTO_TOUR_SLUG));
		}

		await tx
			.delete(cmsPhotoTourItems)
			.where(eq(cmsPhotoTourItems.tourSlug, ASRAMA_PHOTO_TOUR_SLUG));
		const rowsToInsert = [
			...input.aerial.map((item, sortOrder) => ({
				tourSlug: ASRAMA_PHOTO_TOUR_SLUG,
				groupKey: "aerial" as const,
				mediaId: item.mediaId,
				title: item.title,
				narrative: item.narrative,
				focus: item.focus,
				altText: item.altText,
				sortOrder,
			})),
			...input.closeUps.map((item, sortOrder) => ({
				tourSlug: ASRAMA_PHOTO_TOUR_SLUG,
				groupKey: "closeUps" as const,
				mediaId: item.mediaId,
				title: item.title,
				narrative: item.narrative,
				focus: item.focus,
				altText: item.altText,
				sortOrder,
			})),
		];
		if (rowsToInsert.length) {
			await tx.insert(cmsPhotoTourItems).values(rowsToInsert);
		}
		await tx.insert(cmsPhotoTourAudits).values({
			tourSlug: ASRAMA_PHOTO_TOUR_SLUG,
			actorUserId: live.userId,
			action,
			beforeState: existing ? { version: existing.version, status } : null,
			afterState: {
				version: nextVersion,
				status,
				aerialCount: input.aerial.length,
				closeUpsCount: input.closeUps.length,
			},
			createdAt: now,
		});
		return { version: nextVersion, status };
	});

	const mediaSync =
		result.status === "PUBLISHED" ? await syncAfterCommit(db, storage) : null;
	return {
		slug: ASRAMA_PHOTO_TOUR_SLUG,
		version: result.version,
		mediaSync,
	};
}

export async function publishCmsPhotoTour(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsPhotoTourTransitionSchema>,
) {
	precheck(identity);
	const version = await db.transaction(async (tx) => {
		const live = await requireLiveEditor(tx, identity);
		const [tour] = await tx
			.select()
			.from(cmsPhotoTours)
			.where(eq(cmsPhotoTours.slug, ASRAMA_PHOTO_TOUR_SLUG))
			.for("update");
		if (!tour) {
			throw new TRPCError({
				code: "NOT_FOUND",
				message: "CMS_CONTENT_NOT_FOUND",
			});
		}
		if (tour.version !== input.expectedVersion) {
			throw new TRPCError({
				code: "CONFLICT",
				message: "CMS_VERSION_CONFLICT",
			});
		}
		if (tour.status === "PUBLISHED") {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "CMS_TRANSITION_INVALID",
			});
		}
		if (!storage) {
			throw new TRPCError({
				code: "PRECONDITION_FAILED",
				message: "CMS_STORAGE_UNAVAILABLE",
			});
		}
		const items = await tx
			.select({ groupKey: cmsPhotoTourItems.groupKey })
			.from(cmsPhotoTourItems)
			.where(eq(cmsPhotoTourItems.tourSlug, ASRAMA_PHOTO_TOUR_SLUG));
		const aerialCount = items.filter((i) => i.groupKey === "aerial").length;
		const closeUpsCount = items.filter((i) => i.groupKey === "closeUps").length;
		if (!validatePhotoTourPublishReadiness(aerialCount, closeUpsCount).ready) {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "CMS_PHOTO_TOUR_MINIMUM_REQUIRED",
			});
		}
		const now = await databaseNow(tx);
		const nextVersion = tour.version + 1;
		await tx
			.update(cmsPhotoTours)
			.set({
				status: "PUBLISHED",
				publishedAt: now,
				publishedByUserId: live.userId,
				firstPublishedAt: tour.firstPublishedAt ?? now,
				updatedByUserId: live.userId,
				updatedAt: now,
				version: nextVersion,
			})
			.where(eq(cmsPhotoTours.slug, ASRAMA_PHOTO_TOUR_SLUG));
		await tx.insert(cmsPhotoTourAudits).values({
			tourSlug: ASRAMA_PHOTO_TOUR_SLUG,
			actorUserId: live.userId,
			action: "PUBLISHED",
			beforeState: { status: tour.status },
			afterState: { status: "PUBLISHED", aerialCount, closeUpsCount },
			createdAt: now,
		});
		return nextVersion;
	});
	return {
		slug: ASRAMA_PHOTO_TOUR_SLUG,
		version,
		mediaSync: await syncAfterCommit(db, storage),
	};
}

export async function unpublishCmsPhotoTour(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsPhotoTourTransitionSchema>,
) {
	precheck(identity);
	const version = await db.transaction(async (tx) => {
		const live = await requireLiveEditor(tx, identity);
		const [tour] = await tx
			.select()
			.from(cmsPhotoTours)
			.where(eq(cmsPhotoTours.slug, ASRAMA_PHOTO_TOUR_SLUG))
			.for("update");
		if (!tour) {
			throw new TRPCError({
				code: "NOT_FOUND",
				message: "CMS_CONTENT_NOT_FOUND",
			});
		}
		if (tour.version !== input.expectedVersion) {
			throw new TRPCError({
				code: "CONFLICT",
				message: "CMS_VERSION_CONFLICT",
			});
		}
		if (tour.status !== "PUBLISHED") {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "CMS_TRANSITION_INVALID",
			});
		}
		const now = await databaseNow(tx);
		const nextVersion = tour.version + 1;
		await tx
			.update(cmsPhotoTours)
			.set({
				status: "UNPUBLISHED",
				unpublishedAt: now,
				updatedByUserId: live.userId,
				updatedAt: now,
				version: nextVersion,
			})
			.where(eq(cmsPhotoTours.slug, ASRAMA_PHOTO_TOUR_SLUG));
		await tx.insert(cmsPhotoTourAudits).values({
			tourSlug: ASRAMA_PHOTO_TOUR_SLUG,
			actorUserId: live.userId,
			action: "UNPUBLISHED",
			beforeState: { status: "PUBLISHED" },
			afterState: { status: "UNPUBLISHED" },
			createdAt: now,
		});
		return nextVersion;
	});
	return {
		slug: ASRAMA_PHOTO_TOUR_SLUG,
		version,
		mediaSync: await syncAfterCommit(db, storage),
	};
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
