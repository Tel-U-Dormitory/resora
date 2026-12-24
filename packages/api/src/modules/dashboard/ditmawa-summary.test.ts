import { expect, test } from "bun:test";
import { choosePeriod, eventState } from "./ditmawa-summary";

const masa = [
	{
		periodId: "baru",
		name: "2027",
		startsOn: "2027-01-01",
		endsOn: "2027-12-31",
	},
	{
		periodId: "kini",
		name: "2026",
		startsOn: "2026-01-01",
		endsOn: "2026-12-31",
	},
];

test("masa jabatan: pilihan pengguna, lalu yang berjalan, lalu yang terbaru", () => {
	expect(choosePeriod(masa, "2026-06-01", "baru")?.periodId).toBe("baru");
	expect(choosePeriod(masa, "2026-06-01")?.periodId).toBe("kini");
	expect(choosePeriod(masa, "2030-01-01")?.periodId).toBe("baru");
	expect(choosePeriod([], "2026-06-01")).toBeUndefined();
});

test("kegiatan yang lewat waktunya dianggap selesai walau belum ditutup", () => {
	const kini = new Date("2026-06-01T10:00:00Z");
	const kegiatan = (mulai: string, selesai: string, status = "PUBLISHED") => ({
		status,
		startsAt: new Date(mulai),
		endsAt: new Date(selesai),
	});
	expect(
		eventState(kegiatan("2026-06-01T07:00:00Z", "2026-06-01T09:00:00Z"), kini),
	).toBe("SELESAI");
	expect(
		eventState(kegiatan("2026-06-01T09:00:00Z", "2026-06-01T11:00:00Z"), kini),
	).toBe("BERJALAN");
	expect(
		eventState(kegiatan("2026-06-02T09:00:00Z", "2026-06-02T11:00:00Z"), kini),
	).toBe("TERJADWAL");
	expect(
		eventState(
			kegiatan("2026-06-01T09:00:00Z", "2026-06-01T11:00:00Z", "CLOSED"),
			kini,
		),
	).toBe("SELESAI");
});
