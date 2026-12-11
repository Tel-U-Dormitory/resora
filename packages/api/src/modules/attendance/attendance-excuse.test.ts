import { expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { submitExcuseRequestSchema } from "./attendance.inputs";
import { attendancePoints } from "./points-policy";
import { excusedPresence } from "./reporting-policy";

test("Pedoman §7.4 complete 8-status attendance matrix for max 10 and max 6 (×0.6)", () => {
	const startsAt = new Date("2026-10-10T08:00:00.000Z");
	const closedAt = new Date("2026-10-10T10:00:00.000Z");
	const event = { startsAt, closedAt };
	const session = { status: "CLOSED", lateGraceMinutes: 15 };

	// On-time
	expect(
		attendancePoints(10, event, session, {
			attendanceAt: new Date("2026-10-10T08:10:00.000Z"),
			timingClass: "ON_TIME",
		}),
	).toEqual({ attendanceStatus: "ON_TIME", points: 10 });
	expect(
		attendancePoints(6, event, session, {
			attendanceAt: new Date("2026-10-10T08:10:00.000Z"),
			timingClass: "ON_TIME",
		}),
	).toEqual({ attendanceStatus: "ON_TIME", points: 6 });

	// Late ≤15m after grace (08:25 = 10m late)
	const late10m = {
		attendanceAt: new Date("2026-10-10T08:25:00.000Z"),
		timingClass: "LATE" as const,
	};
	expect(attendancePoints(10, event, session, late10m, "LATE_EXCUSED")).toEqual(
		{ attendanceStatus: "LATE", points: 8 },
	);
	expect(attendancePoints(6, event, session, late10m, "LATE_EXCUSED")).toEqual({
		attendanceStatus: "LATE",
		points: 4.8,
	});
	expect(attendancePoints(10, event, session, late10m, null)).toEqual({
		attendanceStatus: "LATE",
		points: 7,
	});
	expect(attendancePoints(6, event, session, late10m, null)).toEqual({
		attendanceStatus: "LATE",
		points: 4.2,
	});

	// Late >15m after grace (08:40 = 25m late)
	const late25m = {
		attendanceAt: new Date("2026-10-10T08:40:00.000Z"),
		timingClass: "LATE" as const,
	};
	expect(attendancePoints(10, event, session, late25m, "LATE_EXCUSED")).toEqual(
		{ attendanceStatus: "LATE", points: 6 },
	);
	expect(attendancePoints(6, event, session, late25m, "LATE_EXCUSED")).toEqual({
		attendanceStatus: "LATE",
		points: 3.6,
	});
	expect(attendancePoints(10, event, session, late25m, null)).toEqual({
		attendanceStatus: "LATE",
		points: 5,
	});
	expect(attendancePoints(6, event, session, late25m, null)).toEqual({
		attendanceStatus: "LATE",
		points: 3,
	});

	// Absent with approved 5K excuse
	expect(attendancePoints(10, event, session, null, "ABSENT_5K")).toEqual({
		attendanceStatus: "EXCUSED_5K",
		points: 4,
	});
	expect(attendancePoints(6, event, session, null, "ABSENT_5K")).toEqual({
		attendanceStatus: "EXCUSED_5K",
		points: 2.4,
	});

	// Absent with approved non-5K excuse
	expect(attendancePoints(10, event, session, null, "ABSENT_NON_5K")).toEqual({
		attendanceStatus: "EXCUSED_NON_5K",
		points: 3,
	});
	expect(attendancePoints(6, event, session, null, "ABSENT_NON_5K")).toEqual({
		attendanceStatus: "EXCUSED_NON_5K",
		points: 1.8,
	});

	// Alfa (absent without excuse)
	expect(attendancePoints(10, event, session, null, null)).toEqual({
		attendanceStatus: "ABSENT",
		points: 0,
	});
});

test("submitExcuseRequestSchema enforces 5K category only when excuseKind is ABSENT_5K", () => {
	const eventId = randomUUID();
	expect(
		submitExcuseRequestSchema.safeParse({
			eventId,
			excuseKind: "ABSENT_5K",
			reason: "Demam tinggi",
		}).success,
	).toBe(false);
	expect(
		submitExcuseRequestSchema.safeParse({
			eventId,
			excuseKind: "ABSENT_5K",
			category5k: "Kesehatan / Sakit",
			reason: "Demam tinggi",
			mediaIds: [randomUUID()],
		}).success,
	).toBe(true);
	expect(
		submitExcuseRequestSchema.safeParse({
			eventId,
			excuseKind: "LATE_EXCUSED",
			reason: "Kelas baru selesai 18.00",
			mediaIds: [randomUUID()],
		}).success,
	).toBe(true);
});

test("submitExcuseRequestSchema requires 1-3 unique evidence uploads", () => {
	const base = {
		eventId: randomUUID(),
		excuseKind: "LATE_EXCUSED",
		reason: "Kelas baru selesai 18.00",
	};
	const parse = (mediaIds?: string[]) =>
		submitExcuseRequestSchema.safeParse({ ...base, mediaIds });
	expect(parse(undefined).success).toBe(false);
	const empty = parse([]);
	expect(empty.success).toBe(false);
	expect(JSON.stringify(empty.error?.issues)).toContain(
		"EXCUSE_EVIDENCE_REQUIRED",
	);
	const id = randomUUID();
	expect(parse([id, id]).success).toBe(false);
	expect(parse([id, randomUUID(), randomUUID()]).success).toBe(true);
	expect(
		parse([randomUUID(), randomUUID(), randomUUID(), randomUUID()]).success,
	).toBe(false);
	expect(
		submitExcuseRequestSchema.safeParse({
			...base,
			mediaIds: [id],
			evidenceUrl: "https://drive.example.test/bukti",
		}).success,
	).toBe(true);
});

test("recap shows absence excuses as Izin; late and rejected excuses keep the base status", () => {
	const absent = { status: "PENDING", excuseKind: "ABSENT_5K" };
	expect(excusedPresence("ABSENT", absent)).toBe("EXCUSED");
	expect(excusedPresence("PENDING", absent)).toBe("EXCUSED");
	expect(
		excusedPresence("ABSENT", {
			status: "APPROVED",
			excuseKind: "ABSENT_NON_5K",
		}),
	).toBe("EXCUSED");
	expect(excusedPresence("PRESENT", absent)).toBe("PRESENT");
	expect(
		excusedPresence("ABSENT", { status: "REJECTED", excuseKind: "ABSENT_5K" }),
	).toBe("ABSENT");
	expect(
		excusedPresence("ABSENT", {
			status: "APPROVED",
			excuseKind: "LATE_EXCUSED",
		}),
	).toBe("ABSENT");
	expect(excusedPresence("PENDING", null)).toBe("PENDING");
});
