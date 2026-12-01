import { z } from "zod";

// Dev-only evaluator mode: switch between configured development accounts by
// performing a real username/password sign-in on the server. Credentials stay
// server-side; the browser only ever receives role ids and labels.

export const EVALUATOR_ROLE_COOKIE = "resora_evaluator_role";

const accountSchema = z.object({
	id: z.string().regex(/^[a-z0-9-]{1,32}$/),
	label: z.string().min(1).max(32),
	username: z.string().min(1),
	password: z.string().min(1),
});

export type EvaluatorAccount = z.infer<typeof accountSchema>;
export type EvaluatorRole = Pick<EvaluatorAccount, "id" | "label">;

export function getEvaluatorAccounts(
	env: Record<string, string | undefined> = process.env,
): EvaluatorAccount[] | null {
	if (env.NODE_ENV === "production") return null;
	if (String(env.RESORA_EVALUATOR_MODE) !== "true") return null;
	const raw = env.RESORA_EVALUATOR_ACCOUNTS;
	if (!raw) return null;
	let json: unknown;
	try {
		json = JSON.parse(raw);
	} catch {
		return null;
	}
	const parsed = z.array(accountSchema).min(1).max(12).safeParse(json);
	if (!parsed.success) return null;
	const ids = new Set(parsed.data.map((account) => account.id));
	return ids.size === parsed.data.length ? parsed.data : null;
}

export function getEvaluatorRoles(
	env?: Record<string, string | undefined>,
): EvaluatorRole[] | null {
	return (
		getEvaluatorAccounts(env)?.map(({ id, label }) => ({ id, label })) ?? null
	);
}
