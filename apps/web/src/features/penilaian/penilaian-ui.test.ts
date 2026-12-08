import { describe, expect, test } from "bun:test";
import { TRPCClientError } from "@trpc/client";
import {
	buildGformCsvPreviewRows,
	formatAuditActionLabel,
	formatDateRange,
	formatPenilaianScore,
	formatPeriodDisplayName,
	formatPeriodStatusLabel,
	formatTargetSubtitle,
	parseMissingComponent,
	penilaianErrorMessage,
	penilaianStatusBadgeClass,
	sampleGformCsvTemplate,
} from "./penilaian-ui";

describe("penilaian UI helpers", () => {
	test("formatTargetSubtitle avoids empty parentheses when committee metadata is null", () => {
		expect(
			formatTargetSubtitle({
				departmentCode: "RND",
				committeeDivision: null,
				committeePosition: null,
				fallbackLabel: "Peserta Event",
			}),
		).toBe("RND · Peserta Event");
		expect(
			formatTargetSubtitle({
				departmentCode: "HCO",
				committeeDivision: "Acara",
				committeePosition: "KADEP",
				fallbackLabel: "Peserta Event",
			}),
		).toBe("HCO · Panitia: Acara (KADEP)");
	});

	test("formatPenilaianScore formats numbers and handles nullish values without faking zero", () => {
		expect(formatPenilaianScore(null)).toBe("—");
		expect(formatPenilaianScore(undefined)).toBe("—");
		expect(formatPenilaianScore(158.5)).toBe("158,5");
		expect(formatPenilaianScore(0)).toBe("0");
	});

	test("parseMissingComponent converts raw calculator labels into human-readable items", () => {
		expect(
			parseMissingComponent("Event MONTHLY: Rapat Kerja Triwulan II SR 14"),
		).toEqual({
			kind: "event",
			badge: "Event Bulanan · 10%",
			title: "Rapat Kerja Triwulan II SR 14",
		});
		expect(
			parseMissingComponent("Event ANNUAL: Dormitory Festival 2026"),
		).toEqual({
			kind: "event",
			badge: "Event Tahunan · 25%",
			title: "Dormitory Festival 2026",
		});
		expect(parseMissingComponent("Penilaian Departemen (25%)")).toEqual({
			kind: "department",
			badge: "Departemen · 25%",
			title: "Penilaian dari Kadep / Inti belum masuk",
		});
		expect(parseMissingComponent("Impor GForm SR & Maba (50%)")).toEqual({
			kind: "gform",
			badge: "Formulir · 50%",
			title: "Nilai formulir / GForm segedung belum masuk",
		});
	});

	test("formatPeriodDisplayName strips trailing status qualifiers for dropdown cleanliness", () => {
		expect(
			formatPeriodDisplayName("Evaluasi Triwulan II SR 14 (Berjalan)"),
		).toBe("Evaluasi Triwulan II SR 14");
		expect(formatPeriodDisplayName("Evaluasi Triwulan I SR 14 (Final)")).toBe(
			"Evaluasi Triwulan I SR 14",
		);
		expect(formatPeriodDisplayName("Penilaian SR 14 (Aktif)")).toBe(
			"Penilaian SR 14",
		);
		expect(formatPeriodDisplayName("Penilaian SR 14 (2026/2027)")).toBe(
			"Penilaian SR 14 (2026/2027)",
		);
	});

	test("formatPeriodStatusLabel maps period and readiness labels", () => {
		expect(formatPeriodStatusLabel("OPEN")).toBe("Terbuka (Berjalan)");
		expect(formatPeriodStatusLabel("FINAL")).toBe("Final");
		expect(formatPeriodStatusLabel("REVISING")).toBe("Revisi Terbuka");
		expect(formatPeriodStatusLabel("BELUM_FINAL")).toBe("Belum Final");
		expect(formatPeriodStatusLabel("SIAP_DIFINALISASI")).toBe(
			"Siap difinalisasi",
		);
	});

	test("penilaianStatusBadgeClass returns semantic token classes without raw hex", () => {
		for (const status of [
			"FINAL",
			"REVISING",
			"INVALID",
			"BELUM_LENGKAP",
			"OTHER",
		]) {
			const cls = penilaianStatusBadgeClass(status);
			expect(cls.includes("#")).toBe(false);
		}
	});

	test("sampleGformCsvTemplate and buildGformCsvPreviewRows round-trip cleanly", () => {
		const srMabaCsv = sampleGformCsvTemplate("SR_MABA");
		const parsedSrMaba = buildGformCsvPreviewRows(srMabaCsv, "SR_MABA");
		expect(parsedSrMaba).toHaveLength(1);
		expect(parsedSrMaba[0]?.answers).toHaveLength(20);
		expect(parsedSrMaba[0]?.targetNim).toBe("1301220001");

		const extCsv = sampleGformCsvTemplate("EXTERNAL_ASUS_DITMAWA");
		const parsedExt = buildGformCsvPreviewRows(extCsv, "EXTERNAL_ASUS_DITMAWA");
		expect(parsedExt).toHaveLength(1);
		expect(parsedExt[0]?.answers).toHaveLength(10);
		expect(parsedExt[0]?.respondentRole).toBe("ASUS");
	});

	test("penilaianErrorMessage maps domain error codes to Indonesian messages", () => {
		expect(
			penilaianErrorMessage(
				new TRPCClientError("EVALUATION_INCOMPLETE_CANNOT_FINALIZE"),
			),
		).toContain("komponen wajib belum lengkap");
		expect(
			penilaianErrorMessage(new TRPCClientError("SELF_EVALUATION_NOT_ALLOWED")),
		).toContain("diri sendiri");
		expect(penilaianErrorMessage(new Error("unknown"))).toContain(
			"belum dapat memproses permintaan",
		);
	});

	test("penilaianErrorMessage shows only marked validation text, never raw input errors", () => {
		const badRequest = (message: string) =>
			new TRPCClientError(message, {
				result: {
					error: { message, code: -32600, data: { code: "BAD_REQUEST" } },
				},
			} as never);
		expect(
			penilaianErrorMessage(
				badRequest("FORM_VALIDATION: Tambahkan minimal satu pertanyaan."),
			),
		).toBe("Tambahkan minimal satu pertanyaan.");
		const zodJson =
			'[{"code":"too_small","path":["title"],"message":"Too small"}]';
		const shown = penilaianErrorMessage(badRequest(zodJson));
		expect(shown).not.toContain("too_small");
		expect(shown).toContain("Periksa kembali");
	});
});

test("formatDateRange shortens ISO dates and keeps unparseable input", () => {
	expect(formatDateRange("2026-09-01", "2026-11-25")).toBe(
		"1 Sep – 25 Nov 2026",
	);
	expect(formatDateRange("2026-12-20", "2027-01-05")).toBe(
		"20 Des 2026 – 5 Jan 2027",
	);
	expect(formatDateRange(null, "2026-11-25")).toBe("— – 25 Nov 2026");
	expect(formatDateRange("TBD", undefined)).toBe("TBD – —");
});

test("formatAuditActionLabel maps known codes and humanizes unknown ones", () => {
	expect(formatAuditActionLabel("PERIOD_FINALIZED")).toBe(
		"Periode difinalisasi",
	);
	expect(formatAuditActionLabel("SOME_NEW_ACTION")).toBe("Some new action");
});
