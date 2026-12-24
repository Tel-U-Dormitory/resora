import { expect, test } from "bun:test";
import {
	aspirationStatusSchema,
	canChangeAspirationStatus,
	submitAspirationSchema,
} from "./aspiration.contracts";
import { aspirationSubjectKey } from "./aspiration.service";

const id = "7b0a7f0e-51c4-4f5e-9f5a-0a1b2c3d4e5f";

test("status maju selangkah; penolakan boleh selama belum selesai", () => {
	expect(canChangeAspirationStatus("MASUK", "DITINJAU")).toBe(true);
	expect(canChangeAspirationStatus("MASUK", "SELESAI")).toBe(false);
	expect(canChangeAspirationStatus("DITINDAKLANJUTI", "DITOLAK")).toBe(true);
	expect(canChangeAspirationStatus("SELESAI", "DITOLAK")).toBe(false);
	expect(canChangeAspirationStatus("DITOLAK", "DITINJAU")).toBe(false);
});

test("penolakan wajib disertai catatan", () => {
	expect(
		aspirationStatusSchema.safeParse({ id, status: "DITOLAK" }).success,
	).toBe(false);
	expect(
		aspirationStatusSchema.safeParse({
			id,
			status: "DITOLAK",
			catatan: "Ganda",
		}).success,
	).toBe(true);
});

test("kiriman tidak menerima keterangan tentang pengirim", () => {
	const isi = {
		jenis: "SARAN",
		tujuan: null,
		isi: "Tambah rak sepatu di lobi",
	};
	expect(submitAspirationSchema.safeParse(isi).success).toBe(true);
	expect(
		submitAspirationSchema.safeParse({ ...isi, userId: "orang" }).success,
	).toBe(false);
});

test("kunci kuota stabil per orang dan tidak memuat ID-nya", () => {
	const kunci = aspirationSubjectKey("rahasia", "orang-1");
	expect(kunci).toBe(aspirationSubjectKey("rahasia", "orang-1"));
	expect(kunci).not.toBe(aspirationSubjectKey("rahasia", "orang-2"));
	expect(kunci).not.toBe(aspirationSubjectKey("lain", "orang-1"));
	expect(kunci).not.toContain("orang-1");
});
