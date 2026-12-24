export type ScanRecoveryAction = "refresh_gps" | "rescan" | "open_history";

export interface ScanErrorPresentation {
	code: string;
	title: string;
	detail: string;
	recovery: ScanRecoveryAction;
	recoveryLabel: string;
}

/**
 * Maps backend `attendance.checkIn` error codes to glossary-compliant
 * Indonesian messages without forbidden words ("Gagal", "Error 500").
 */
export function describeScanError(rawCode: string): ScanErrorPresentation {
	switch (rawCode) {
		case "GPS_INACCURATE":
			return {
				code: "GPS_INACCURATE",
				title: "GPS-mu masih ngira-ngira",
				detail:
					"Akurasinya di atas 40 meter. Geser sedikit ke tempat terbuka, lalu segarkan lokasi. Nggak perlu scan ulang.",
				recovery: "refresh_gps",
				recoveryLabel: "Segarkan lokasi",
			};
		case "OUTSIDE_GEOFENCE":
			return {
				code: "OUTSIDE_GEOFENCE",
				title: "Kamu kejauhan, nih",
				detail:
					"Mendekat dulu ke lokasi kegiatan, lalu segarkan lokasi buat kirim ulang kehadiranmu.",
				recovery: "refresh_gps",
				recoveryLabel: "Segarkan lokasi",
			};
		case "GPS_DENIED":
			return {
				code: "GPS_DENIED",
				title: "Izin lokasinya belum nyala",
				detail: "Nyalakan Lokasi Tepat di browser, lalu tekan Segarkan lokasi.",
				recovery: "refresh_gps",
				recoveryLabel: "Segarkan lokasi",
			};
		case "QR_EXPIRED":
		case "QR_REVOKED":
			return {
				code: rawCode,
				title: "Telat dikit, QR-nya sudah ganti",
				detail: "Scan QR terbaru yang ada di layar panitia, ya.",
				recovery: "rescan",
				recoveryLabel: "Pindai ulang",
			};
		case "SESSION_CLOSED":
		case "SESSION_INACTIVE":
			return {
				code: rawCode,
				title: "Sesinya belum buka atau sudah tutup",
				detail: "Tanya jadwalnya ke panitia, atau cek riwayat kehadiranmu.",
				recovery: "open_history",
				recoveryLabel: "Buka riwayat",
			};
		case "NOT_INVITED":
			return {
				code: "NOT_INVITED",
				title: "Namamu nggak ada di daftar undangan",
				detail:
					"Pastikan QR-nya untuk kegiatan yang benar, atau colek panitia HCO.",
				recovery: "rescan",
				recoveryLabel: "Pindai ulang",
			};
		case "DT_ONLY_QR":
		case "SR_ONLY_QR":
			return {
				code: rawCode,
				title: "QR ini buat kelompok lain",
				detail: "Scan QR yang sesuai dengan jenis akunmu, ya.",
				recovery: "rescan",
				recoveryLabel: "Pindai ulang",
			};
		case "INVALID_CODE":
			return {
				code: "INVALID_CODE",
				title: "Kodenya belum pas",
				detail:
					"Kodenya ganti tiap 1 menit. Ketik yang sedang tampil di layar panitia, ya.",
				recovery: "rescan",
				recoveryLabel: "Ketik ulang",
			};
		case "INVALID_QR":
			return {
				code: "INVALID_QR",
				title: "QR-nya belum kebaca",
				detail:
					"Pastikan seluruh kotaknya kelihatan jelas, atau tempel kode lengkap dari panitia.",
				recovery: "rescan",
				recoveryLabel: "Coba lagi",
			};
		default:
			return {
				code: rawCode || "UNKNOWN_ERROR",
				title: "Kehadiranmu belum tercatat",
				detail: "Cek koneksimu, lalu scan lagi sebentar lagi.",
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
