export const dynamic = "force-static";

/**
 * Service worker. Isinya berubah di setiap build, sehingga perangkat yang sudah
 * memasang RESORA mendapat tawaran "Versi baru siap". Logikanya di `public/pekerja.js`.
 */
export function GET() {
	const versi = JSON.stringify(process.env.RESORA_BUILD_ID ?? "dev");
	return new Response(
		`self.VERSI=${versi};importScripts("/pekerja.js?v="+self.VERSI);`,
		{
			headers: {
				"Content-Type": "text/javascript; charset=utf-8",
				"Cache-Control": "no-cache",
			},
		},
	);
}
