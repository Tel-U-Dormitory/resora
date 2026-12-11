import { expect, test } from "bun:test";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import {
	createIdentityCardToken,
	getMyIdentityCard,
	verifyIdentityCardToken,
} from "./identity-card";

const secret = "synthetic-identity-card-secret-000000000000";

test("identity card token is stable and verifies only with the same secret", () => {
	const token = createIdentityCardToken(secret, "user_ABC123");
	expect(createIdentityCardToken(secret, "user_ABC123")).toBe(token);
	expect(verifyIdentityCardToken(secret, token)).toBe("user_ABC123");
	expect(verifyIdentityCardToken(`${secret}x`, token)).toBeNull();
});

test("identity card token rejects tampering and malformed input", () => {
	const token = createIdentityCardToken(secret, "user_ABC123");
	const signature = token.slice(token.lastIndexOf(".") + 1);
	expect(verifyIdentityCardToken(secret, `user_OTHER.${signature}`)).toBeNull();
	expect(verifyIdentityCardToken(secret, `${token}x`)).toBeNull();
	expect(verifyIdentityCardToken(secret, token.slice(0, -1))).toBeNull();
	expect(verifyIdentityCardToken(secret, "no-separator")).toBeNull();
	expect(verifyIdentityCardToken(secret, `.${signature}`)).toBeNull();
});

test("only SR and DT receive an identity QR", async () => {
	const authConfig = {
		BETTER_AUTH_URL: "http://localhost:3000",
		BETTER_AUTH_SECRET: secret,
		CORS_ORIGIN: "http://localhost:3001",
	};
	for (const actor of ["DITMAWA", "SYSTEM_ADMIN"] as const)
		await expect(
			getMyIdentityCard(
				{ userId: "u1", actor } as unknown as ActiveIdentity,
				authConfig,
			),
		).rejects.toMatchObject({
			code: "FORBIDDEN",
			message: "IDENTITY_CARD_SR_DT_ONLY",
		});
	const card = await getMyIdentityCard(
		{ userId: "u1", actor: "SR" } as unknown as ActiveIdentity,
		authConfig,
	);
	expect(card.path).toBe(`/i/${createIdentityCardToken(secret, "u1")}`);
	// The sensitive web origin must never appear in the response as text.
	expect(JSON.stringify(card)).not.toContain("localhost:3001");
	expect(card.qrDataUrl.startsWith("data:image/png;base64,")).toBe(true);
});
