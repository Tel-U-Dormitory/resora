import { varlockNextConfigPlugin } from "@varlock/nextjs-integration/plugin";

const withVarlock = varlockNextConfigPlugin();

import type { NextConfig } from "next";
import { getApiRewrites } from "./src/utils/api-rewrites";

const nextConfig: NextConfig = {
	// Uji e2e membangun ke folder terpisah agar tidak menimpa `.next` server dev.
	distDir: process.env.RESORA_NEXT_DIST_DIR ?? ".next",
	typedRoutes: true,
	reactCompiler: true,
	devIndicators: false,
	output: "standalone",
	poweredByHeader: false,
	env: {
		// Device-cached responses are dropped when a new build is deployed.
		RESORA_BUILD_ID: Date.now().toString(36),
	},
	experimental: {
		agentUpgrade: "security",
		// Reuse a visited page for 30 s so returning to it is instant. Pages read
		// their data client-side through the query cache, which has its own rules.
		staleTimes: { dynamic: 30 },
	},
	// QR identitas cetakan 3.0 memuat `/i/<kode>`. Jangan dihapus: cetakannya
	// masih tertempel di barang milik SR.
	async redirects() {
		return [
			{ source: "/i/:kode", destination: "/verifikasi/:kode", permanent: true },
		];
	},
	async rewrites() {
		return getApiRewrites(process.env.API_UPSTREAM_URL);
	},
	async headers() {
		return [
			{
				source: "/:path*",
				headers: [
					{ key: "X-Content-Type-Options", value: "nosniff" },
					{ key: "X-Frame-Options", value: "DENY" },
					{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
					{
						key: "Permissions-Policy",
						value: "camera=(self), geolocation=(self), microphone=()",
					},
				],
			},
		];
	},
};

export default withVarlock(nextConfig);
