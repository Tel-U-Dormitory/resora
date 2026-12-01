import { describe, expect, test } from "bun:test";
import { getEvaluatorAccounts, getEvaluatorRoles } from "./evaluator-config";

const accounts = JSON.stringify([
	{ id: "superadmin", label: "Superadmin", username: "u1", password: "p1" },
	{ id: "anggota", label: "Anggota SR", username: "u2", password: "p2" },
]);

describe("evaluator mode gate", () => {
	test("is disabled in production even when the flag is set", () => {
		expect(
			getEvaluatorAccounts({
				NODE_ENV: "production",
				RESORA_EVALUATOR_MODE: "true",
				RESORA_EVALUATOR_ACCOUNTS: accounts,
			}),
		).toBeNull();
	});

	test("is disabled unless the flag is exactly true", () => {
		for (const flag of [undefined, "false", "1", "yes"]) {
			expect(
				getEvaluatorAccounts({
					NODE_ENV: "development",
					RESORA_EVALUATOR_MODE: flag,
					RESORA_EVALUATOR_ACCOUNTS: accounts,
				}),
			).toBeNull();
		}
	});

	test("rejects malformed or duplicate account configuration", () => {
		const base = { NODE_ENV: "development", RESORA_EVALUATOR_MODE: "true" };
		expect(
			getEvaluatorAccounts({ ...base, RESORA_EVALUATOR_ACCOUNTS: "{bad" }),
		).toBeNull();
		expect(
			getEvaluatorAccounts({
				...base,
				RESORA_EVALUATOR_ACCOUNTS: JSON.stringify([
					{ id: "a", label: "A", username: "u", password: "p" },
					{ id: "a", label: "B", username: "v", password: "q" },
				]),
			}),
		).toBeNull();
	});

	test("exposes only role ids and labels to the browser", () => {
		const roles = getEvaluatorRoles({
			NODE_ENV: "development",
			RESORA_EVALUATOR_MODE: "true",
			RESORA_EVALUATOR_ACCOUNTS: accounts,
		});
		expect(roles).toEqual([
			{ id: "superadmin", label: "Superadmin" },
			{ id: "anggota", label: "Anggota SR" },
		]);
	});
});
