import { afterEach, expect, test } from "bun:test";
import {
	ImageUploadError,
	isUploadableImage,
	prepareImageForUpload,
	putToPresignedUrl,
	UPLOAD_IMAGE_MAX_BYTES,
} from "./image-upload";

const originalFetch = globalThis.fetch;
afterEach(() => {
	globalThis.fetch = originalFetch;
});

const upload = {
	url: "https://storage.invalid/tmp/key",
	method: "PUT" as const,
	headers: { "content-type": "image/jpeg", "if-none-match": "*" },
};

test("only JPEG, PNG and WebP within 10 MB are uploadable", () => {
	expect(isUploadableImage(new Blob(["x"], { type: "image/png" }))).toBe(true);
	expect(isUploadableImage(new Blob(["x"], { type: "image/svg+xml" }))).toBe(
		false,
	);
	expect(isUploadableImage(new Blob([], { type: "image/jpeg" }))).toBe(false);
	expect(
		isUploadableImage(
			new Blob([new Uint8Array(UPLOAD_IMAGE_MAX_BYTES + 1)], {
				type: "image/webp",
			}),
		),
	).toBe(false);
});

test("an unsupported file is rejected with a user-facing message before decoding", async () => {
	const file = new File(["<svg/>"], "x.svg", { type: "image/svg+xml" });
	const error = await prepareImageForUpload(file, "Foto KTM").catch((e) => e);
	expect(error).toBeInstanceOf(ImageUploadError);
	expect(error.message).toStartWith("Foto KTM harus berformat");
});

test("bytes go straight to the presigned URL with its signed headers", async () => {
	const calls: [string, RequestInit][] = [];
	globalThis.fetch = (async (url: string, init: RequestInit) => {
		calls.push([url, init]);
		return new Response(null, { status: 200 });
	}) as unknown as typeof fetch;
	const body = new Blob(["jpeg"], { type: "image/jpeg" });
	expect(await putToPresignedUrl(upload, body)).toBe(true);
	expect(calls).toHaveLength(1);
	expect(calls[0]?.[0]).toBe(upload.url);
	expect(calls[0]?.[1]).toMatchObject({
		method: "PUT",
		headers: upload.headers,
		body,
	});
});

test("HTTP and network failures resolve false instead of throwing", async () => {
	globalThis.fetch = (async () =>
		new Response(null, { status: 412 })) as unknown as typeof fetch;
	expect(await putToPresignedUrl(upload, new Blob(["x"]))).toBe(false);
	globalThis.fetch = (async () => {
		throw new TypeError("offline");
	}) as unknown as typeof fetch;
	expect(await putToPresignedUrl(upload, new Blob(["x"]))).toBe(false);
});
