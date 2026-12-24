import { afterEach, describe, expect, it } from "bun:test";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";

const minta = (jalur: string, asal = "https://resora.test") =>
	proxy(
		new NextRequest(`${asal}${jalur}`, {
			headers: { host: new URL(asal).host },
		}),
	);
const diteruskan = (jawaban: Response) =>
	jawaban.headers.get("x-middleware-next") === "1";

afterEach(() => {
	delete process.env.MAINTENANCE;
});

describe("mode pemeliharaan", () => {
	it("tidak mengubah apa pun saat mati atau nilainya bukan true", () => {
		expect(diteruskan(minta("/beranda"))).toBe(true);
		process.env.MAINTENANCE = "false";
		expect(diteruskan(minta("/trpc/identity.session"))).toBe(true);
	});

	it("mengganti semua halaman dengan layar pemeliharaan", () => {
		process.env.MAINTENANCE = "true";
		for (const jalur of ["/", "/beranda", "/verifikasi/abc"]) {
			const jawaban = minta(jalur);
			expect(jawaban.status).toBe(503);
			expect(jawaban.headers.get("retry-after")).toBe("300");
			expect(jawaban.headers.get("x-middleware-rewrite")).toEndWith(
				"/pemeliharaan",
			);
		}
	});

	it("menutup data aplikasi", async () => {
		process.env.MAINTENANCE = "true";
		for (const jalur of ["/trpc/identity.session", "/api/auth/get-session"]) {
			const jawaban = minta(jalur);
			expect(jawaban.status).toBe(503);
			expect(await jawaban.json()).toHaveProperty("message");
		}
	});

	it("membiarkan API publik, pemeriksaan rilis, dan healthcheck", () => {
		process.env.MAINTENANCE = "true";
		expect(diteruskan(minta("/api/v1/public/cms/events"))).toBe(true);
		expect(diteruskan(minta("/api/deployment-ready"))).toBe(true);
		expect(diteruskan(minta("/", "http://127.0.0.1:3001"))).toBe(true);
	});
});
