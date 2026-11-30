import sharp from "sharp";
import { CMS_MAX_IMAGE_BYTES } from "./cms.contracts";

const expectedFormats: Record<string, string> = {
	"image/jpeg": "jpeg",
	"image/png": "png",
	"image/webp": "webp",
};

export function matchesCmsImageSignature(type: string, bytes: Uint8Array) {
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

// Verifies actual bytes, not the browser's declared MIME/filename.
export async function validateCmsImage(
	input: Uint8Array,
	declaredContentType: string,
) {
	try {
		if (
			input.byteLength < 1 ||
			input.byteLength > CMS_MAX_IMAGE_BYTES ||
			!matchesCmsImageSignature(declaredContentType, input)
		)
			throw new Error("Image signature or size is invalid");
		const image = sharp(input, {
			failOn: "error",
			limitInputPixels: 40_000_000,
			sequentialRead: true,
		});
		const metadata = await image.metadata();
		if (
			metadata.format !== expectedFormats[declaredContentType] ||
			!metadata.width ||
			!metadata.height ||
			metadata.width > 12_000 ||
			metadata.height > 12_000 ||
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
		throw new Error("CMS_IMAGE_INVALID");
	}
}
