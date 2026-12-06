import { varlockNextConfigPlugin } from "@varlock/nextjs-integration/plugin";

const withVarlock = varlockNextConfigPlugin();

import type { NextConfig } from "next";
import { getApiRewrites } from "./src/utils/api-rewrites";

const nextConfig: NextConfig = {
	// Separate native CMS integration sessions from an existing dev server.
	distDir:
		process.env.NODE_ENV === "development" &&
		process.env.RESORA_CMS_LOCAL === "1"
			? ".next-cms-local"
			: ".next",
	compiler: {
		styledComponents: true,
	},
	typedRoutes: true,
	reactCompiler: true,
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
