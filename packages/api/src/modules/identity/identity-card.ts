import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

/**
 * QR identitas SR/DT. Token bersifat permanen (dicetak), tidak disimpan di
 * database: `<userId>.<HMAC>` dengan kunci turunan BETTER_AUTH_SECRET.
 * Status aktif tidak pernah ditanam di token; dihitung ulang setiap scan.
 * Merotasi BETTER_AUTH_SECRET membuat semua QR tercetak tidak berlaku.
 */
const TOKEN_CONTEXT = "resora:identity-card:v1:";
const SIGNATURE_LENGTH = 22; // 132 bit base64url

export const identityCardTokenSchema = z
	.object({ kode: z.string().trim().min(10).max(200) })
	.strict();

function sign(secret: string, userId: string) {
	return createHmac("sha256", secret)
		.update(TOKEN_CONTEXT + userId)
		.digest("base64url")
		.slice(0, SIGNATURE_LENGTH);
}

export function createIdentityCardToken(secret: string, userId: string) {
	return `${userId}.${sign(secret, userId)}`;
}

export function verifyIdentityCardToken(
	secret: string,
	token: string,
): string | null {
	const separator = token.lastIndexOf(".");
	if (separator <= 0) return null;
	const userId = token.slice(0, separator);
	const given = Buffer.from(token.slice(separator + 1));
	const expected = Buffer.from(sign(secret, userId));
	if (given.length !== expected.length || !timingSafeEqual(given, expected))
		return null;
	return userId;
}

export function jakartaToday() {
	return new Intl.DateTimeFormat("en-CA", {
		timeZone: "Asia/Jakarta",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).format(new Date());
}
