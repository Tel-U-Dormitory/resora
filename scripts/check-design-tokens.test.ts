import { describe, expect, it } from "bun:test";
import { scanSourceForRawTokens } from "./check-design-tokens";

describe("design token lint guard", () => {
	it("rejects raw hex, rgba, duration, and radius outside tokens.css", () => {
		const sample = [
			'export const a = "bg-[#ff0000]";',
			'export const b = "rgba(0, 0, 0, 0.5)";',
			'export const c = "duration-[200ms] rounded-[12px]";',
		].join("\n");

		const violations = scanSourceForRawTokens(
			"packages/ui/src/components/bad.tsx",
			sample,
		);
		expect(violations.map((v) => v.rule)).toEqual([
			"no-raw-hex-color",
			"no-raw-color-function",
			"no-raw-tailwind-duration",
			"no-raw-tailwind-radius",
		]);
	});

	it("allows semantic CSS variable tokens in components and raw values in tokens.css", () => {
		const goodComponent =
			'export const ok = "bg-[var(--rs-brand)] duration-[var(--rs-dur-fast)] rounded-rs-xl";';
		expect(
			scanSourceForRawTokens(
				"packages/ui/src/components/good.tsx",
				goodComponent,
			),
		).toEqual([]);

		expect(
			scanSourceForRawTokens(
				"packages/ui/src/styles/tokens.css",
				"--rs-raw-indigo-500: #494ca0;",
			),
		).toEqual([]);
	});
});
