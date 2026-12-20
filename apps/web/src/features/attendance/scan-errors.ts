export type ScanRecoveryAction = "refresh_gps" | "rescan" | "open_history";

export interface ScanErrorPresentation {
	code: string;
	title: string;
	detail: string;
	recovery: ScanRecoveryAction;
	recoveryLabel: string;
}

/**
 * Maps backend `attendance.checkIn` error codes to glossary-compliant (06 §4)
 * Indonesian messages without forbidden words ("Gagal", "Error 500").
 */
export function describeScanError(rawCode: string): ScanErrorPresentation {
	switch (rawCode) {
		case "GPS_INACCURATE":
			return {
				code: "GPS_INACCURATE",
				title: "Lokasi belum cukup akurat",
				detail:
					"Akurasi GPS saat ini di atas batas 40 meter. Geser sedikit ke area terbuka lalu segarkan lokasi tanpa memindai ulang.",
				recovery: "refresh_gps",
				recoveryLabel: "Segarkan lokasi",
			};
		case "OUTSIDE_GEOFENCE":
			return {
				code: "OUTSIDE_GEOFENCE",
				title: "Posisi kamu masih di luar area kegiatan",
				detail:
					"Dekati lokasi kegiatan lalu segarkan lokasi untuk mengirim ulang kehadiran kamu.",
				recovery: "refresh_gps",
				recoveryLabel: "Segarkan lokasi",
			};
		case "GPS_DENIED":
			return {
				code: "GPS_DENIED",
				title: "Izin lokasi belum aktif",
				detail:
					"Aktifkan izin Lokasi Tepat pada browser lalu tekan Segarkan lokasi.",
				recovery: "refresh_gps",
				recoveryLabel: "Segarkan lokasi",
			};
		case "QR_EXPIRED":
		case "QR_REVOKED":
			return {
				code: rawCode,
				title: "QR sesi sudah berganti",
				detail:
					"Panitia telah memperbarui QR kegiatan ini. Pindai ulang QR terbaru di layar.",
				recovery: "rescan",
				recoveryLabel: "Pindai ulang",
			};
		case "SESSION_CLOSED":
		case "SESSION_INACTIVE":
			return {
				code: rawCode,
				title: "Sesi kehadiran belum dibuka atau sudah ditutup",
				detail:
					"Periksa jadwal sesi bersama panitia, atau lihat riwayat kehadiran kamu.",
				recovery: "open_history",
				recoveryLabel: "Buka riwayat",
			};
		case "NOT_INVITED":
			return {
				code: "NOT_INVITED",
				title: "Akun kamu tidak terdaftar pada kegiatan ini",
				detail:
					"Pastikan kamu memindai QR kegiatan yang tepat, atau hubungi panitia HCO.",
				recovery: "rescan",
				recoveryLabel: "Pindai ulang",
			};
		case "DT_ONLY_QR":
		case "SR_ONLY_QR":
			return {
				code: rawCode,
				title: "QR ini ditujukan untuk kelompok peserta lain",
				detail: "Pindai QR yang sesuai dengan kategori akun kamu.",
				recovery: "rescan",
				recoveryLabel: "Pindai ulang",
			};
		case "INVALID_CODE":
			return {
				code: "INVALID_CODE",
				title: "Kode tidak cocok",
				detail:
					"Kode berganti setiap 1 menit. Ketik kode yang sedang tampil di layar panitia.",
				recovery: "rescan",
				recoveryLabel: "Ketik ulang",
			};
		case "INVALID_QR":
			return {
				code: "INVALID_QR",
				title: "Kode QR belum dikenali",
				detail:
					"Pastikan seluruh kotak QR terlihat jelas di kamera atau tempel kode lengkap dari panitia.",
				recovery: "rescan",
				recoveryLabel: "Coba lagi",
			};
		default:
			return {
				code: rawCode || "UNKNOWN_ERROR",
				title: "Kehadiran belum dapat dicatat",
				detail:
					"Periksa koneksi jaringan kamu lalu coba pindai ulang sebentar lagi.",
				recovery: "rescan",
				recoveryLabel: "Coba lagi",
			};
	}
}

export function formatTimingLabel(timingClass: string): {
	label: string;
	tone: "success" | "warning" | "neutral";
} {
	if (timingClass === "ON_TIME") {
		return { label: "Tepat waktu", tone: "success" };
	}
	if (timingClass === "LATE") {
		return { label: "Terlambat", tone: "warning" };
	}
	const other: Record<string, string> = {
		EARLY: "Lebih awal",
		PRESENT: "Hadir",
		EXCUSED: "Izin",
		PENDING: "Belum scan",
		ABSENT: "Tidak hadir",
	};
	return { label: other[timingClass] ?? "Tercatat", tone: "neutral" };
}

export function formatExcuseKindLabel(excuseKind: string): string {
	switch (excuseKind) {
		case "LATE_EXCUSED":
			return "Izin terlambat";
		case "ABSENT_5K":
			return "Izin tidak hadir (5K)";
		case "ABSENT_NON_5K":
			return "Izin tidak hadir";
		default:
			return "Izin kehadiran";
	}
}
