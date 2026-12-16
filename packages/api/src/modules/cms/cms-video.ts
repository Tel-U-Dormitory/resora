// Approved V1 video limits (PM-approved best practice, 9 Desember 2026).
export const CMS_VIDEO_TYPES = ["video/mp4"] as const;
export type CmsVideoContentType = (typeof CMS_VIDEO_TYPES)[number];
export const CMS_MAX_VIDEO_BYTES = 100 * 1024 * 1024; // 100 MB
export const CMS_MAX_VIDEO_DURATION_SECONDS = 300; // 5 minutes
export const CMS_MAX_ACTIVITY_VIDEOS = 3;
export const CMS_VIDEO_HEADER_INSPECT_BYTES = 64 * 1024; // 64 KB bounded head read

const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const ALLOWED_YOUTUBE_HOSTS = new Set([
	"youtube.com",
	"www.youtube.com",
	"m.youtube.com",
	"youtu.be",
]);

/**
 * Strictly parses an admin-entered YouTube URL and returns the normalized 11-char ID.
 * Rejects arbitrary HTML/iframe/script, lookalike hosts, unsupported providers, and credentials.
 */
export function parseYouTubeVideoId(rawInput: string): string | null {
	const trimmed = rawInput.trim();
	if (!trimmed || /[\s<>"'`]/.test(trimmed)) return null;
	let url: URL;
	try {
		url = new URL(trimmed);
	} catch {
		return null;
	}
	if (url.protocol !== "https:" && url.protocol !== "http:") return null;
	if (url.username || url.password) return null;
	const host = url.hostname.toLowerCase();
	if (!ALLOWED_YOUTUBE_HOSTS.has(host)) return null;

	let candidate: string | null = null;
	if (host === "youtu.be") {
		const segments = url.pathname.split("/").filter(Boolean);
		if (segments.length === 1) candidate = segments[0] ?? null;
	} else if (url.pathname === "/watch") {
		candidate = url.searchParams.get("v");
	} else {
		const segments = url.pathname.split("/").filter(Boolean);
		if (segments.length === 2 && segments[0] === "shorts") {
			candidate = segments[1] ?? null;
		}
	}

	if (!candidate || !YOUTUBE_ID_REGEX.test(candidate)) return null;
	return candidate;
}

export function buildTrustedYouTubeEmbedUrl(youtubeId: string): string {
	if (!YOUTUBE_ID_REGEX.test(youtubeId)) {
		throw new Error("CMS_YOUTUBE_URL_INVALID");
	}
	return `https://www.youtube-nocookie.com/embed/${youtubeId}?rel=0&modestbranding=1`;
}

const APPROVED_MP4_BRANDS = new Set([
	"isom",
	"iso2",
	"iso5",
	"iso6",
	"mp41",
	"mp42",
	"avc1",
	"M4V ",
	"M4VH",
	"M4VP",
]);

function readAscii(bytes: Uint8Array, offset: number, length: number) {
	let out = "";
	for (let i = 0; i < length; i++) {
		out += String.fromCharCode(bytes[offset + i] ?? 0);
	}
	return out;
}

function readUint32(bytes: Uint8Array, offset: number) {
	return (
		(((bytes[offset] ?? 0) << 24) >>> 0) +
		((bytes[offset + 1] ?? 0) << 16) +
		((bytes[offset + 2] ?? 0) << 8) +
		(bytes[offset + 3] ?? 0)
	);
}

function parseMvhdDurationSeconds(
	bytes: Uint8Array,
	offset: number,
	end: number,
): number | null {
	if (offset + 20 > end) return null;
	const version = bytes[offset] ?? 0;
	if (version === 0) {
		if (offset + 20 > end) return null;
		const timescale = readUint32(bytes, offset + 12);
		const duration = readUint32(bytes, offset + 16);
		if (timescale <= 0 || duration <= 0) return null;
		return Math.ceil(duration / timescale);
	}
	if (version === 1) {
		if (offset + 32 > end) return null;
		const timescale = readUint32(bytes, offset + 20);
		const high = readUint32(bytes, offset + 24);
		const low = readUint32(bytes, offset + 28);
		const duration = high * 2 ** 32 + low;
		if (timescale <= 0 || duration <= 0) return null;
		return Math.ceil(duration / timescale);
	}
	return null;
}

function scanMoovForDuration(
	bytes: Uint8Array,
	start: number,
	end: number,
): number | null {
	let pos = start;
	while (pos + 8 <= end) {
		const size = readUint32(bytes, pos);
		const type = readAscii(bytes, pos + 4, 4);
		if (size < 8) break;
		const boxEnd = Math.min(pos + size, end);
		if (type === "mvhd") {
			return parseMvhdDurationSeconds(bytes, pos + 8, boxEnd);
		}
		pos += size;
	}
	return null;
}

export class UploadedVideoValidationError extends Error {
	readonly code:
		| "CMS_VIDEO_INVALID"
		| "CMS_VIDEO_TOO_LARGE"
		| "CMS_VIDEO_DURATION_EXCEEDED"
		| "CMS_VIDEO_NOT_FASTSTART";

	constructor(
		code:
			| "CMS_VIDEO_INVALID"
			| "CMS_VIDEO_TOO_LARGE"
			| "CMS_VIDEO_DURATION_EXCEEDED"
			| "CMS_VIDEO_NOT_FASTSTART",
	) {
		super(code);
		this.name = "UploadedVideoValidationError";
		this.code = code;
	}
}

/**
 * Verifies MP4 container magic bytes (`ftyp`) and optional `moov`/`mvhd` duration
 * from a bounded head slice without buffering the whole video file into RAM.
 */
export function inspectMp4HeaderBytes(
	headBytes: Uint8Array,
	sizeBytes: number,
): {
	contentType: "video/mp4";
	sizeBytes: number;
	durationSeconds: number | null;
	faststart: boolean;
} {
	if (!Number.isSafeInteger(sizeBytes) || sizeBytes <= 0) {
		throw new UploadedVideoValidationError("CMS_VIDEO_INVALID");
	}
	if (sizeBytes > CMS_MAX_VIDEO_BYTES) {
		throw new UploadedVideoValidationError("CMS_VIDEO_TOO_LARGE");
	}
	if (headBytes.byteLength < 16) {
		throw new UploadedVideoValidationError("CMS_VIDEO_INVALID");
	}
	const ftypSize = readUint32(headBytes, 0);
	const ftypType = readAscii(headBytes, 4, 4);
	if (ftypType !== "ftyp" || ftypSize < 16 || ftypSize > headBytes.byteLength) {
		throw new UploadedVideoValidationError("CMS_VIDEO_INVALID");
	}

	const majorBrand = readAscii(headBytes, 8, 4);
	let brandMatched = APPROVED_MP4_BRANDS.has(majorBrand);
	for (let pos = 16; pos + 4 <= ftypSize && !brandMatched; pos += 4) {
		if (APPROVED_MP4_BRANDS.has(readAscii(headBytes, pos, 4))) {
			brandMatched = true;
		}
	}
	if (!brandMatched) {
		throw new UploadedVideoValidationError("CMS_VIDEO_INVALID");
	}

	let pos = ftypSize;
	let durationSeconds: number | null = null;
	let faststart = false;
	while (pos + 8 <= headBytes.byteLength) {
		const boxSize = readUint32(headBytes, pos);
		const boxType = readAscii(headBytes, pos + 4, 4);
		if (boxSize < 8) break;
		if (boxType === "moov") {
			faststart = true;
			const moovEnd = Math.min(pos + boxSize, headBytes.byteLength);
			durationSeconds = scanMoovForDuration(headBytes, pos + 8, moovEnd);
			break;
		}
		if (boxType === "mdat") {
			// `mdat` precedes `moov`; not faststart, stop scanning head buffer.
			break;
		}
		pos += boxSize;
	}

	// The approved format is faststart MP4 (docs/modules/cms/implementation.md).
	// Without a readable `moov` the 5-minute limit cannot be checked, so reject
	// instead of letting an over-long video through.
	if (durationSeconds === null) {
		throw new UploadedVideoValidationError("CMS_VIDEO_NOT_FASTSTART");
	}
	if (durationSeconds > CMS_MAX_VIDEO_DURATION_SECONDS) {
		throw new UploadedVideoValidationError("CMS_VIDEO_DURATION_EXCEEDED");
	}

	return {
		contentType: "video/mp4",
		sizeBytes,
		durationSeconds,
		faststart,
	};
}
