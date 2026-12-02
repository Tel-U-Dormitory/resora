import { expect, test } from "bun:test";
import type { ObjectStorage } from "@resora/storage";
import sharp from "sharp";
import {
	matchesImageSignature,
	privateDownloadUrl,
	promoteUploadedImage,
	requireStorage,
	reserveUploadTarget,
	UploadedImageInvalidError,
	validateImageBytes,
} from "./uploaded-image";

const limit = 10 * 1024 * 1024;

async function png(width = 4, height = 3) {
	return new Uint8Array(
		await sharp({
			create: { width, height, channels: 3, background: "#aabbcc" },
		})
			.png()
			.toBuffer(),
	);
}

type Stored = { bytes: Uint8Array; contentType: string };

function fakeStorage(objects: Map<string, Stored>, corruptCopy = false) {
	const calls: string[] = [];
	const storage = {
		getPrivateObjectMetadata: async (key: string) => {
			const object = objects.get(key);
			return object
				? {
						size: object.bytes.byteLength,
						contentType: object.contentType,
						etag: undefined,
					}
				: undefined;
		},
		getPrivateObjectBytes: async (key: string) => {
			calls.push(`get:${key}`);
			const object = objects.get(key);
			if (!object) throw new Error("missing");
			return { bytes: object.bytes, contentType: object.contentType };
		},
		copyPrivateObject: async (
			source: string,
			target: string,
			contentType: string,
		) => {
			calls.push(`copy:${source}->${target}`);
			const object = objects.get(source);
			if (!object) throw new Error("missing");
			objects.set(target, {
				bytes: corruptCopy ? object.bytes.slice(1) : object.bytes,
				contentType,
			});
		},
		deletePrivateObject: async (key: string) => {
			calls.push(`delete:${key}`);
			objects.delete(key);
		},
	} as unknown as ObjectStorage;
	return { storage, calls };
}

test("signature check accepts JPEG, PNG and WebP and rejects mismatched content", () => {
	expect(
		matchesImageSignature("image/jpeg", Uint8Array.from([0xff, 0xd8, 0xff])),
	).toBe(true);
	expect(
		matchesImageSignature(
			"image/png",
			Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]),
		),
	).toBe(true);
	expect(
		matchesImageSignature(
			"image/webp",
			new TextEncoder().encode("RIFF1234WEBP"),
		),
	).toBe(true);
	expect(
		matchesImageSignature(
			"image/png",
			new TextEncoder().encode("not an image"),
		),
	).toBe(false);
	expect(
		matchesImageSignature("image/svg+xml", new TextEncoder().encode("<svg/>")),
	).toBe(false);
});

test("validation decodes real bytes without re-encoding them", async () => {
	const input = await png(2000, 1000);
	expect(await validateImageBytes(input, "image/png", limit)).toEqual({
		sizeBytes: input.byteLength,
		contentType: "image/png",
		width: 2000,
		height: 1000,
	});
});

test("validation rejects a mismatched type, malformed bytes and oversize input", async () => {
	const input = await png();
	await expect(validateImageBytes(input, "image/jpeg", limit)).rejects.toThrow(
		UploadedImageInvalidError,
	);
	await expect(
		validateImageBytes(new TextEncoder().encode("<svg/>"), "image/png", limit),
	).rejects.toThrow(UploadedImageInvalidError);
	await expect(
		validateImageBytes(input, "image/png", input.byteLength - 1),
	).rejects.toThrow(UploadedImageInvalidError);
});

test("promotion verifies stored bytes and copies to the canonical key", async () => {
	const objects = new Map([
		["m/tmp/a", { bytes: await png(), contentType: "image/png" }],
	]);
	const { storage, calls } = fakeStorage(objects);
	const result = await promoteUploadedImage(storage, {
		sourceKey: "m/tmp/a",
		targetKey: "m/media/a",
		contentType: "image/png",
		maxBytes: limit,
	});
	expect(result).toMatchObject({
		width: 4,
		height: 3,
		contentType: "image/png",
	});
	expect(objects.has("m/media/a")).toBe(true);
	expect(calls).toEqual(["get:m/tmp/a", "copy:m/tmp/a->m/media/a"]);
});

test("promotion rejects a missing or mistyped upload before reading bytes", async () => {
	const objects = new Map([
		["m/tmp/a", { bytes: await png(), contentType: "image/jpeg" }],
	]);
	const { storage, calls } = fakeStorage(objects);
	for (const sourceKey of ["m/tmp/missing", "m/tmp/a"])
		await expect(
			promoteUploadedImage(storage, {
				sourceKey,
				targetKey: "m/media/a",
				contentType: "image/png",
				maxBytes: limit,
			}),
		).rejects.toThrow(UploadedImageInvalidError);
	expect(calls).toEqual([]);
});

test("promotion removes a copy whose stored metadata does not match", async () => {
	const objects = new Map([
		["m/tmp/a", { bytes: await png(), contentType: "image/png" }],
	]);
	const { storage, calls } = fakeStorage(objects, true);
	await expect(
		promoteUploadedImage(storage, {
			sourceKey: "m/tmp/a",
			targetKey: "m/media/a",
			contentType: "image/png",
			maxBytes: limit,
		}),
	).rejects.toThrow(UploadedImageInvalidError);
	expect(objects.has("m/media/a")).toBe(false);
	expect(calls.at(-1)).toBe("delete:m/media/a");
});

test("requireStorage keeps each module's own error code", () => {
	const storage = {} as ObjectStorage;
	expect(requireStorage(storage, "CMS_STORAGE_UNAVAILABLE")).toBe(storage);
	for (const code of [
		"CMS_STORAGE_UNAVAILABLE",
		"DAILY_LOG_STORAGE_UNAVAILABLE",
		"VIOLATIONS_STORAGE_UNAVAILABLE",
	])
		expect(() => requireStorage(undefined, code)).toThrow(code);
});

test("reserveUploadTarget signs a fresh module-prefixed staging key valid for five minutes", async () => {
	const signed: [string, string][] = [];
	const storage = {
		createPrivateUploadUrl: async (key: string, type: string) => {
			signed.push([key, type]);
			return { url: "https://storage.invalid/put", method: "PUT", headers: {} };
		},
	} as unknown as ObjectStorage;
	const now = new Date("2026-12-02T00:00:00Z");
	const first = await reserveUploadTarget(storage, {
		keyPrefix: "daily-log",
		contentType: "image/jpeg",
		now,
	});
	const second = await reserveUploadTarget(storage, {
		keyPrefix: "daily-log",
		contentType: "image/jpeg",
		now,
	});
	expect(first.temporaryObjectKey).toMatch(/^daily-log\/tmp\/[0-9a-f-]{36}$/);
	expect(first.temporaryObjectKey).not.toBe(second.temporaryObjectKey);
	expect(first.expiresAt.getTime() - now.getTime()).toBe(5 * 60 * 1000);
	expect(signed[0]).toEqual([first.temporaryObjectKey, "image/jpeg"]);
});

test("privateDownloadUrl degrades to null instead of failing the read", async () => {
	expect(await privateDownloadUrl(undefined, "k")).toBeNull();
	const failing = {
		createPrivateDownloadUrl: async () => {
			throw new Error("down");
		},
	} as unknown as ObjectStorage;
	expect(await privateDownloadUrl(failing, "k")).toBeNull();
	const ok = {
		createPrivateDownloadUrl: async () => ({ url: "https://x.invalid/get" }),
	} as unknown as ObjectStorage;
	expect(await privateDownloadUrl(ok, "k")).toBe("https://x.invalid/get");
});
