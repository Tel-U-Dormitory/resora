import { type NextRequest, NextResponse } from "next/server";
import { sedangPemeliharaan } from "@/lib/pemeliharaan";

const TUTUP = {
	status: 503,
	headers: { "Retry-After": "300", "Cache-Control": "no-store" },
};

/**
 * Mode pemeliharaan (`MAINTENANCE=true`): semua halaman diganti layar pemeliharaan
 * dan data aplikasi ditutup. API publik situs asrama serta pemeriksaan rilis tetap jalan.
 */
export function proxy(request: NextRequest) {
	const { pathname } = request.nextUrl;
	if (!sedangPemeliharaan()) return NextResponse.next();
	if (/^\/(trpc|api\/auth)(\/|$)/.test(pathname))
		return NextResponse.json({ message: "RESORA sedang pemeliharaan." }, TUTUP);
	if (pathname.startsWith("/api/")) return NextResponse.next();
	// Healthcheck kontainer memanggil alamat ini. Bila dijawab 503, kontainernya dianggap rusak.
	if (pathname === "/" && request.headers.get("host")?.startsWith("127.0.0.1"))
		return NextResponse.next();
	return NextResponse.rewrite(new URL("/pemeliharaan", request.url), TUTUP);
}

export const config = {
	matcher:
		"/((?!_next/|assets/|ikon/|sw\\.js|pekerja\\.js|manifest\\.webmanifest|favicon).*)",
};
