import { createHash } from "node:crypto";
import type { ObjectStorage } from "@resora/storage";
import { TRPCError } from "@trpc/server";
import { MAX_INLINE_PHOTO_BYTES } from "./inline-photo.schema";
import { privateDownloadUrl, validateImageBytes } from "./uploaded-image";

// Foto yang sudah dikecilkan di perangkat (paling panjang 800 px) dikirim bersama
// formulirnya sebagai data URL. Foto yang sudah tersimpan cukup dirujuk lewat `id`,
// jadi mengubah formulir tidak mengunggah ulang foto lama.

const DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/;
/** Alamat bertanda tangan yang sama selama 30 menit supaya gambarnya tersimpan di browser. */
const CACHE_WINDOW_SECONDS = 30 * 60;

export type StoredPhoto = {
	key: string;
	width: number;
	height: number;
	contentType: string;
	sizeBytes: number;
};

function invalid(message: string): never {
	throw new TRPCError({ code: "BAD_REQUEST", message });
}

export async function readInlinePhoto(
	dataUrl: string,
	maxBytes = MAX_INLINE_PHOTO_BYTES,
) {
	const [, contentType, base64] = DATA_URL.exec(dataUrl) ?? [];
	if (!contentType || !base64) invalid("FOTO_TIDAK_VALID");
	const bytes = Buffer.from(base64, "base64");
	if (bytes.byteLength > maxBytes) invalid("FOTO_TERLALU_BESAR");
	const image = await validateImageBytes(bytes, contentType, maxBytes).catch(
		() => invalid("FOTO_TIDAK_VALID"),
	);
	return { bytes, ...image };
}

/** Sidik isi foto; foto yang sama selalu menghasilkan kunci yang sama. */
export function photoDigest(dataUrl: string) {
	return createHash("sha256").update(dataUrl).digest("hex").slice(0, 32);
}

export async function storeInlinePhoto(
	storage: ObjectStorage | undefined,
	key: string,
	dataUrl: string,
	maxBytes?: number,
): Promise<StoredPhoto> {
	const { bytes, ...image } = await readInlinePhoto(dataUrl, maxBytes);
	if (!storage)
		throw new TRPCError({
			code: "PRECONDITION_FAILED",
			message: "FOTO_PENYIMPANAN_BELUM_SIAP",
		});
	await storage.putPrivateObject(key, bytes, image.contentType);
	return { key, ...image };
}

/** Objek yatim lebih baik daripada data yang hilang: kegagalan hapus tidak menggagalkan aksinya. */
export async function deletePhotos(
	storage: ObjectStorage | undefined,
	keys: readonly string[],
) {
	if (!storage) return;
	await Promise.all(
		keys.map((key) => storage.deletePrivateObject(key).catch(() => undefined)),
	);
}

export async function photoUrl(
	storage: ObjectStorage | undefined,
	key: string | null,
) {
	return key
		? await privateDownloadUrl(storage, key, {
				cacheWindowSeconds: CACHE_WINDOW_SECONDS,
			})
		: null;
}

/** Bentuk foto yang dipakai layar; foto yang alamatnya gagal dibuat dilewati. */
export async function readPhotos<
	T extends { id: string; key: string; width: number; height: number },
>(storage: ObjectStorage | undefined, photos: readonly T[]) {
	const read = await Promise.all(
		photos.map(async ({ id, key, width, height }) => {
			const url = await photoUrl(storage, key);
			return url ? [{ id, url, rasio: width / height }] : [];
		}),
	);
	return read.flat();
}
