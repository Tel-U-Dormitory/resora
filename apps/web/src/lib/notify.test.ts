import { expect, test } from "bun:test";
import { resolveNotifyDuration } from "./notify";

test("standard notifications auto-dismiss in 10 seconds", () => {
	expect(resolveNotifyDuration()).toBe(10_000);
	expect(resolveNotifyDuration({ description: "Detail" })).toBe(10_000);
});

test("actionable notifications stay visible for 20 seconds", () => {
	expect(
		resolveNotifyDuration({
			action: { label: "Coba lagi", onClick: () => undefined },
		}),
	).toBe(20_000);
});

test("explicit duration override is preserved", () => {
	expect(resolveNotifyDuration({ duration: 5000 })).toBe(5000);
});
