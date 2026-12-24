import { expect, test } from "bun:test";
import {
	createIdentityCardToken,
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
