import { NextResponse } from "next/server";
import {
	EVALUATOR_ROLE_COOKIE,
	getEvaluatorAccounts,
} from "@/features/identity/server";
import { getServerUrl } from "@/utils/server-url";

export const dynamic = "force-dynamic";

const notFound = () => new NextResponse(null, { status: 404 });

// Dev-only: signs out the current session, then signs in as the chosen
// development account through the regular better-auth endpoint.
export async function POST(request: Request) {
	const accounts = getEvaluatorAccounts();
	if (!accounts) return notFound();

	const origin = request.headers.get("origin");
	if (!origin || origin !== new URL(request.url).origin) {
		return NextResponse.json(
			{ message: "Origin tidak valid." },
			{ status: 403 },
		);
	}

	const body = (await request.json().catch(() => null)) as {
		role?: unknown;
	} | null;
	const account = accounts.find((item) => item.id === body?.role);
	if (!account) {
		return NextResponse.json(
			{ message: "Role evaluator tidak dikenal." },
			{ status: 400 },
		);
	}

	const authBase = `${getServerUrl(process.env.NEXT_PUBLIC_SERVER_URL)}/api/auth`;
	const cookie = request.headers.get("cookie") ?? "";
	const forwarded = { origin, "content-type": "application/json" };

	if (cookie) {
		await fetch(`${authBase}/sign-out`, {
			method: "POST",
			headers: { ...forwarded, cookie },
			body: "{}",
			cache: "no-store",
		}).catch(() => null);
	}

	let upstream: Response;
	try {
		upstream = await fetch(`${authBase}/sign-in/username`, {
			method: "POST",
			headers: forwarded,
			body: JSON.stringify({
				username: account.username,
				password: account.password,
			}),
			cache: "no-store",
		});
	} catch {
		return NextResponse.json(
			{ message: "Layanan masuk tidak dapat dihubungi." },
			{ status: 502 },
		);
	}

	if (!upstream.ok) {
		const error = (await upstream.json().catch(() => null)) as {
			message?: string;
		} | null;
		return NextResponse.json(
			{
				message: `Gagal masuk sebagai ${account.label}: ${error?.message ?? upstream.status}`,
			},
			{ status: upstream.status },
		);
	}

	const response = NextResponse.json({ role: account.id });
	response.cookies.set(EVALUATOR_ROLE_COOKIE, account.id, {
		path: "/",
		sameSite: "lax",
		httpOnly: true,
	});
	for (const setCookie of upstream.headers.getSetCookie()) {
		response.headers.append("set-cookie", setCookie);
	}
	return response;
}
