/** PUT ke URL bertanda tangan R2 dengan progres 0–1. */
export function putWithProgress(
	upload: { url: string; method: string; headers: Record<string, string> },
	blob: Blob,
	onProgress?: (fraction: number) => void,
): Promise<void> {
	return new Promise((resolve, reject) => {
		const xhr = new XMLHttpRequest();
		xhr.open(upload.method, upload.url);
		for (const [name, value] of Object.entries(upload.headers))
			xhr.setRequestHeader(name, value);
		xhr.upload.onprogress = (event) => {
			if (event.lengthComputable) onProgress?.(event.loaded / event.total);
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
