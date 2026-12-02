import {
	ImageUploadError,
	isUploadableImage,
	prepareImageForUpload,
	putToPresignedUrl,
} from "@/utils/image-upload";
import { trpcClient } from "@/utils/trpc";

export function checkKtmFile(file: File | null, required: boolean) {
	if (!file && required)
		throw new ImageUploadError("Pilih file KTM terlebih dahulu.");
	if (file && !isUploadableImage(file))
		throw new ImageUploadError(
			"Foto KTM harus berformat JPG, PNG, atau WebP dengan ukuran maksimal 10 MB.",
		);
}

// PRD Pelanggaran D06: compress on the device, then PUT directly to private R2.
// The API only receives the upload intent ID; it verifies the stored bytes itself.
export async function uploadKtm(file: File) {
	checkKtmFile(file, true);
	const blob = await prepareImageForUpload(file, "Foto KTM");
	const intent = await trpcClient.violations.createUploadIntent.mutate({
		contentType: "image/jpeg",
	});
	if (!(await putToPresignedUrl(intent.upload, blob)))
		throw new ImageUploadError(
			"Unggah foto KTM gagal. Periksa koneksi atau konfigurasi penyimpanan.",
		);
	return intent.uploadIntentId;
}
