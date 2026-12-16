import { randomUUID } from "node:crypto";
import type { ObjectStorage } from "@resora/storage";
import { TRPCError } from "@trpc/server";
import sharp from "sharp";

// Shared technical upload pipeline. Owning modules keep their own intent/media
// tables, authorization and error codes; only byte verification lives here.

const formats: Record<string, string> = {
	"image/jpeg": "jpeg",
	"image/png": "png",
	"image/webp": "webp",
};
const maxInputPixels = 40_000_000;
const maxDimension = 12_000;

export class UploadedImageInvalidError extends Error {
	constructor() {
		super("UPLOADED_IMAGE_INVALID");
		this.name = "UploadedImageInvalidError";
	}
}

export type ValidatedImage = {
	sizeBytes: number;
	contentType: string;
	width: number;
	height: number;
};

/** Magic-byte check: the declared MIME type alone is never evidence. */
export function matchesImageSignature(type: string, bytes: Uint8Array) {
	if (type === "image/jpeg")
		return (
			bytes.length >= 3 &&
			bytes[0] === 0xff &&
			bytes[1] === 0xd8 &&
			bytes[2] === 0xff
		);
	if (type === "image/png")
		return (
			bytes.length >= 8 &&
			[137, 80, 78, 71, 13, 10, 26, 10].every(
				(value, index) => bytes[index] === value,
			)
		);
	return (
		type === "image/webp" &&
		bytes.length >= 12 &&
		new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" &&
		new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP"
	);
}

/** Verify actual bytes (signature, format, dimensions, full decode); never re-encodes. */
export async function validateImageBytes(
	input: Uint8Array,
	declaredContentType: string,
	maxBytes: number,
): Promise<ValidatedImage> {
	try {
		if (
			input.byteLength < 1 ||
			input.byteLength > maxBytes ||
			!matchesImageSignature(declaredContentType, input)
		)
			throw new Error("Image signature or size is invalid");
		const image = sharp(input, {
			failOn: "error",
			limitInputPixels: maxInputPixels,
			sequentialRead: true,
		});
		const metadata = await image.metadata();
		if (
			metadata.format !== formats[declaredContentType] ||
			!metadata.width ||
			!metadata.height ||
			metadata.width > maxDimension ||
			metadata.height > maxDimension ||
			(metadata.pages ?? 1) > 1
		)
			throw new Error("Image format does not match declared type");
		// Decode every pixel to reject truncated/corrupt payloads.
		await image.stats();
		return {
			sizeBytes: input.byteLength,
			contentType: declaredContentType,
			width: metadata.width,
			height: metadata.height,
		};
	} catch {
		throw new UploadedImageInvalidError();
	}
}

/**
 * Promote a browser upload from its temporary private key to a canonical key.
 * The browser PUTs bytes directly to object storage and the API only receives
 * the intent ID; the server reads at most `maxBytes` back from storage to verify
 * the content, then storage copies the object internally. The canonical key is
 * never signed for a browser write. On a failed post-copy check the copy is removed.
 */
export async function promoteUploadedImage(
	storage: ObjectStorage,
	input: {
		sourceKey: string;
		targetKey: string;
		contentType: string;
		maxBytes: number;
	},
): Promise<ValidatedImage> {
	const source = await storage.getPrivateObjectMetadata(input.sourceKey);
	if (
		!source?.size ||
		source.size > input.maxBytes ||
		source.contentType !== input.contentType
	)
		throw new UploadedImageInvalidError();
	const original = await storage.getPrivateObjectBytes(
		input.sourceKey,
		input.maxBytes,
	);
	if (
		original.contentType !== input.contentType ||
		original.bytes.byteLength !== source.size
	)
		throw new UploadedImageInvalidError();
	const validated = await validateImageBytes(
		original.bytes,
		input.contentType,
		input.maxBytes,
	);
	await storage.copyPrivateObject(
		input.sourceKey,
		input.targetKey,
		validated.contentType,
	);
	const stored = await storage.getPrivateObjectMetadata(input.targetKey);
	if (
		!stored ||
		stored.size !== validated.sizeBytes ||
		stored.contentType !== validated.contentType
	) {
		await storage.deletePrivateObject(input.targetKey).catch(() => undefined);
		throw new UploadedImageInvalidError();
	}
	return validated;
}

/** Fail closed when object storage is not configured; the caller keeps its own error code. */
export function requireStorage(
	storage: ObjectStorage | undefined,
	unavailableMessage: string,
): ObjectStorage {
	if (!storage)
		throw new TRPCError({
			code: "PRECONDITION_FAILED",
			message: unavailableMessage,
		});
	return storage;
}

export const UPLOAD_INTENT_TTL_MS = 5 * 60 * 1000;

/**
 * Reserve a fresh private staging key and a short-lived signed PUT. The caller
 * stores the returned values in its own upload-intent table inside its transaction.
 */
export async function reserveUploadTarget(
	storage: ObjectStorage,
	input: { keyPrefix: string; contentType: string; now: Date },
) {
	const id = randomUUID();
	const temporaryObjectKey = `${input.keyPrefix}/tmp/${randomUUID()}`;
	const expiresAt = new Date(input.now.getTime() + UPLOAD_INTENT_TTL_MS);
	const upload = await storage.createPrivateUploadUrl(
		temporaryObjectKey,
		input.contentType,
	);
	return { id, temporaryObjectKey, expiresAt, upload };
}

/** Signed read URL for display; a storage outage degrades to no URL, never an error. */
export async function privateDownloadUrl(
	storage: ObjectStorage | undefined,
	key: string,
	options?: { cacheWindowSeconds?: number },
) {
	if (!storage) return null;
	return (
		(
			await storage
				.createPrivateDownloadUrl(key, undefined, options)
				.catch(() => null)
		)?.url ?? null
	);
}
