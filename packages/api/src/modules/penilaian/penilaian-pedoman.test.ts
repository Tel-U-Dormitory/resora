/**
 * Golden tests: every worked example in `docs/modules/penilaian/pedoman-penilaian-by-hco.md`
 * (single source of truth) plus regression cases from the December 2026 audit
 * (`docs/modules/penilaian/audit-pedoman.md`).
 */
import { describe, expect, test } from "bun:test";
import { resolvePositionBonus } from "../committee/committee.bonus";
import { calculateFallbackAttendancePoints } from "./penilaian.contracts";
import { buildPositionBonuses } from "./penilaian-bonus";
import {
	calculatePeriodEvaluations,
	type DepartmentScoreInput,
	type EventScoreInput,
	type GformResponseInput,
	indicatorMean,
	type PeriodEventConfigInput,
	type RosterTargetInput,
} from "./penilaian-calculator";
import { buildEventEvaluationMatrix } from "./penilaian-policy";

const member = (userId: string): RosterTargetInput => ({
	userId,
	nim: userId,
	name: userId,
	departmentCode: "PSDM",
	positionCode: "ANGGOTA",
	buildingCode: "B1",
	buildingName: "Gedung 1",
});

const uniform = (value: number) => ({
	commitment: value,
	teamwork: value,
	communication: value,
	contribution: value,
});

const eventScore = (
	periodEventId: string,
	evaluatorUserId: string,
	targetUserId: string,
	value: number,
): EventScoreInput => ({
	id: `${periodEventId}:${evaluatorUserId}:${targetUserId}`,
	periodEventId,
	evaluatorUserId,
	targetUserId,
	...uniform(value),
});

const deptScore = (
	targetUserId: string,
	value: number,
	quarterNumber = 1,
	evaluatorUserId = "KADEP",
): DepartmentScoreInput => ({
	id: `${targetUserId}:${quarterNumber}:${evaluatorUserId}`,
	quarterNumber,
	evaluatorUserId,
	targetUserId,
	...uniform(value),
});

const gform = (
	targetUserId: string,
	normalizedScore: number,
	cycleNumber = 1,
): GformResponseInput => ({
	sourceType: "SR_MABA",
	cycleNumber,
	targetUserId,
	normalizedScore,
});

/** One event where a single evaluator E scores target T. */
const singleEvaluatorEvent = (
	id: string,
	category: PeriodEventConfigInput["category"],
): PeriodEventConfigInput => ({
	periodEventId: id,
	eventId: id,
	title: id,
	category,
	isMandatory: true,
	rosterUserIds: ["T", "E"],
	expectedEvaluatorsByTarget: new Map([
		["T", ["E"]],
		["E", []],
	]),
});

const base = {
	periodStatus: "OPEN" as const,
	performanceThreshold: null,
	attendanceByUserId: new Map(),
};

describe("Pedoman worked examples", () => {
	test("§3.2 nilai satu penilai = rata-rata 4 indikator (90)", () => {
		expect(
			indicatorMean({
				commitment: 90,
				teamwork: 85,
				communication: 90,
				contribution: 95,
			}),
		).toBe(90);
	});

	test("§3.3 nilai event = rata-rata seluruh penilai valid (90)", () => {
		const pe: PeriodEventConfigInput = {
			periodEventId: "pe",
			eventId: "e",
			title: "Event",
			category: "ANNUAL",
			isMandatory: true,
			rosterUserIds: ["T", "PIC", "KADIV", "WAKADIV"],
			expectedEvaluatorsByTarget: new Map([["T", ["PIC", "KADIV", "WAKADIV"]]]),
		};
		const out = calculatePeriodEvaluations({
			...base,
			roster: [member("T")],
			periodEvents: [pe],
			eventScores: [
				eventScore("pe", "PIC", "T", 90),
				eventScore("pe", "KADIV", "T", 85),
				eventScore("pe", "WAKADIV", "T", 95),
			],
			departmentScores: [],
			gformResponses: [],
		});
		expect(out.members[0]?.eventBreakdowns[0]?.rawAverage).toBe(90);
	});

	test.each([
		["§3.4 Tahunan", "ANNUAL" as const, [90, 100, 80], 67.5],
		["§3.5 Bulanan", "MONTHLY" as const, [90, 100, 100], 29],
		["§3.6 Mingguan", "WEEKLY" as const, [80, 90, 100], 27],
	])(
		"%s: setiap event dibobot terpisah lalu dijumlah",
		(_label, category, values, expected) => {
			const events = values.map((_, i) =>
				singleEvaluatorEvent(`pe${i}`, category),
			);
			const out = calculatePeriodEvaluations({
				...base,
				roster: [member("T")],
				periodEvents: events,
				eventScores: values.map((v, i) => eventScore(`pe${i}`, "E", "T", v)),
				departmentScores: [deptScore("T", 90)],
				gformResponses: [gform("T", 85)],
			});
			const m = out.members[0];
			const total =
				category === "ANNUAL"
					? m?.annualWeighted
					: category === "MONTHLY"
						? m?.monthlyWeighted
						: m?.weeklyWeighted;
			expect(total).toBeCloseTo(expected, 10);
		},
	);

	test("§4.2–4.3 departemen 90 × 25% = 22,5", () => {
		const out = calculatePeriodEvaluations({
			...base,
			roster: [member("T")],
			periodEvents: [],
			eventScores: [],
			departmentScores: [
				{
					...deptScore("T", 0),
					commitment: 90,
					teamwork: 85,
					communication: 90,
					contribution: 95,
				},
			],
			gformResponses: [gform("T", 85)],
		});
		expect(out.members[0]?.departmentScoreAverage).toBe(90);
		expect(out.members[0]?.departmentWeighted).toBe(22.5);
	});

	test("§5.4–5.5 GForm rata-rata responden (85) × 50% = 42,5", () => {
		const out = calculatePeriodEvaluations({
			...base,
			roster: [member("T")],
			periodEvents: [],
			eventScores: [],
			departmentScores: [deptScore("T", 90)],
			gformResponses: [gform("T", 85), gform("T", 90), gform("T", 80)],
		});
		expect(out.members[0]?.gformScoreAverage).toBe(85);
		expect(out.members[0]?.gformWeighted).toBe(42.5);
	});

	test("§10.2 rekapitulasi lengkap = 158,5 (tidak dibatasi 100)", () => {
		const annual = [90, 100];
		const monthly = [90, 100, 100];
		const weekly = [80, 90];
		const events = [
			...annual.map((_, i) => singleEvaluatorEvent(`a${i}`, "ANNUAL")),
			...monthly.map((_, i) => singleEvaluatorEvent(`m${i}`, "MONTHLY")),
			...weekly.map((_, i) => singleEvaluatorEvent(`w${i}`, "WEEKLY")),
		];
		const scores = [
			...annual.map((v, i) => eventScore(`a${i}`, "E", "T", v)),
			...monthly.map((v, i) => eventScore(`m${i}`, "E", "T", v)),
			...weekly.map((v, i) => eventScore(`w${i}`, "E", "T", v)),
		];
		const out = calculatePeriodEvaluations({
			...base,
			roster: [member("T")],
			periodEvents: events,
			eventScores: scores,
			departmentScores: [deptScore("T", 90)],
			gformResponses: [gform("T", 85)],
		});
		const m = out.members[0];
		expect(m?.annualWeighted).toBeCloseTo(47.5, 10);
		expect(m?.monthlyWeighted).toBeCloseTo(29, 10);
		expect(m?.weeklyWeighted).toBeCloseTo(17, 10);
		expect(m?.totalWeightedScore).toBeCloseTo(158.5, 10);
		expect(out.readinessStatus).toBe("SIAP_DIFINALISASI");

		// §10.2 baris terakhir: Kadiv event tahunan +5 → 163,5.
		const withBonus = calculatePeriodEvaluations({
			...base,
			roster: [member("T")],
			periodEvents: events,
			eventScores: scores,
			departmentScores: [deptScore("T", 90)],
			gformResponses: [gform("T", 85)],
			positionBonuses: buildPositionBonuses(
				[finished("dormfest")],
				[source("dormfest", "KADIV")],
			),
		}).members[0];
		expect(withBonus?.positionBonus).toBe(5);
		expect(withBonus?.totalWeightedScore).toBeCloseTo(163.5, 10);
	});

	const finished = (
		committeeId: string,
		category: "ANNUAL" | "MONTHLY" | "WEEKLY" | "NONE" | null = "ANNUAL",
		isMainEvent = true,
	) => ({
		title: committeeId,
		committeeId,
		evaluationCategory: category,
		isMainEvent,
	});
	const source = (
		committeeId: string,
		position: "PIC" | "KADIV",
		override: number | null = null,
		eventCategory: "ANNUAL" | "MONTHLY" | "WEEKLY" | null = null,
	) => ({
		committeeId,
		committeeName: committeeId,
		eventCategory,
		picBonus: null,
		holders: [{ userId: "T", position, divisionName: "Acara", override }],
	});
	const points = (...args: Parameters<typeof buildPositionBonuses>) =>
		(buildPositionBonuses(...args).get("T") ?? []).map((b) => b.points);

	test.each([
		["ANNUAL", 10, 5],
		["MONTHLY", 10, 5],
		["WEEKLY", 5, 0],
	] as const)(
		"§8.1 bonus bawaan %s: PIC %p, Kadiv %p",
		(category, pic, kadiv) => {
			expect(resolvePositionBonus("PIC", category, null)).toBe(pic);
			expect(resolvePositionBonus("KADIV", category, null)).toBe(kadiv);
		},
	);

	test("§8.2 bonus dihitung sekali per kepanitiaan dan dijumlah antar kepanitiaan", () => {
		// Kadiv tahunan (5) + PIC mingguan (5); rapat dan sesi lain tidak menambah.
		expect(
			points(
				[
					finished("a"),
					finished("a", "ANNUAL", false),
					finished("a", "NONE", false),
					finished("b", "WEEKLY"),
				],
				[source("a", "KADIV"), source("b", "PIC")],
			),
		).toEqual([5, 5]);
		// Tanpa event utama yang selesai, tidak ada bonus.
		expect(
			points([finished("a", "ANNUAL", false)], [source("a", "PIC")]),
		).toEqual([]);
		// Angka HCO menang, termasuk 0; kategori kepanitiaan jadi cadangan.
		expect(points([finished("a")], [source("a", "PIC", 12)])).toEqual([12]);
		expect(points([finished("a")], [source("a", "PIC", 0)])).toEqual([]);
		expect(
			points([finished("a", null)], [source("a", "PIC", null, "MONTHLY")]),
		).toEqual([10]);
	});

	test("A-9: bobot default berlaku tanpa konfigurasi, bobot kustom langsung mengubah hasil", () => {
		const defaultOut = calculatePeriodEvaluations({
			...base,
			roster: [member("T")],
			periodEvents: [singleEvaluatorEvent("a", "ANNUAL")],
			eventScores: [eventScore("a", "E", "T", 80)],
			departmentScores: [deptScore("T", 80)],
			gformResponses: [gform("T", 80)],
		});
		expect(defaultOut.members[0]?.totalWeightedScore).toBeCloseTo(
			80 * 0.25 + 80 * 0.25 + 80 * 0.5,
			10,
		);

		const customOut = calculatePeriodEvaluations({
			...base,
			weightsConfig: {
				annual: 0.4,
				monthly: 0.1,
				weekly: 0.1,
				department: 0.3,
				gform: 0.5,
			},
			roster: [member("T")],
			periodEvents: [singleEvaluatorEvent("a", "ANNUAL")],
			eventScores: [eventScore("a", "E", "T", 80)],
			departmentScores: [deptScore("T", 80)],
			gformResponses: [gform("T", 80)],
		});
		expect(customOut.members[0]?.totalWeightedScore).toBeCloseTo(
			80 * 0.4 + 80 * 0.3 + 80 * 0.5,
			10,
		);
	});

	test("§7.3 & §7.4 poin kehadiran fallback (Sidak = all SR, maks 10)", () => {
		expect(
			calculateFallbackAttendancePoints(
				"RAPAT_ALL_PANITIA",
				"HADIR_TEPAT_WAKTU",
				10,
			).earnedPoints,
		).toBe(10);
		expect(
			calculateFallbackAttendancePoints(
				"EVENT_SEBAGIAN",
				"TERLAMBAT_TANPA_IZIN_MAX_15",
				10,
			).earnedPoints,
		).toBeCloseTo(4.2, 10);
		expect(
			calculateFallbackAttendancePoints("SIDAK", "TERLAMBAT_DENGAN_IZIN", 10)
				.earnedPoints,
		).toBe(8);
		const total =
			calculateFallbackAttendancePoints(
				"RAPAT_ALL_PANITIA",
				"HADIR_TEPAT_WAKTU",
				10,
			).earnedPoints +
			calculateFallbackAttendancePoints("EVENT_BESAR", "HADIR_TEPAT_WAKTU", 10)
				.earnedPoints +
			calculateFallbackAttendancePoints(
				"EVENT_SEBAGIAN",
				"TERLAMBAT_TANPA_IZIN_MAX_15",
				10,
			).earnedPoints +
			calculateFallbackAttendancePoints("SIDAK", "TERLAMBAT_DENGAN_IZIN", 10)
				.earnedPoints;
		expect(total).toBeCloseTo(32.2, 10);
	});
});

describe("Audit regressions", () => {
	test("B1: target tanpa penilai bukan 'lengkap' dan menahan finalisasi", () => {
		const pe: PeriodEventConfigInput = {
			periodEventId: "pe",
			eventId: "e",
			title: "Event Panitia",
			category: "ANNUAL",
			isMandatory: true,
			rosterUserIds: ["PIC", "A"],
			expectedEvaluatorsByTarget: new Map([
				["PIC", []],
				["A", ["PIC"]],
			]),
		};
		const out = calculatePeriodEvaluations({
			...base,
			roster: [member("PIC"), member("A")],
			periodEvents: [pe],
			eventScores: [eventScore("pe", "PIC", "A", 90)],
			departmentScores: [deptScore("PIC", 80), deptScore("A", 80)],
			gformResponses: [gform("PIC", 80), gform("A", 80)],
		});
		const pic = out.members.find((m) => m.target.userId === "PIC");
		expect(pic?.eventBreakdowns[0]?.status).toBe("TANPA_PENILAI");
		expect(pic?.isComplete).toBe(false);
		expect(pic?.totalWeightedScore).toBeNull();
		expect(out.readinessStatus).toBe("BELUM_LENGKAP");
	});

	test("B2: baris dari bukan-penilai diabaikan dan tidak menutupi penilai wajib", () => {
		const pe: PeriodEventConfigInput = {
			periodEventId: "pe",
			eventId: "e",
			title: "Event",
			category: "ANNUAL",
			isMandatory: true,
			rosterUserIds: ["T", "E1", "E2", "E3"],
			expectedEvaluatorsByTarget: new Map([["T", ["E1", "E2", "E3"]]]),
		};
		const out = calculatePeriodEvaluations({
			...base,
			roster: [member("T")],
			periodEvents: [pe],
			eventScores: [
				eventScore("pe", "E1", "T", 90),
				eventScore("pe", "E2", "T", 90),
				eventScore("pe", "HCO", "T", 40),
			],
			departmentScores: [deptScore("T", 80)],
			gformResponses: [gform("T", 80)],
		});
		const b = out.members[0]?.eventBreakdowns[0];
		expect(b?.status).toBe("BELUM_LENGKAP");
		expect(b?.missingEvaluatorUserIds).toEqual(["E3"]);
		expect(b?.ignoredScoreCount).toBe(1);
		expect(out.members[0]?.isComplete).toBe(false);
	});

	test("B5: periode triwulanan menghitung departemen & GForm sekali (maks 25 / 50)", () => {
		const out = calculatePeriodEvaluations({
			...base,
			singleQuarterPeriod: true,
			roster: [member("T")],
			periodEvents: [],
			eventScores: [],
			departmentScores: [deptScore("T", 100, 1), deptScore("T", 100, 2)],
			gformResponses: [gform("T", 100, 1), gform("T", 100, 2)],
		});
		expect(out.members[0]?.departmentWeighted).toBe(25);
		expect(out.members[0]?.gformWeighted).toBe(50);
	});

	test("A-9: periodBlockers & event tak terkategori dilaporkan sebagai peringatan tanpa menghalangi hasil hitung", () => {
		const out = calculatePeriodEvaluations({
			...base,
			periodBlockers: ["1 event kehadiran belum diklasifikasi"],
			uncategorizedEvents: [
				{
					eventId: "ev-uncat",
					title: "Bakti Sosial",
					startsAt: "2026-10-01T00:00:00.000Z",
					reason: "UNCATEGORIZED",
				},
			],
			roster: [member("T")],
			periodEvents: [],
			eventScores: [],
			departmentScores: [deptScore("T", 80)],
			gformResponses: [gform("T", 80)],
		});
		expect(out.members[0]?.isComplete).toBe(true);
		expect(out.members[0]?.completionPercentage).toBe(100);
		expect(out.members[0]?.totalWeightedScore).toBe(60);
		expect(out.warnings).toHaveLength(2);
		expect(out.uncategorizedEvents).toHaveLength(1);
		expect(out.readinessStatus).toBe("BELUM_LENGKAP");
	});
});

describe("Routing penilai event kepanitiaan", () => {
	const roster = [
		{
			userId: "PIC",
			committeeDivision: "Inti Panitia",
			committeePosition: "PIC",
		},
		{ userId: "KADIV", committeeDivision: "Acara", committeePosition: "KADIV" },
		{
			userId: "WAKADIV",
			committeeDivision: "Acara",
			committeePosition: "WAKADIV",
		},
		{ userId: "ANG", committeeDivision: "Acara", committeePosition: "ANGGOTA" },
	];

	test("PIC hanya dinilai oleh Inti SR (keputusan PM 11 Des 2026)", () => {
		const { evaluatorsByTarget, targetsByEvaluator } =
			buildEventEvaluationMatrix(roster, undefined, undefined, {
				intiUserIds: new Set(["KETUM", "WAKETUM"]),
				category: "ANNUAL",
			});
		expect(evaluatorsByTarget.get("PIC")?.sort()).toEqual(["KETUM", "WAKETUM"]);
		expect(targetsByEvaluator.get("KETUM")).toEqual(["PIC"]);
		// PIC still evaluates the whole committee.
		expect(targetsByEvaluator.get("PIC")?.sort()).toEqual([
			"ANG",
			"KADIV",
			"WAKADIV",
		]);
	});

	test("tanpa Inti, PIC tidak punya penilai (ditandai TANPA_PENILAI)", () => {
		const { evaluatorsByTarget } = buildEventEvaluationMatrix(roster);
		expect(evaluatorsByTarget.get("PIC")).toEqual([]);
	});

	test("§3.6 Wakadiv tidak menilai di Event Mingguan, tetapi menilai di Tahunan", () => {
		const weekly = buildEventEvaluationMatrix(roster, undefined, undefined, {
			category: "WEEKLY",
		});
		const annual = buildEventEvaluationMatrix(roster, undefined, undefined, {
			category: "ANNUAL",
		});
		expect(weekly.targetsByEvaluator.get("WAKADIV")).toEqual([]);
		expect(annual.targetsByEvaluator.get("WAKADIV")?.sort()).toEqual([
			"ANG",
			"KADIV",
		]);
	});
});
