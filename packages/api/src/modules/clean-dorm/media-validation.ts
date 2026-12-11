import { validateImageBytes } from "../../utils/uploaded-image";
import {
	type UploadVideoContentType,
	validateVideoBytes,
} from "../../utils/uploaded-video";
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

	try {
		validateVideoBytes(bytes, declaredContentType as UploadVideoContentType);
	} catch {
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
