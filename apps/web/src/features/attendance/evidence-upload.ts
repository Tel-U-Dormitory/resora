import {
	excuseImageTypes,
	excuseMaxMediaBytes,
	excuseMaxMediaCount,
	excuseMaxVideoSeconds,
	excuseVideoTypes,
} from "@resora/api/modules/attendance/attendance.contracts";

export const EVIDENCE_MAX_COUNT = excuseMaxMediaCount;
export const EVIDENCE_ACCEPT = [...excuseImageTypes, ...excuseVideoTypes].join(
	",",
);
const IMAGE_MAX_EDGE = 1600;
const IMAGE_QUALITY = 0.8;
/** Foto di bawah ini tidak perlu dikompres ulang. */
const SKIP_COMPRESS_BYTES = 400 * 1024;

export type EvidenceKind = "image" | "video";
export type PreparedEvidence = {
	blob: Blob;
	contentType: string;
	kind: EvidenceKind;
	sizeBytes: number;
};

const isImage = (type: string) =>
	(excuseImageTypes as readonly string[]).includes(type);
const isVideo = (type: string) =>
	(excuseVideoTypes as readonly string[]).includes(type);

const mb = (bytes: number) => `${Math.round(bytes / 1024 / 1024)} MB`;

async function compressImage(file: File): Promise<Blob> {
	if (file.type === "image/jpeg" && file.size <= SKIP_COMPRESS_BYTES)
		return file;
	const bitmap = await createImageBitmap(file).catch(() => {
		throw new Error(
			"Foto tidak bisa dibaca. Pakai foto JPG, PNG, atau WebP (bukan HEIC).",
		);
	});
	const scale = Math.min(
		1,
		IMAGE_MAX_EDGE / Math.max(bitmap.width, bitmap.height),
	);
	const canvas = document.createElement("canvas");
	canvas.width = Math.max(1, Math.round(bitmap.width * scale));
	canvas.height = Math.max(1, Math.round(bitmap.height * scale));
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("Peramban tidak bisa memproses foto ini.");
	// JPEG tidak punya alfa: latar putih agar PNG transparan tidak menjadi hitam.
	ctx.fillStyle = "white";
	ctx.fillRect(0, 0, canvas.width, canvas.height);
	ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
	bitmap.close();
	const blob = await new Promise<Blob | null>((resolve) =>
		canvas.toBlob(resolve, "image/jpeg", IMAGE_QUALITY),
	);
	if (!blob) throw new Error("Foto gagal dikompres. Coba foto lain.");
	// Kompresi tak boleh memperbesar berkas.
	return blob.size < file.size || file.type !== "image/jpeg" ? blob : file;
}

function videoDuration(file: File): Promise<number> {
	return new Promise((resolve, reject) => {
		const url = URL.createObjectURL(file);
		const video = document.createElement("video");
		video.preload = "metadata";
		video.onloadedmetadata = () => {
			URL.revokeObjectURL(url);
			resolve(video.duration);
		};
		video.onerror = () => {
			URL.revokeObjectURL(url);
			reject(new Error("Video tidak bisa dibaca. Coba format MP4."));
		};
		video.src = url;
	});
}

/** Validasi + kompres di perangkat. Melempar Error berpesan Indonesia. */
export async function prepareEvidence(file: File): Promise<PreparedEvidence> {
	if (isImage(file.type)) {
		const blob = await compressImage(file);
		const contentType = blob.type || "image/jpeg";
		if (blob.size > excuseMaxMediaBytes)
			throw new Error(
				`Foto masih ${mb(blob.size)} setelah dikompres; batasnya ${mb(excuseMaxMediaBytes)}.`,
			);
		return { blob, contentType, kind: "image", sizeBytes: blob.size };
	}
	if (isVideo(file.type)) {
		if (file.size > excuseMaxMediaBytes)
			throw new Error(
				`Video ${mb(file.size)} melebihi batas ${mb(excuseMaxMediaBytes)}. Rekam lebih singkat atau turunkan kualitas video.`,
			);
		const seconds = await videoDuration(file);
		if (seconds > excuseMaxVideoSeconds)
			throw new Error(
				`Video ${Math.round(seconds)} detik; maksimal ${excuseMaxVideoSeconds} detik.`,
			);
		return {
			blob: file,
			contentType: file.type,
			kind: "video",
			sizeBytes: file.size,
		};
	}
	throw new Error(
		"Format tidak didukung. Pakai foto JPG/PNG/WebP atau video MP4/WebM/MOV.",
	);
}

/** PUT ke URL bertanda tangan R2 dengan progres 0–1. */
export function putWithProgress(
	upload: { url: string; method: string; headers: Record<string, string> },
	blob: Blob,
	onProgress: (fraction: number) => void,
): Promise<void> {
	return new Promise((resolve, reject) => {
		const xhr = new XMLHttpRequest();
		xhr.open(upload.method, upload.url);
		for (const [name, value] of Object.entries(upload.headers))
			xhr.setRequestHeader(name, value);
		xhr.upload.onprogress = (event) => {
			if (event.lengthComputable) onProgress(event.loaded / event.total);
		};
		xhr.onload = () =>
			xhr.status >= 200 && xhr.status < 300
				? resolve()
				: reject(new Error(`Unggah ditolak penyimpanan (${xhr.status}).`));
		xhr.onerror = () =>
			reject(new Error("Koneksi terputus saat mengunggah. Coba lagi."));
		xhr.send(blob);
	});
}
