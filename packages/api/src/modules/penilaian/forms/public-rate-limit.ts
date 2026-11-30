import { TRPCError } from "@trpc/server";

// Fixed-window limiter for the no-login form endpoints (forms-prd §5.4).
// Process-local: each server instance keeps its own counters. Adequate as an
// abuse brake for the MVP; a shared store is needed before multi-instance scale.

type Bucket = { count: number; resetAt: number };

export function createRateLimiter(limit: number, windowMs: number) {
	const buckets = new Map<string, Bucket>();
	let lastSweep = 0;

	return function consume(key: string, now = Date.now()) {
		if (now - lastSweep > windowMs) {
			for (const [k, bucket] of buckets)
				if (bucket.resetAt <= now) buckets.delete(k);
			lastSweep = now;
		}
		const bucket = buckets.get(key);
		if (!bucket || bucket.resetAt <= now) {
			buckets.set(key, { count: 1, resetAt: now + windowMs });
			return true;
		}
		bucket.count += 1;
		return bucket.count <= limit;
	};
}

const readLimiter = createRateLimiter(60, 60_000);
const submitLimiter = createRateLimiter(20, 60_000);

export function enforcePublicFormLimit(
	kind: "read" | "submit",
	clientIp: string | undefined,
) {
	const key = clientIp ?? "unknown";
	const allowed = kind === "read" ? readLimiter(key) : submitLimiter(key);
	if (!allowed)
		throw new TRPCError({
			code: "TOO_MANY_REQUESTS",
			message: "FORM_RATE_LIMITED",
		});
}
