import { createHmac, timingSafeEqual } from "node:crypto";
import { getServerUrl } from "@/utils/server-url";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const digest = /^sha256:[0-9a-f]{64}$/;
const hex = /^[0-9a-f]{64}$/;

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
	const env = process.env;
	const key = env.RESORA_RELEASE_PROBE_KEY ?? "";
	const sha = env.RESORA_RELEASE_SHA ?? "";
	const web = env.RESORA_RELEASE_WEB_DIGEST ?? "";
	const server = env.RESORA_RELEASE_SERVER_DIGEST ?? "";
	const { searchParams } = new URL(request.url);
	const nonce = searchParams.get("nonce") ?? "";
	const proof = request.headers.get("x-resora-release-proof") ?? "";
	if (
		!hex.test(key) ||
		!hex.test(nonce) ||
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
