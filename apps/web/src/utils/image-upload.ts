// Shared browser half of the direct-to-object-storage upload flow. The API only
// issues an upload intent and later receives its ID; image bytes go straight to
// the presigned URL. Server-side byte verification still decides acceptance.

export const UPLOAD_IMAGE_TYPES = [
	"image/jpeg",
	"image/png",
	"image/webp",
] as const;
export const UPLOAD_IMAGE_MAX_BYTES = 10 * 1024 * 1024;
const MAX_EDGE = 1600;
const JPEG_QUALITY = 0.82;

/** An upload problem whose message is safe and meant to be shown to the user. */
export class ImageUploadError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "ImageUploadError";
	}
}

export function isUploadableImage(file: Blob) {
	return (
		(UPLOAD_IMAGE_TYPES as readonly string[]).includes(file.type) &&
		file.size > 0 &&
		file.size <= UPLOAD_IMAGE_MAX_BYTES
	);
}

/**
 * Resize to at most 1600 px and re-encode as JPEG on the device. This shrinks the
 * upload and drops EXIF metadata such as GPS position; transparency is flattened
 * onto white so it does not turn black in JPEG.
 */
export async function prepareImageForUpload(
	file: File,
	label = "Foto",
	options: { maxEdge?: number; quality?: number } = {},
) {
	const maxEdge = options.maxEdge ?? MAX_EDGE;
	const quality = options.quality ?? JPEG_QUALITY;
	if (!isUploadableImage(file))
		throw new ImageUploadError(
			`${label} harus berformat JPG, PNG, atau WebP dengan ukuran maksimal 10 MB.`,
		);
	const bitmap = await createImageBitmap(file, {
		imageOrientation: "from-image",
	}).catch(() => {
		throw new ImageUploadError(`${label} tidak bisa dibaca. Pilih file lain.`);
	});
	try {
		const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
		const canvas = document.createElement("canvas");
		canvas.width = Math.max(1, Math.round(bitmap.width * scale));
		canvas.height = Math.max(1, Math.round(bitmap.height * scale));
		const context = canvas.getContext("2d", { alpha: false });
		if (!context)
			throw new ImageUploadError(
				`${label} tidak bisa diproses di browser ini.`,
			);
		context.fillStyle = "white";
		context.fillRect(0, 0, canvas.width, canvas.height);
		context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
		return await new Promise<Blob>((resolve, reject) =>
			canvas.toBlob(
				(blob) =>
					blob
						? resolve(blob)
						: reject(
								new ImageUploadError(
									`${label} tidak bisa dikompresi. Pilih file lain.`,
								),
							),
				"image/jpeg",
				quality,
			),
		);
	} finally {
		bitmap.close();
	}
}

export type PresignedUpload = {
	url: string;
	method: "PUT";
	headers: Record<string, string>;
};

/**
 * PUT bytes directly to object storage. Resolves false on network or HTTP failure.
 * With `onProgress` (0..1, from bytes actually sent) it uses XMLHttpRequest,
 * because fetch() cannot report upload progress.
 */
export async function putToPresignedUrl(
	upload: PresignedUpload,
	body: Blob,
	onProgress?: (fraction: number) => void,
	signal?: AbortSignal,
) {
	if (onProgress && typeof XMLHttpRequest !== "undefined")
		return putWithProgress(upload, body, onProgress, signal);
	const response = await fetch(upload.url, {
		method: upload.method,
		headers: upload.headers,
		body,
	}).catch(() => null);
	return Boolean(response?.ok);
}

function putWithProgress(
	upload: PresignedUpload,
	body: Blob,
	onProgress: (fraction: number) => void,
	signal?: AbortSignal,
) {
	return new Promise<boolean>((resolve) => {
		if (signal?.aborted) return resolve(false);
		const xhr = new XMLHttpRequest();
		// A stalled connection must not leave the queue spinning forever.
		xhr.timeout = 10 * 60 * 1000;
		signal?.addEventListener("abort", () => xhr.abort(), { once: true });
		xhr.open(upload.method, upload.url);
		for (const [name, value] of Object.entries(upload.headers))
			xhr.setRequestHeader(name, value);
		xhr.upload.onprogress = (event) => {
			if (event.lengthComputable && event.total > 0)
				onProgress(event.loaded / event.total);
		};
		xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300);
		xhr.onerror = () => resolve(false);
		xhr.onabort = () => resolve(false);
		xhr.ontimeout = () => resolve(false);
		xhr.send(body);
	});
}
