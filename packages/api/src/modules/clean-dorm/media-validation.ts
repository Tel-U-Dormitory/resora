import { validateImageBytes } from "../../utils/uploaded-image";
import {
	type CleanDormMediaContentType,
	cleanDormImageTypes,
	cleanDormMaxMediaBytes,
} from "./clean-dorm.contracts";

export type ValidatedCleanDormMedia = {
	mediaKind: "IMAGE" | "VIDEO";
	contentType: CleanDormMediaContentType;
	sizeBytes: number;
	width: number | null;
	height: number | null;
};

const mp4Brands = new Set([
	"isom",
	"iso2",
	"iso3",
	"iso4",
	"iso5",
	"iso6",
	"mp41",
	"mp42",
	"avc1",
	"M4V ",
	"mmp4",
	"f4v ",
	"dash",
	"MSNV",
	"NDAS",
	"NDSC",
	"NDSH",
	"NDSM",
	"NDSP",
	"NDSS",
	"NDXC",
	"NDXH",
	"NDXM",
	"NDXP",
	"NDXS",
]);

function readAscii(bytes: Uint8Array, start: number, length: number) {
	return new TextDecoder("ascii").decode(bytes.subarray(start, start + length));
}

function readUint32BE(bytes: Uint8Array, offset: number) {
	return (
		((bytes[offset] ?? 0) * 0x1000000 +
			((bytes[offset + 1] ?? 0) << 16) +
			((bytes[offset + 2] ?? 0) << 8) +
			(bytes[offset + 3] ?? 0)) >>>
		0
	);
}

function validateIsoBmffVideo(
	bytes: Uint8Array,
	declaredContentType: "video/mp4" | "video/quicktime",
) {
	if (bytes.byteLength < 24) {
		throw new Error("CLEAN_DORM_MEDIA_INVALID");
	}
	let offset = 0;
	let sawFtyp = false;
	let sawMoov = false;
	let sawPayload = false;
	let brandValid = false;
	let isFirstBox = true;

	while (offset < bytes.byteLength) {
		if (offset + 8 > bytes.byteLength) {
			throw new Error("CLEAN_DORM_MEDIA_INVALID");
		}
		const size32 = readUint32BE(bytes, offset);
		const boxType = readAscii(bytes, offset + 4, 4);
		let headerSize = 8;
		let boxSize = size32;

		if (size32 === 1) {
			if (offset + 16 > bytes.byteLength) {
				throw new Error("CLEAN_DORM_MEDIA_INVALID");
			}
			const high = readUint32BE(bytes, offset + 8);
			const low = readUint32BE(bytes, offset + 12);
			const extended = high * 0x100000000 + low;
			if (!Number.isSafeInteger(extended) || extended < 16) {
				throw new Error("CLEAN_DORM_MEDIA_INVALID");
			}
			headerSize = 16;
			boxSize = extended;
		} else if (size32 === 0) {
			boxSize = bytes.byteLength - offset;
		}

		if (boxSize < headerSize || offset + boxSize > bytes.byteLength) {
			throw new Error("CLEAN_DORM_MEDIA_INVALID");
		}

		if (isFirstBox) {
			isFirstBox = false;
			if (boxType !== "ftyp" || boxSize < 16) {
				throw new Error("CLEAN_DORM_MEDIA_INVALID");
			}
			sawFtyp = true;
			const majorBrand = readAscii(bytes, offset + 8, 4);
			const brands = [majorBrand];
			for (let pos = offset + 16; pos + 4 <= offset + boxSize; pos += 4) {
				brands.push(readAscii(bytes, pos, 4));
			}
			if (declaredContentType === "video/quicktime") {
				brandValid = brands.includes("qt  ");
			} else {
				brandValid = brands.some((brand) => mp4Brands.has(brand));
			}
		} else if (boxType === "moov") {
			if (boxSize <= headerSize) {
				throw new Error("CLEAN_DORM_MEDIA_INVALID");
			}
			sawMoov = true;
		} else if (boxType === "mdat" || boxType === "moof") {
			if (boxSize <= headerSize) {
				throw new Error("CLEAN_DORM_MEDIA_INVALID");
			}
			sawPayload = true;
		}

		offset += boxSize;
	}

	if (
		offset !== bytes.byteLength ||
		!sawFtyp ||
		!brandValid ||
		!sawMoov ||
		!sawPayload
	) {
		throw new Error("CLEAN_DORM_MEDIA_INVALID");
	}
}

function readEbmlVint(
	bytes: Uint8Array,
	offset: number,
	maskMarker: boolean,
): { value: number; length: number } | null {
	const first = bytes[offset];
	if (first === undefined || first === 0) return null;
	let mask = 0x80;
	let length = 1;
	while (length <= 8 && (first & mask) === 0) {
		mask >>= 1;
		length++;
	}
	if (length > 8 || offset + length > bytes.byteLength) return null;
	let value = maskMarker ? first & ~mask : first;
	for (let i = 1; i < length; i++) {
		value = value * 256 + (bytes[offset + i] ?? 0);
	}
	return { value, length };
}

function validateWebmVideo(bytes: Uint8Array) {
	if (
		bytes.byteLength < 16 ||
		bytes[0] !== 0x1a ||
		bytes[1] !== 0x45 ||
		bytes[2] !== 0xdf ||
		bytes[3] !== 0xa3
	) {
		throw new Error("CLEAN_DORM_MEDIA_INVALID");
	}
	const headerSize = readEbmlVint(bytes, 4, true);
	if (!headerSize || headerSize.value < 4 || headerSize.value > 4096) {
		throw new Error("CLEAN_DORM_MEDIA_INVALID");
	}
	const headerStart = 4 + headerSize.length;
	const headerEnd = headerStart + headerSize.value;
	if (headerEnd + 4 > bytes.byteLength) {
		throw new Error("CLEAN_DORM_MEDIA_INVALID");
	}

	let pos = headerStart;
	let docType: string | null = null;
	while (pos < headerEnd) {
		const id = readEbmlVint(bytes, pos, false);
		if (!id) break;
		pos += id.length;
		const size = readEbmlVint(bytes, pos, true);
		if (!size) break;
		pos += size.length;
		if (pos + size.value > headerEnd) {
			throw new Error("CLEAN_DORM_MEDIA_INVALID");
		}
		if (id.value === 0x4282) {
			docType = readAscii(bytes, pos, size.value).replace(/\0+$/, "");
		}
		pos += size.value;
	}

	if (docType !== "webm") {
		throw new Error("CLEAN_DORM_MEDIA_INVALID");
	}
	let segmentPos = headerEnd;
	while (segmentPos < bytes.byteLength && bytes[segmentPos] === 0xec) {
		const voidSize = readEbmlVint(bytes, segmentPos + 1, true);
		if (!voidSize) break;
		segmentPos += 1 + voidSize.length + voidSize.value;
	}
	if (
		segmentPos + 4 > bytes.byteLength ||
		bytes[segmentPos] !== 0x18 ||
		bytes[segmentPos + 1] !== 0x53 ||
		bytes[segmentPos + 2] !== 0x80 ||
		bytes[segmentPos + 3] !== 0x67
	) {
		throw new Error("CLEAN_DORM_MEDIA_INVALID");
	}
}

export async function validateCleanDormMedia(
	bytes: Uint8Array,
	declaredContentType: CleanDormMediaContentType,
): Promise<ValidatedCleanDormMedia> {
	if (bytes.byteLength < 1 || bytes.byteLength > cleanDormMaxMediaBytes) {
		throw new Error("CLEAN_DORM_MEDIA_INVALID");
	}

	if (
		(cleanDormImageTypes as readonly string[]).includes(declaredContentType)
	) {
		const validated = await validateImageBytes(
			bytes,
			declaredContentType,
			cleanDormMaxMediaBytes,
		).catch(() => {
			throw new Error("CLEAN_DORM_MEDIA_INVALID");
		});
		return {
			mediaKind: "IMAGE",
			contentType: declaredContentType,
			sizeBytes: validated.sizeBytes,
			width: validated.width,
			height: validated.height,
		};
	}

	if (declaredContentType === "video/webm") {
		validateWebmVideo(bytes);
	} else if (
		declaredContentType === "video/mp4" ||
		declaredContentType === "video/quicktime"
	) {
		validateIsoBmffVideo(bytes, declaredContentType);
	} else {
		throw new Error("CLEAN_DORM_MEDIA_INVALID");
	}

	return {
		mediaKind: "VIDEO",
		contentType: declaredContentType,
		sizeBytes: bytes.byteLength,
		width: null,
		height: null,
	};
}
