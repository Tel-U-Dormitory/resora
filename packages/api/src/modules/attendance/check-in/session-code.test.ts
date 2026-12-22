import { expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { checkInSchema } from "../../../contracts/attendance";
import {
	CODE_WINDOW_MS,
	codeWindow,
	codeWindowEndsAt,
	sessionCode,
} from "./qr";

const secret = "s".repeat(48);
const sessionId = randomUUID();
const challengeId = randomUUID();

test("kode kehadiran 6 digit, stabil dalam satu jendela", () => {
	const window = codeWindow(Date.UTC(2026, 11, 20, 9, 0, 5));
	const code = sessionCode(secret, sessionId, challengeId, "SR", window);
	expect(code).toMatch(/^\d{6}$/);
	expect(sessionCode(secret, sessionId, challengeId, "SR", window)).toBe(code);
});

test("kode berganti tiap jendela 60 detik dan beda per kanal/tantangan", () => {
	const window = codeWindow(Date.UTC(2026, 11, 20, 9, 0, 5));
	const base = sessionCode(secret, sessionId, challengeId, "SR", window);
	const next = new Set(
		Array.from({ length: 5 }, (_, i) =>
			sessionCode(secret, sessionId, challengeId, "SR", window + 1 + i),
		),
	);
	expect(next.size).toBeGreaterThan(1);
	expect(sessionCode(secret, sessionId, challengeId, "DT", window)).not.toBe(
		base,
	);
	expect(sessionCode(secret, sessionId, randomUUID(), "SR", window)).not.toBe(
		base,
	);
});

test("batas jendela jatuh tepat di kelipatan 60 detik", () => {
	const at = Date.UTC(2026, 11, 20, 9, 0, 59, 999);
	expect(codeWindowEndsAt(at).getTime() % CODE_WINDOW_MS).toBe(0);
	expect(codeWindow(at + 1)).toBe(codeWindow(at) + 1);
});

test("check-in menerima token ATAU kode, tidak keduanya", () => {
	const location = { latitude: -6.97, longitude: 107.63, accuracyMeters: 12 };
	expect(checkInSchema.safeParse({ code: "012345", location }).success).toBe(
		true,
	);
	expect(
		checkInSchema.safeParse({ qrToken: "resora:v1:x", location }).success,
	).toBe(true);
	expect(checkInSchema.safeParse({ location }).success).toBe(false);
	expect(checkInSchema.safeParse({ code: "12345", location }).success).toBe(
		false,
	);
	expect(
		checkInSchema.safeParse({ code: "012345", qrToken: "x", location }).success,
	).toBe(false);
});
