import { createHmac, timingSafeEqual } from "node:crypto";
import { getServerUrl } from "@/utils/server-url";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const digest = /^sha256:[0-9a-f]{64}$/;
const hex = /^[0-9a-f]{64}$/;
const challengePattern = /^([0-9]{10})\.[0-9a-f]{64}$/;
const usedChallenges = new Map<string, number>();
const lifetimeSeconds = 30;

function response(status: number, proof?: string) {
	return new Response(proof, {
		status,
		headers: {
			"cache-control": "private, no-store",
			"content-type": "text/plain",
		},
	});
}

export async function GET(request: Request) {
	if (request.method !== "GET" || request.url.length > 512)
		return response(404);
	const env = process.env;
	const key = env.RESORA_RELEASE_PROBE_KEY ?? "";
	const sha = env.RESORA_RELEASE_SHA ?? "";
	const web = env.RESORA_RELEASE_WEB_DIGEST ?? "";
	const server = env.RESORA_RELEASE_SERVER_DIGEST ?? "";
	const { searchParams } = new URL(request.url);
	const nonce = searchParams.get("nonce") ?? "";
	const challenge = challengePattern.exec(nonce);
	const proof = request.headers.get("x-resora-release-proof") ?? "";
	if (
		!hex.test(key) ||
		!challenge ||
		!hex.test(proof) ||
		searchParams.size !== 1 ||
		!/^[0-9a-f]{40}$/.test(sha) ||
		!digest.test(web) ||
		!digest.test(server)
	)
		return response(404);
	const sign = (message: string) =>
		createHmac("sha256", Buffer.from(key, "hex")).update(message).digest();
	if (!timingSafeEqual(sign(`check:${nonce}`), Buffer.from(proof, "hex")))
		return response(404);
	const now = Math.floor(Date.now() / 1_000);
	const issuedAt = Number(challenge[1]);
	const expiresAt = issuedAt + lifetimeSeconds;
	if (issuedAt > now + 5 || expiresAt <= now) return response(404);
	for (const [consumed, expiry] of usedChallenges) {
		if (expiry <= now) usedChallenges.delete(consumed);
	}
	if (usedChallenges.has(nonce) || usedChallenges.size >= 128)
		return response(404);
	usedChallenges.set(nonce, expiresAt);
	try {
		const ready = await fetch(`${getServerUrl(undefined)}/deployment-ready`, {
			cache: "no-store",
			redirect: "error",
			signal: AbortSignal.timeout(5_000),
		});
		if (ready.status !== 204) return response(503);
	} catch {
		return response(503);
	}
	return response(
		200,
		sign(`ready:${nonce}:${sha}:${web}:${server}`).toString("hex"),
	);
}
