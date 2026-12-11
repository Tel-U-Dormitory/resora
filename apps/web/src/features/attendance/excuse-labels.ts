export type ExcuseKind = "LATE_EXCUSED" | "ABSENT_5K" | "ABSENT_NON_5K";

export const EXCUSE_KIND_LABELS: Record<string, string> = {
	ABSENT_5K: "Izin Tidak Hadir 5K",
	ABSENT_NON_5K: "Izin Tidak Hadir Non-5K",
	LATE_EXCUSED: "Izin Terlambat",
};

export const EXCUSE_KIND_OPTIONS: ExcuseKind[] = [
	"ABSENT_5K",
	"ABSENT_NON_5K",
	"LATE_EXCUSED",
];

export const DEFAULT_5K_OPTIONS = [
	"Kesehatan / Sakit",
	"Keluarga / Kedukaan",
	"Kecelakaan / Kemalangan",
	"Kuliah / Akademik",
	"Kegiatan Kampus Resmi",
	"Kondisi Darurat",
];

export const EMERGENCY_5K_OPTIONS = [
	"Kecelakaan / Kemalangan",
	"Keluarga / Kedukaan",
	"Kesehatan / Sakit",
	"Kondisi Darurat",
];

export function excuseStatusMeta(status: string) {
	if (status === "APPROVED") {
		return { tone: "success" as const, label: "Disetujui" };
	}
	if (status === "REJECTED") {
		return { tone: "danger" as const, label: "Ditolak" };
	}
	return { tone: "warning" as const, label: "Menunggu HCO" };
}
