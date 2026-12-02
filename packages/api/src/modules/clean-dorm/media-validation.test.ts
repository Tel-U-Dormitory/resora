import { expect, test } from "bun:test";
import sharp from "sharp";
import { cleanDormMaxMediaBytes } from "./clean-dorm.contracts";
import { validateCleanDormMedia } from "./media-validation";

function makeBox(type: string, payload: Uint8Array) {
	const box = new Uint8Array(8 + payload.length);
	const view = new DataView(box.buffer);
	view.setUint32(0, box.length, false);
	for (let i = 0; i < 4; i++) {
		box[4 + i] = type.charCodeAt(i);
	}
	box.set(payload, 8);
	return box;
}

function concatBytes(...chunks: Uint8Array[]) {
	const total = chunks.reduce((sum, c) => sum + c.length, 0);
	const out = new Uint8Array(total);
	let offset = 0;
	for (const chunk of chunks) {
		out.set(chunk, offset);
		offset += chunk.length;
	}
	return out;
}

function makeIsoVideo(majorBrand: string, compatibleBrand: string) {
	const ftypPayload = new Uint8Array(12);
	for (let i = 0; i < 4; i++) {
		ftypPayload[i] = majorBrand.charCodeAt(i);
		ftypPayload[8 + i] = compatibleBrand.charCodeAt(i);
	}
	const ftyp = makeBox("ftyp", ftypPayload);
	const moov = makeBox("moov", new Uint8Array([0, 0, 0, 1]));
	const mdat = makeBox("mdat", new Uint8Array([1, 2, 3, 4]));
	return concatBytes(ftyp, moov, mdat);
}

function makeWebmVideo(docType = "webm") {
	const docTypeBytes = new TextEncoder().encode(docType);
	const docTypeElement = new Uint8Array(3 + docTypeBytes.length);
	docTypeElement[0] = 0x42;
	docTypeElement[1] = 0x82;
	docTypeElement[2] = 0x80 | docTypeBytes.length;
	docTypeElement.set(docTypeBytes, 3);

	const header = new Uint8Array(5 + docTypeElement.length);
	header[0] = 0x1a;
	header[1] = 0x45;
	header[2] = 0xdf;
	header[3] = 0xa3;
	header[4] = 0x80 | docTypeElement.length;
	header.set(docTypeElement, 5);

	const segment = new Uint8Array([
		0x18, 0x53, 0x80, 0x67, 0x01, 0x00, 0x00, 0x00,
	]);
	return concatBytes(header, segment);
}

test("accepts valid JPEG, PNG, and WebP images and rejects mismatched or corrupt bytes", async () => {
	const raw = {
		create: {
			width: 16,
			height: 12,
			channels: 3 as const,
			background: { r: 240, g: 110, b: 110 },
		},
	};
	const jpeg = new Uint8Array(await sharp(raw).jpeg().toBuffer());
	const png = new Uint8Array(await sharp(raw).png().toBuffer());
	const webp = new Uint8Array(await sharp(raw).webp().toBuffer());

	expect(await validateCleanDormMedia(jpeg, "image/jpeg")).toMatchObject({
		mediaKind: "IMAGE",
		contentType: "image/jpeg",
		width: 16,
		height: 12,
	});
	expect(await validateCleanDormMedia(png, "image/png")).toMatchObject({
		mediaKind: "IMAGE",
		contentType: "image/png",
		width: 16,
		height: 12,
	});
	expect(await validateCleanDormMedia(webp, "image/webp")).toMatchObject({
		mediaKind: "IMAGE",
		contentType: "image/webp",
		width: 16,
		height: 12,
	});

	await expect(validateCleanDormMedia(png, "image/jpeg")).rejects.toThrow(
		"CLEAN_DORM_MEDIA_INVALID",
	);
	await expect(
		validateCleanDormMedia(new Uint8Array([1, 2, 3, 4]), "image/jpeg"),
	).rejects.toThrow("CLEAN_DORM_MEDIA_INVALID");
});

test("accepts valid MP4, MOV, and WebM video containers and rejects spoofed or truncated payloads", async () => {
	const mp4 = makeIsoVideo("isom", "mp42");
	const mov = makeIsoVideo("qt  ", "qt  ");
	const webm = makeWebmVideo("webm");

	expect(await validateCleanDormMedia(mp4, "video/mp4")).toEqual({
		mediaKind: "VIDEO",
		contentType: "video/mp4",
		sizeBytes: mp4.byteLength,
		width: null,
		height: null,
	});
	expect(await validateCleanDormMedia(mov, "video/quicktime")).toEqual({
		mediaKind: "VIDEO",
		contentType: "video/quicktime",
		sizeBytes: mov.byteLength,
		width: null,
		height: null,
	});
	expect(await validateCleanDormMedia(webm, "video/webm")).toEqual({
		mediaKind: "VIDEO",
		contentType: "video/webm",
		sizeBytes: webm.byteLength,
		width: null,
		height: null,
	});

	await expect(validateCleanDormMedia(mov, "video/mp4")).rejects.toThrow(
		"CLEAN_DORM_MEDIA_INVALID",
	);
	await expect(validateCleanDormMedia(mp4, "video/quicktime")).rejects.toThrow(
		"CLEAN_DORM_MEDIA_INVALID",
	);
	await expect(
		validateCleanDormMedia(makeWebmVideo("matroska"), "video/webm"),
	).rejects.toThrow("CLEAN_DORM_MEDIA_INVALID");
	await expect(
		validateCleanDormMedia(mp4.subarray(0, mp4.length - 2), "video/mp4"),
	).rejects.toThrow("CLEAN_DORM_MEDIA_INVALID");
	await expect(
		validateCleanDormMedia(
			new TextEncoder().encode("<html>not a video</html>"),
			"video/mp4",
		),
	).rejects.toThrow("CLEAN_DORM_MEDIA_INVALID");
	await expect(
		validateCleanDormMedia(new Uint8Array(0), "video/mp4"),
	).rejects.toThrow("CLEAN_DORM_MEDIA_INVALID");
	await expect(
		validateCleanDormMedia(
			new Uint8Array(cleanDormMaxMediaBytes + 1),
			"video/mp4",
		),
	).rejects.toThrow("CLEAN_DORM_MEDIA_INVALID");
});
