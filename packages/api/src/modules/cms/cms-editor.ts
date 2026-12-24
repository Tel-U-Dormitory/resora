import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import type { ObjectStorage } from "@resora/storage";
import { requireStorage } from "../../utils/uploaded-image";
import {
	authorizedTransaction,
	canManageCms,
	getUserDisplayNames,
} from "../identity/identity.public";
import { syncPublicMedia } from "./cms-media-sync";

export const STATUS_ON_SCREEN: Record<string, "DRAF" | "TERBIT" | "DITARIK"> = {
	DRAFT: "DRAF",
	PUBLISHED: "TERBIT",
	UNPUBLISHED: "DITARIK",
};

type Run<T> = (tx: DatabaseTransaction, live: ActiveIdentity) => Promise<T>;

export const readCms = <T>(
	db: Database,
	identity: ActiveIdentity,
	run: Run<T>,
) => authorizedTransaction(db, identity.userId, canManageCms, run);

export const editCms = <T>(
	db: Database,
	identity: ActiveIdentity,
	run: Run<T>,
) =>
	authorizedTransaction(db, identity.userId, canManageCms, run, {
		write: true,
	});

/** Kolom yang berubah saat isi diterbitkan atau ditarik; kosong bila statusnya tetap. */
export function publicationChange(
	current: { status: string; firstPublishedAt: Date | null } | undefined,
	target: "TERBIT" | "DITARIK" | undefined,
	userId: string,
	now: Date,
) {
	if (target === "TERBIT" && current?.status !== "PUBLISHED")
		return {
			action: "PUBLISHED",
			status: "PUBLISHED",
			publishedAt: now,
			publishedByUserId: userId,
			firstPublishedAt: current?.firstPublishedAt ?? now,
		} as const;
	if (target === "DITARIK" && current?.status === "PUBLISHED")
		return {
			action: "UNPUBLISHED",
			status: "UNPUBLISHED",
			unpublishedAt: now,
		} as const;
	return {};
}

/** Pembaca "terakhir diubah oleh siapa dan kapan" untuk baris-baris ini. */
export async function editorStamp(
	tx: DatabaseTransaction,
	rows: readonly { updatedByUserId: string }[],
) {
	const names = await getUserDisplayNames(
		tx,
		rows.map((row) => row.updatedByUserId),
	);
	return (row: { updatedByUserId: string; updatedAt: Date }) => ({
		oleh: names.get(row.updatedByUserId) ?? null,
		waktu: row.updatedAt.toISOString(),
	});
}

export const requirePublicStorage = (storage: ObjectStorage | undefined) =>
	requireStorage(storage, "FOTO_PENYIMPANAN_BELUM_SIAP");

/**
 * Menyamakan salinan publik setelah perubahan tersimpan. Kegagalan penyimpanan tidak
 * membatalkan keputusan editor; sisanya dikerjakan pada penyimpanan berikutnya.
 */
export async function syncAfterCommit(
	db: Database,
	storage: ObjectStorage | undefined,
) {
	await syncPublicMedia(db, storage).catch(() =>
		console.error("CMS_MEDIA_SYNC_FAILED"),
	);
}
