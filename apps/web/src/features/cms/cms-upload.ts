// Browser half of CMS media uploads, shared by the editors and the media gallery.
// The server verifies the stored bytes and decides acceptance.
import {
	ImageUploadError,
	prepareImageForUpload,
	putToPresignedUrl,
} from "@/utils/image-upload";
import { trpcClient } from "@/utils/trpc";

export const CMS_MAX_VIDEO_UPLOAD_BYTES = 100 * 1024 * 1024;

/** What the upload is doing now, and how far along it is overall (0..100). */
export type CmsUploadStage = "preparing" | "sending" | "verifying";
export type CmsUploadProgress = (
	stage: CmsUploadStage,
	percent: number,
) => void;

// Share of the 0..100 bar per stage. Only "sending" has a real byte count;
// the others report their start and end. The caller owns 95..100 (showing).
const SEND_FROM = 10;
const SEND_TO = 85;
export const CMS_UPLOAD_VERIFY_PERCENT = 88;
export const CMS_UPLOAD_SHOW_PERCENT = 95;

function sendProgress(onProgress?: CmsUploadProgress) {
	if (!onProgress) return undefined;
	let last = -1;
	return (fraction: number) => {
		const percent = Math.round(SEND_FROM + fraction * (SEND_TO - SEND_FROM));
		if (percent === last) return;
		last = percent;
		onProgress("sending", percent);
	};
}

export async function uploadCmsImage(
	file: File,
	label = "Gambar",
	onProgress?: CmsUploadProgress,
) {
	onProgress?.("preparing", 2);
	const blob = await prepareImageForUpload(file, label);
	const intent = await trpcClient.cms.createUploadIntent.mutate({
		contentType: "image/jpeg",
	});
	onProgress?.("sending", SEND_FROM);
	if (!(await putToPresignedUrl(intent.upload, blob, sendProgress(onProgress))))
		throw new ImageUploadError(
			"Gambar gagal diunggah. Periksa koneksi lalu coba lagi.",
		);
	onProgress?.("verifying", CMS_UPLOAD_VERIFY_PERCENT);
	return trpcClient.cms.completeUpload.mutate({
		uploadIntentId: intent.uploadIntentId,
	});
}

export async function uploadCmsVideo(
	file: File,
	onProgress?: CmsUploadProgress,
) {
	if (file.type && file.type !== "video/mp4")
		throw new Error("Hanya file video MP4 (H.264/AAC) yang didukung.");
	if (file.size > CMS_MAX_VIDEO_UPLOAD_BYTES)
		throw new Error("Ukuran video melebihi batas maksimum 100 MB.");
	onProgress?.("preparing", 2);
	const intent = await trpcClient.cms.createVideoUploadIntent.mutate({
		contentType: "video/mp4",
	});
	onProgress?.("sending", SEND_FROM);
	if (!(await putToPresignedUrl(intent.upload, file, sendProgress(onProgress))))
		throw new Error("Video gagal diunggah. Periksa koneksi lalu coba lagi.");
	onProgress?.("verifying", CMS_UPLOAD_VERIFY_PERCENT);
	return trpcClient.cms.completeVideoUpload.mutate({
		uploadIntentId: intent.uploadIntentId,
	});
}
